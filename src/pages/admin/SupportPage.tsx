import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Modal } from '@/components/ui/Modal'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { TextArea } from '@/components/ui/TextArea'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { formatNumber } from '@/lib/format'

type TicketStatus = 'open' | 'in_progress' | 'resolved'

type SupportTicket = {
  id: string
  subject: string
  requesterName: string
  requesterRole: 'مشتری' | 'فروشنده'
  category: string
  createdAt: string
  status: TicketStatus
  message: string
  reply?: string
}

const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'tk-101',
    subject: 'تأخیر در تأیید درخواست فروشگاه',
    requesterName: 'آیدا کریمی',
    requesterRole: 'فروشنده',
    category: 'ثبت‌نام فروشگاه',
    createdAt: '۲۷ مهر ۱۴۰۵',
    status: 'open',
    message: 'مدارک فروشگاه نان صبحگاهی دیروز ارسال شد، لطفاً وضعیت بررسی را اطلاع دهید.',
  },
  {
    id: 'tk-102',
    subject: 'لغو رزرو و بازگشت وجه',
    requesterName: 'نگار محمدی',
    requesterRole: 'مشتری',
    category: 'سفارش و پرداخت',
    createdAt: '۲۶ مهر ۱۴۰۵',
    status: 'in_progress',
    message: 'سفارش قبل از مهلت لغو کنسل شد؛ زمان بازگشت مبلغ به کیف پول چقدر است؟',
    reply: 'در حال بررسی توسط تیم مالی هستیم.',
  },
  {
    id: 'tk-103',
    subject: 'ویرایش ساعت کاری فروشگاه',
    requesterName: 'رضا حسینی',
    requesterRole: 'فروشنده',
    category: 'مدیریت فروشگاه',
    createdAt: '۲۴ مهر ۱۴۰۵',
    status: 'resolved',
    message: 'ساعت کاری روزهای پنج‌شنبه تغییر کرده است.',
    reply: 'تغییرات اعمال شد و در صفحه فروشگاه نمایش داده می‌شود.',
  },
]

const STATUS_META: Record<TicketStatus, { label: string; className: string }> = {
  open: { label: 'باز', className: 'bg-error-subtle text-error' },
  in_progress: { label: 'در حال بررسی', className: 'bg-accent-subtle text-warning' },
  resolved: { label: 'بسته‌شده', className: 'bg-surface-sage text-success' },
}

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>(INITIAL_TICKETS)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatus>('all')
  const [selected, setSelected] = useState<SupportTicket | null>(null)
  const [replyText, setReplyText] = useState('')
  const [nextStatus, setNextStatus] = useState<TicketStatus>('resolved')
  const [banner, setBanner] = useState<string | null>(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'پشتیبانی | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const filtered = tickets.filter((ticket) => {
    if (statusFilter !== 'all' && ticket.status !== statusFilter) return false
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      return (
        ticket.subject.toLowerCase().includes(q) ||
        ticket.requesterName.toLowerCase().includes(q) ||
        ticket.category.toLowerCase().includes(q)
      )
    }
    return true
  })

  const openCount = tickets.filter((t) => t.status === 'open').length
  const progressCount = tickets.filter((t) => t.status === 'in_progress').length
  const resolvedCount = tickets.filter((t) => t.status === 'resolved').length

  function openReplyModal(ticket: SupportTicket) {
    setSelected(ticket)
    setReplyText(ticket.reply ?? '')
    setNextStatus(ticket.status === 'open' ? 'in_progress' : ticket.status)
  }

  function handleSaveReply(event: FormEvent) {
    event.preventDefault()
    if (!selected) return
    setTickets((prev) =>
      prev.map((item) =>
        item.id === selected.id
          ? { ...item, status: nextStatus, reply: replyText.trim() || item.reply }
          : item,
      ),
    )
    setBanner(`پاسخ تیکت «${selected.subject}» ثبت شد.`)
    setSelected(null)
  }

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">پشتیبانی</h1>

      {banner && <InlineAlert tone="success">{banner}</InlineAlert>}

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
            ['in_progress', 'در حال بررسی', 'bg-accent-subtle text-warning'],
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

      {filtered.length === 0 ? (
        <StateCard
          tone="empty"
          title="تیکتی پیدا نشد"
          action={
            <Button
              fullWidth
              onClick={() => {
                setSearch('')
                setStatusFilter('all')
              }}
            >
              پاک کردن فیلترها
            </Button>
          }
        >
          تیکتی با این فیلترها وجود ندارد.
        </StateCard>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((ticket) => (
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
                {ticket.requesterName} ({ticket.requesterRole}) · {ticket.category} ·{' '}
                {ticket.createdAt}
              </p>
              <p className="text-body-md text-primary">{ticket.message}</p>
              {ticket.reply && (
                <p className="rounded-md bg-surface-secondary p-3 text-body-md text-text-secondary">
                  پاسخ: {ticket.reply}
                </p>
              )}
              <Button variant="secondary" fullWidth onClick={() => openReplyModal(ticket)}>
                مشاهده و پاسخ
              </Button>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.subject ?? 'پاسخ به تیکت'}
        description={
          selected ? `${selected.requesterName} · ${selected.category}` : undefined
        }
        footer={
          <>
            <Button type="submit" form="support-reply-form" fullWidth>
              ثبت پاسخ
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setSelected(null)}>
              لغو
            </Button>
          </>
        }
      >
        <form id="support-reply-form" onSubmit={handleSaveReply} className="flex flex-col gap-4">
          <Select
            label="وضعیت تیکت"
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value as TicketStatus)}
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
