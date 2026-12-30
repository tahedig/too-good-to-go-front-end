import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { TextArea } from '@/components/ui/TextArea'
import { formatAdminDate, formatAdminDateTime } from '@/features/admin/utils/adminFormat'
import { ApiError } from '@/lib/api/client'
import { toPersianDigits } from '@/lib/digits'
import {
  adminCommentReportsApi,
  type AdminCommentReport,
  type CommentReportStatus,
} from './api/adminCommentReportsApi'

const statuses = {
  pending: { label: 'در انتظار بررسی', className: 'bg-warning-subtle text-warning' },
  reviewed: { label: 'بررسی‌شده', className: 'bg-surface-sage text-success' },
  rejected: { label: 'ردشده', className: 'bg-error-subtle text-error' },
}

function ReportReview({
  report,
  onClose,
  onSaved,
}: {
  report: AdminCommentReport
  onClose: () => void
  onSaved: () => void
}) {
  const [note, setNote] = useState('')
  const [decision, setDecision] = useState<'keep' | 'delete' | 'reject'>('keep')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const fieldId = useId()
  const invalidNote = [...note.trim()].length > 2000 || note.includes('\0')
  const deleting = decision === 'delete'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!note.trim() || invalidNote || saving || conflict || (deleting && !confirmDelete)) return
    setSaving(true)
    setError('')
    try {
      await adminCommentReportsApi.review(
        report.id,
        decision === 'reject' ? 'rejected' : 'reviewed',
        note.trim(),
        deleting,
      )
      onSaved()
    } catch (failure) {
      setConflict(failure instanceof ApiError && failure.status === 409)
      setError(
        failure instanceof ApiError && failure.status === 409
          ? 'این گزارش قبلاً بررسی شده است. فهرست را تازه‌سازی کنید.'
          : 'ثبت نتیجهٔ بررسی ناموفق بود. دوباره تلاش کنید.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      preventClose={saving}
      title="بررسی گزارش"
      description={report.store_name}
    >
      <p className="whitespace-pre-wrap text-sm leading-6">{report.comment_body}</p>
      <p className="text-sm text-text-secondary">دلیل گزارش · {report.reason}</p>
      <form className="flex flex-col gap-3" onSubmit={submit}>
        <Select
          id={`${fieldId}-decision`}
          label="نتیجهٔ بررسی"
          variant="filter"
          value={decision}
          disabled={saving}
          onValueChange={(value) => {
            setDecision(value as 'keep' | 'delete' | 'reject')
            setConfirmDelete(false)
          }}
          options={[
            { value: 'keep', label: 'تأیید گزارش و حفظ دیدگاه' },
            {
              value: 'delete',
              label: 'تأیید گزارش و حذف دیدگاه',
              disabled: report.comment_deleted,
            },
            { value: 'reject', label: 'رد گزارش' },
          ]}
        />
        <p className="text-xs leading-5 text-text-secondary">
          نتیجه و یادداشت در سوابق گزارش و بخش گزارش‌های فروشگاه نمایش داده می‌شود.
        </p>
        {report.comment_deleted && (
          <InlineAlert>
            این دیدگاه قبلاً حذف شده است. می‌توانید بررسی گزارش را ثبت کنید.
          </InlineAlert>
        )}
        {deleting && (
          <div className="space-y-2 rounded-md bg-error-subtle p-3 text-sm leading-6">
            <p>دیدگاه، پسندها و پاسخ فروشگاه حذف می‌شوند. متن اصلی و سوابق گزارش حفظ می‌شوند.</p>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-error"
                checked={confirmDelete}
                disabled={saving}
                onChange={(event) => setConfirmDelete(event.target.checked)}
                required
              />
              حذف دائمی دیدگاه را تأیید می‌کنم.
            </label>
          </div>
        )}
        <TextArea
          id={`${fieldId}-note`}
          label="یادداشت بررسی"
          required
          maxLength={2000}
          rows={4}
          readOnly={saving}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        {invalidNote && (
          <p className="text-xs text-error">یادداشت باید حداکثر ۲۰۰۰ نویسهٔ معتبر داشته باشد.</p>
        )}
        {conflict && (
          <Button variant="secondary" onClick={onSaved}>
            تازه‌سازی فهرست
          </Button>
        )}
        <Button
          type="submit"
          variant={deleting ? 'destructive' : 'primary'}
          disabled={!note.trim() || invalidNote || conflict || (deleting && !confirmDelete)}
          isLoading={saving}
        >
          {deleting ? 'حذف دیدگاه و ثبت نتیجه' : 'ثبت نتیجه'}
        </Button>
      </form>
    </Modal>
  )
}

