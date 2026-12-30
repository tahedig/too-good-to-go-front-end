import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Modal } from '@/components/ui/Modal'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { TextArea } from '@/components/ui/TextArea'
import { CommentReports } from '@/features/admin/CommentReports'
import {
  AdminErrorCard,
  AdminFilterPills,
  AdminPagination,
  AdminStatusPill,
} from '@/features/admin/components/AdminUi'
import { useDocumentTitle } from '@/features/admin/utils/useDocumentTitle'
import { SUPPORT_STATUS_META } from '@/features/admin/utils/adminLabels'
import {
  adminSupportSettingsApi,
  type AdminSupportSummary,
  type AdminSupportTicket,
  type SupportTicketStatus,
} from '@/features/admin/api/adminSupportSettingsApi'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { formatNumber } from '@/lib/format'

type TicketFilter = 'all' | SupportTicketStatus

const PAGE_SIZE = 20

const FILTER_OPTIONS: { value: TicketFilter; label: string; tone: string }[] = [
  { value: 'all', label: 'همه', tone: 'bg-surface-sage' },
  { value: 'open', label: 'باز', tone: 'bg-error-subtle text-error' },
  { value: 'in_progress', label: 'در حال بررسی', tone: 'bg-warning-subtle text-warning' },
  { value: 'resolved', label: 'بسته‌شده', tone: 'bg-surface-sage text-success' },
]

