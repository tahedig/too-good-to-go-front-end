import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Modal } from '@/components/ui/Modal'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { TextArea } from '@/components/ui/TextArea'
import {
  adminSupportSettingsApi,
  type AdminSupportTicket,
  type SupportTicketStatus,
} from '@/features/admin/api/adminSupportSettingsApi'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { formatNumber } from '@/lib/format'
import { CommentReports } from '@/features/admin/CommentReports'

const STATUS_META: Record<SupportTicketStatus, { label: string; className: string }> = {
  open: { label: 'باز', className: 'bg-error-subtle text-error' },
  in_progress: { label: 'در حال بررسی', className: 'bg-warning-subtle text-warning' },
  resolved: { label: 'بسته‌شده', className: 'bg-surface-sage text-success' },
}

export default function AdminSupportPage() {
  const location = useLocation()
  const loginReturnTo = encodeURIComponent(location.pathname + location.search)

  const [reloadCount, setReloadCount] = useState(0)
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<DescribedError | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>('all')
  const [selected, setSelected] = useState<AdminSupportTicket | null>(null)
  const [replyText, setReplyText] = useState('')
  const [nextStatus, setNextStatus] = useState<SupportTicketStatus>('resolved')
  const [submitting, setSubmitting] = useState(false)
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  useEffect(() => {
    if (location.hash !== '#comment-reports' || loading) return
    const frame = requestAnimationFrame(() => {
      document.getElementById('comment-reports')?.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [location.hash, loading])

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'پشتیبانی | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      setLoading(true)
      setLoadError(null)
      adminSupportSettingsApi
        .listTickets({ search, status: statusFilter })
        .then((res) => {
          if (active) setTickets(res.items)
        })
        .catch((caught) => {
          if (active) setLoadError(describeError(caught, 'بارگذاری تیکت‌ها انجام نشد.'))
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, 200)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [search, statusFilter, reloadCount])

  const openCount = tickets.filter((t) => t.status === 'open').length
  const progressCount = tickets.filter((t) => t.status === 'in_progress').length
  const resolvedCount = tickets.filter((t) => t.status === 'resolved').length

  function openReplyModal(ticket: AdminSupportTicket) {
    setSelected(ticket)
    setReplyText('')
    setNextStatus(ticket.status === 'open' ? 'in_progress' : ticket.status)
    adminSupportSettingsApi
      .getTicket(ticket.id)
      .then((full) => setSelected(full))
      .catch(() => {
        // Keep list summary if detail fetch fails.
      })
  }

  async function handleSaveReply(event: FormEvent) {
    event.preventDefault()
    if (!selected || !replyText.trim()) return
    setSubmitting(true)
    try {
      const updated = await adminSupportSettingsApi.replyTicket(selected.id, {
        status: nextStatus,
        reply: replyText.trim(),
      })
      setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      setBanner({ tone: 'success', message: `پاسخ تیکت «${selected.subject}» ثبت شد.` })
      setSelected(null)
    } catch (caught) {
      setBanner({
        tone: 'error',
        message: describeError(caught, 'ثبت پاسخ انجام نشد.').message,
      })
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
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onClear={() => setSearch('')}
        className="bg-surface"
      />

      <div role="group" aria-label="فیلتر وضعیت تیکت" className="grid grid-cols-4 gap-3">
        {(
          [
            ['all', 'همه', 'bg-surface-sage'],
            ['open', 'باز', 'bg-error-subtle text-error'],
            ['in_progress', 'در حال بررسی', 'bg-warning-subtle text-warning'],
            ['resolved', 'بسته‌شده', 'bg-surface-sage text-success'],
          ] as const
        ).map(([value, label, tone]) => {
          const isSelected = statusFilter === value
          return (
            <button
              key={value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setStatusFilter(value)}
              className={[
                'h-9 rounded-md px-3 text-start text-label-md transition-shadow',
                tone,
                isSelected
                  ? 'font-bold shadow-[inset_0_0_0_1.5px_var(--color-primary)]'
                  : 'opacity-80 hover:opacity-100',
              ].join(' ')}
            >
              {label}
            </button>
          )
        })}
      </div>

      <dl className="grid grid-cols-3 gap-3 lg:gap-4">
        <StatCard label="تیکت‌های باز" value={formatNumber(openCount)} />
        <StatCard label="در حال بررسی" value={formatNumber(progressCount)} />
        <StatCard label="حل‌شده" value={formatNumber(resolvedCount)} />
      </dl>

      {loadError ? (
        <StateCard
          tone="error"
          title="تیکت‌ها بارگذاری نشد"
          action={
            loadError.unauthorized || loadError.forbidden ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  to={`/admin/login?returnTo=${loginReturnTo}`}
                  className={linkButtonClass('primary', 'w-full')}
                >
                  ورود به پنل مدیریت
                </Link>
                <Button
                  variant="secondary"
                  fullWidth
                  size="md"
                  onClick={() => setReloadCount((c) => c + 1)}
                >
                  تلاش دوباره
                </Button>
              </div>
            ) : (
              <Button fullWidth size="md" onClick={() => setReloadCount((c) => c + 1)}>
                تلاش دوباره
              </Button>
            )
          }
        >
          {loadError.message}
        </StateCard>
      ) : loading ? (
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
                  setSearch('')
                  setStatusFilter('all')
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
        <div className="flex flex-col gap-4">
          {tickets.map((ticket) => (
            <article
              key={ticket.id}
              className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-title-md text-primary">{ticket.subject}</h2>
                <span
                  className={`rounded-sm px-2.5 py-1 text-caption ${STATUS_META[ticket.status].className}`}
                >
                  {STATUS_META[ticket.status].label}
                </span>
              </div>
              <p className="text-caption text-text-secondary">
                {ticket.userName} · {ticket.createdAt}
              </p>
              <p className="text-body-md text-primary">{ticket.body}</p>
              <Button variant="secondary" fullWidth onClick={() => openReplyModal(ticket)}>
                مشاهده و پاسخ
              </Button>
            </article>
          ))}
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
            <Button type="submit" form="support-reply-form" fullWidth isLoading={submitting}>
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
        {selected && selected.messages.length > 0 && (
          <div className="mb-4 flex max-h-48 flex-col gap-2 overflow-y-auto rounded-md bg-surface-secondary p-3">
            {selected.messages.map((msg, idx) => (
              <div key={idx} className="text-body-md">
                <span className="font-semibold text-primary">{msg.authorName}: </span>
                <span className="text-text-secondary">{msg.body}</span>
              </div>
            ))}
          </div>
        )}
        <form id="support-reply-form" onSubmit={handleSaveReply} className="flex flex-col gap-4">
          <Select
            label="وضعیت تیکت"
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value as SupportTicketStatus)}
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