export function CommentReports() {
  const titleId = useId()
  const [filter, setFilter] = useState<'all' | CommentReportStatus>('all')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [feed, setFeed] = useState<{
    filter: string
    page: number
    attempt: number
    items: AdminCommentReport[]
    hasMore: boolean
    error?: string
    unavailable?: boolean
  }>()
  const [selected, setSelected] = useState<AdminCommentReport | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void adminCommentReportsApi
      .list(filter, page, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setFeed({ filter, page, attempt, items: result.items, hasMore: result.has_more })
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return
        const unavailable =
          failure instanceof ApiError && (failure.status === 404 || failure.status === 501)
        setFeed({
          filter,
          page,
          attempt,
          items: [],
          hasMore: false,
          unavailable,
          error: unavailable ? undefined : 'دریافت گزارش‌ها ناموفق بود.',
        })
      })
    return () => controller.abort()
  }, [filter, page, attempt])

  const current =
    feed?.filter === filter && feed.page === page && feed.attempt === attempt ? feed : undefined
  const filters = [
    { value: 'all', label: 'همه' },
    ...Object.entries(statuses).map(([value, meta]) => ({ value, label: meta.label })),
  ] as const

  return (
    <section
      id="comment-reports"
      aria-labelledby={titleId}
      className="scroll-mt-20 space-y-3 rounded-[16px] border border-border-default bg-surface p-4"
    >
      <h2 id={titleId} className="text-base font-semibold">
        مدیریت دیدگاه‌ها و گزارش‌ها
      </h2>
      <p className="text-xs leading-5 text-text-secondary">
        گزارش‌های دیدگاه‌های تمام فروشگاه‌ها را بررسی کنید.
      </p>
      <div className="flex flex-wrap gap-2">
        {filters.map(({ value, label }) => (
          <Button
            key={value}
            size="sm"
            variant="secondary"
            aria-pressed={filter === value}
            className={
              filter === value ? 'bg-primary-subtle! text-primary! hover:bg-surface-sage!' : ''
            }
            onClick={() => {
              setFilter(value as 'all' | CommentReportStatus)
              setPage(1)
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      {!current ? (
        <p role="status" className="text-sm text-text-secondary">
          در حال دریافت گزارش‌ها…
        </p>
      ) : current.unavailable ? (
        <p
          role="status"
          className="rounded-md bg-surface-secondary p-4 text-sm leading-6 text-text-secondary"
        >
          مدیریت گزارش‌های دیدگاه‌ها هنوز در دسترس نیست.
        </p>
      ) : current.error ? (
        <InlineAlert tone="error">
          <p>{current.error}</p>
          <Button variant="tertiary" size="sm" onClick={() => setAttempt((value) => value + 1)}>
            تلاش دوباره
          </Button>
        </InlineAlert>
      ) : current.items.length === 0 ? (
        <p className="py-4 text-sm text-text-secondary">گزارشی با این وضعیت پیدا نشد.</p>
      ) : (
        current.items.map((report) => (
          <article
            key={report.id}
            className="space-y-2 rounded-[10px] border border-border-default bg-surface-secondary p-3 text-sm"
          >
            <header className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">
                گزارش دیدگاه · {toPersianDigits(report.id.slice(0, 8))}
              </h3>
              <span
                className={`rounded-full px-2 py-1 text-xs ${statuses[report.status].className}`}
              >
                {statuses[report.status].label}
              </span>
            </header>
            <p className="text-xs text-text-secondary">
              نویسنده · {report.comment_author_display_name || 'مشتری'} ·{' '}
              {formatAdminDate(report.created_at)}
            </p>
            <p className="text-xs text-text-secondary">
              گزارش‌دهنده · {report.reporter_display_name || 'کاربر'}
            </p>
            <Link
              className="text-xs underline underline-offset-4"
              to={`/admin/stores/${encodeURIComponent(report.store_id)}`}
              state={{ backTo: '/admin/support#comment-reports' }}
            >
              فروشگاه · {report.store_name}
            </Link>
            <p dir="auto" className="wrap-anywhere whitespace-pre-wrap text-right leading-6">
              {report.comment_body}
            </p>
            <p className="text-xs leading-5 text-text-secondary">دلیل گزارش · {report.reason}</p>
            {report.status !== 'pending' && (
              <p className="text-xs font-medium">
                {report.delete_comment
                  ? 'اقدام مدیر · حذف دیدگاه'
                  : report.status === 'rejected'
                    ? 'اقدام مدیر · رد گزارش'
                    : 'اقدام مدیر · تأیید گزارش و حفظ دیدگاه'}
              </p>
            )}
            {report.comment_deleted && <p className="text-xs text-error">دیدگاه حذف شده است.</p>}
            {report.review_note && (
              <p className="text-xs leading-5 text-text-secondary">
                نتیجهٔ بررسی · {report.review_note}
              </p>
            )}
            {report.reviewed_at && (
              <p className="text-xs text-text-secondary">
                تاریخ بررسی · {formatAdminDateTime(report.reviewed_at)}
              </p>
            )}
            {report.status === 'pending' && (
              <Button variant="secondary" size="sm" onClick={() => setSelected(report)}>
                بررسی گزارش
              </Button>
            )}
          </article>
        ))
      )}
      {current && !current.error && !current.unavailable && (
        <div className="flex justify-between gap-2">
          {page > 1 && (
            <Button size="sm" variant="tertiary" onClick={() => setPage((value) => value - 1)}>
              صفحهٔ قبل
            </Button>
          )}
          {current.hasMore && (
            <Button size="sm" variant="tertiary" onClick={() => setPage((value) => value + 1)}>
              صفحهٔ بعد
            </Button>
          )}
        </div>
      )}
      {selected && (
        <ReportReview
          report={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null)
            setAttempt((value) => value + 1)
          }}
        />
      )}
    </section>
  )
}