export default function AdminSupportPage() {
  useDocumentTitle('پشتیبانی')
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStatus = searchParams.get('status')
  const statusFilter: TicketFilter =
    rawStatus === 'open' || rawStatus === 'in_progress' || rawStatus === 'resolved'
      ? rawStatus
      : 'all'
  const search = searchParams.get('q') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [searchInput, setSearchInput] = useState(search)
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<{
    key: string
    tickets: AdminSupportTicket[]
    total: number
    summary: AdminSupportSummary
    error: DescribedError | null
  } | null>(null)

  const [selected, setSelected] = useState<AdminSupportTicket | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [replyText, setReplyText] = useState('')
  const [replyError, setReplyError] = useState('')
  const [nextStatus, setNextStatus] = useState<SupportTicketStatus>('resolved')
  const [submitting, setSubmitting] = useState(false)
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const [prevSearch, setPrevSearch] = useState(search)
  if (prevSearch !== search) {
    setPrevSearch(search)
    setSearchInput(search)
  }

  useEffect(() => {
    if (searchInput.trim() === search) return
    const timer = setTimeout(() => updateParams({ q: searchInput.trim() || null, page: null }), 350)
    return () => clearTimeout(timer)
  }, [searchInput, search, updateParams])

  const requestKey = `${search}|${statusFilter}|${page}|${reloadCount}`
  useEffect(() => {
    let active = true
    adminSupportSettingsApi
      .listTickets({ search, status: statusFilter, page, limit: PAGE_SIZE })
      .then((res) => {
        if (!active) return
        setResult({
          key: requestKey,
          tickets: res.items,
          total: res.total,
          summary: res.summary,
          error: null,
        })
      })
      .catch((caught) => {
        if (!active) return
        setResult((prev) => ({
          key: requestKey,
          tickets: prev?.tickets ?? [],
          total: prev?.total ?? 0,
          summary: prev?.summary ?? { open: 0, inProgress: 0, resolved: 0 },
          error: describeError(caught, 'بارگذاری تیکت‌ها انجام نشد.'),
        }))
      })

    return () => {
      active = false
    }
  }, [search, statusFilter, page, requestKey])

  const loading = result?.key !== requestKey
  const tickets = result?.tickets ?? []
  const total = result?.total ?? 0
  const summary = result?.summary ?? { open: 0, inProgress: 0, resolved: 0 }
  const loadError = loading ? null : (result?.error ?? null)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  useEffect(() => {
    if (location.hash !== '#comment-reports' || loading) return
    const frame = requestAnimationFrame(() => {
      document.getElementById('comment-reports')?.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [location.hash, loading])

  function openReplyModal(ticket: AdminSupportTicket) {
    setSelected(ticket)
    setReplyText('')
    setReplyError('')
    setDetailError('')
    setNextStatus(ticket.status === 'open' ? 'in_progress' : ticket.status)
    setDetailLoading(true)
    adminSupportSettingsApi
      .getTicket(ticket.id)
      .then((full) => setSelected(full))
      .catch((caught) => {
        setDetailError(describeError(caught, 'دریافت پیام‌های کامل تیکت انجام نشد.').message)
      })
      .finally(() => setDetailLoading(false))
  }

  async function handleSaveReply(event: FormEvent) {
    event.preventDefault()
    if (!selected || !replyText.trim()) return
    setSubmitting(true)
    setReplyError('')
    try {
      const updated = await adminSupportSettingsApi.replyTicket(selected.id, {
        status: nextStatus,
        reply: replyText.trim(),
      })
      setResult((prev) =>
        prev
          ? {
              ...prev,
              tickets: prev.tickets.map((item) => (item.id === updated.id ? updated : item)),
            }
          : prev,
      )
      setBanner({ tone: 'success', message: `پاسخ تیکت «${selected.subject}» ثبت شد.` })
      setSelected(null)
      setReloadCount((c) => c + 1)
    } catch (caught) {
      setReplyError(describeError(caught, 'ثبت پاسخ انجام نشد.').message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">پشتیبانی</h1>

      {banner && <InlineAlert tone={banner.tone}>{banner.message}</InlineAlert>}

      <SearchField
        label="جست‌وجوی تیکت پشتیبانی"
        placeholder="جست‌وجوی تیکت پشتیبانی"
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        onClear={() => setSearchInput('')}
        className="bg-surface"
      />

      <AdminFilterPills
        ariaLabel="فیلتر وضعیت تیکت"
        value={statusFilter}
        options={FILTER_OPTIONS}
        onChange={(nextValue) =>
          updateParams({ status: nextValue === 'all' ? null : nextValue, page: null })
        }
      />

      <dl className="grid grid-cols-3 gap-3 lg:gap-4">
        <StatCard label="باز" value={formatNumber(summary.open)} />
        <StatCard label="در حال بررسی" value={formatNumber(summary.inProgress)} />
        <StatCard label="بسته‌شده" value={formatNumber(summary.resolved)} />
      </dl>

      {loadError ? (
        <AdminErrorCard
          title="تیکت‌ها بارگذاری نشد"
          error={loadError}
          onRetry={() => setReloadCount((c) => c + 1)}
        />
      ) : loading && tickets.length === 0 ? (
        <div role="status" aria-label="در حال بارگذاری" className="flex flex-col gap-3">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-40 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <StateCard
          tone="empty"
          title="تیکتی پیدا نشد"
          action={
            (search || statusFilter !== 'all') && (
              <Button
                fullWidth
                onClick={() => {
                  setSearchInput('')
                  updateParams({ q: null, status: null, page: null })
                }}
              >
                پاک کردن فیلترها
              </Button>
            )
          }
        >
          تیکتی برای نمایش وجود ندارد.
        </StateCard>
      ) : (
        <div
          aria-busy={loading}
          className={`flex flex-col gap-4 transition-opacity ${loading ? 'opacity-60' : ''}`}
        >
          {tickets.map((ticket) => {
            const meta = SUPPORT_STATUS_META[ticket.status]
            return (
              <article
                key={ticket.id}
                className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-title-md text-primary">{ticket.subject}</h2>
                  <AdminStatusPill label={meta.label} className={meta.className} fullWidth={false} />
                </div>
                <p className="text-caption text-text-secondary">
                  {ticket.userName} · {ticket.createdAt}
                </p>
                <p className="text-body-md text-primary">{ticket.body}</p>
                <Button variant="secondary" fullWidth onClick={() => openReplyModal(ticket)}>
                  مشاهده و پاسخ
                </Button>
              </article>
            )
          })}

          <AdminPagination
            page={page}
            totalPages={totalPages}
            disabled={loading}
            onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
          />
        </div>
      )}

      <CommentReports />

      <Modal
        open={Boolean(selected)}
        onClose={() => !submitting && setSelected(null)}
        title={selected?.subject ?? 'پاسخ به تیکت'}
        description={selected ? `${selected.userName} · ${selected.createdAt}` : undefined}
        preventClose={submitting}
        footer={
          <>
            <Button
              type="submit"
              form="support-reply-form"
              fullWidth
              isLoading={submitting}
              disabled={!replyText.trim()}
            >
              ثبت پاسخ
            </Button>
            <Button
              variant="secondary"
              fullWidth
              disabled={submitting}
              onClick={() => setSelected(null)}
            >
              لغو
            </Button>
          </>
        }
      >
        {detailError && <InlineAlert tone="warning">{detailError}</InlineAlert>}
        {replyError && <InlineAlert tone="error">{replyError}</InlineAlert>}
        {selected && detailLoading && (
          <div className="h-20 animate-pulse rounded-md bg-surface-secondary" />
        )}
        {selected && selected.messages.length > 0 && (
          <div className="mb-4 flex max-h-56 flex-col gap-2 overflow-y-auto rounded-md bg-surface-secondary p-3">
            {selected.messages.map((msg, idx) => {
              const isAdmin = msg.authorType.toLowerCase() === 'admin'
              return (
                <div
                  key={idx}
                  className={`flex flex-col gap-1 rounded-md p-2.5 text-body-md ${
                    isAdmin ? 'bg-surface-sage/70' : 'bg-surface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-caption">
                    <span className="font-semibold text-primary">
                      {msg.authorName}
                      {isAdmin ? ' (پشتیبانی)' : ''}
                    </span>
                    <span className="text-text-secondary">{msg.createdAt}</span>
                  </div>
                  <p className="text-primary">{msg.body}</p>
                </div>
              )
            })}
          </div>
        )}
        <form id="support-reply-form" onSubmit={handleSaveReply} className="flex flex-col gap-4">
          <Select
            variant="filter"
            label="وضعیت تیکت"
            value={nextStatus}
            onValueChange={(value) => setNextStatus(value as SupportTicketStatus)}
            options={[
              { value: 'open', label: 'باز' },
              { value: 'in_progress', label: 'در حال بررسی' },
              { value: 'resolved', label: 'بسته‌شده' },
            ]}
          />
          <TextArea
            label="پاسخ پشتیبانی"
            required
            rows={4}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="پاسخ خود را برای کاربر بنویسید..."
          />
        </form>
      </Modal>
    </div>
  )
}
