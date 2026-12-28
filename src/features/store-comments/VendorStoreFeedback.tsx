import { useEffect, useId, useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { storeCommentsService, type StoreComment } from '@/services/storeCommentsService'
import { StoreRatingSummary } from '@/features/store-reviews/StoreRatingSummary'
import { adminCommentReportsApi } from '@/features/admin/api/adminCommentReportsApi'
import { CommentCard } from './CommentCard'
import { VendorReply } from './VendorReply'

const panelClass =
  'rounded-[16px] border border-[#E1DBD0] bg-surface p-4 dark:border-border-default'

async function loadComments(storeId: string, signal: AbortSignal, admin: boolean) {
  const comments: StoreComment[] = []
  const list = admin ? storeCommentsService.listForAdmin : storeCommentsService.list
  let page = 1
  let hasMore = true
  while (hasMore && !signal.aborted) {
    const result = await list(storeId, page, signal)
    comments.push(...result.items)
    hasMore = result.has_more
    page += 1
  }
  return [...new Map(comments.map((comment) => [comment.id, comment])).values()]
}

async function loadReportedIds(storeId: string, signal: AbortSignal, admin: boolean) {
  const ids = new Set<string>()
  let page = 1
  let hasMore = true
  while (hasMore && !signal.aborted) {
    const result = await adminCommentReportsApi.listForStore(storeId, page, admin, signal)
    for (const report of result.items) {
      if (report.store_id === storeId) ids.add(report.comment_id)
    }
    hasMore = result.has_more
    page += 1
  }
  return ids
}

function StoreCommentsPanel({
  storeId,
  storeName,
  admin = false,
}: {
  storeId: string
  storeName: string
  admin?: boolean
}) {
  const titleId = useId()
  const searchId = useId()
  const [comments, setComments] = useState<StoreComment[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<'all' | 'newest' | 'unanswered' | 'reported'>('all')
  const [reportedIds, setReportedIds] = useState<Set<string>>()
  const [reportsFailed, setReportsFailed] = useState(false)
  const [reportAttempt, setReportAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void loadComments(storeId, controller.signal, admin)
      .then((result) => {
        if (!controller.signal.aborted) setComments(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [storeId, attempt, admin])

  useEffect(() => {
    const controller = new AbortController()
    void loadReportedIds(storeId, controller.signal, admin)
      .then((ids) => {
        if (!controller.signal.aborted) setReportedIds(ids)
      })
      .catch(() => {
        if (!controller.signal.aborted) setReportsFailed(true)
      })
    return () => controller.abort()
  }, [storeId, admin, reportAttempt])

  const search = query.trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLocaleLowerCase('fa-IR')
  const visible = (comments ?? []).filter((comment) => {
    const text = `${comment.body} ${comment.author_display_name ?? ''} ${comment.reply?.body ?? ''}`
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .toLocaleLowerCase('fa-IR')
    const reported = reportedIds?.has(comment.id) || comment.reported_by_viewer
    return (
      (activeFilter !== 'unanswered' || !comment.reply) &&
      (activeFilter !== 'reported' || reported) &&
      text.includes(search)
    )
  })

  return (
    <section aria-labelledby={titleId} className={`${panelClass} space-y-3`}>
      <h2 id={titleId} className="text-base leading-[22px] font-semibold">
        نظرات
      </h2>
      <p className="text-xs leading-[18px] text-text-secondary">
        {storeName} · دیدگاه‌های این فروشگاه
      </p>
      <div className="space-y-3 px-4 py-4">
        <div className="relative">
          <label htmlFor={searchId} className="sr-only">
            جست‌وجوی دیدگاه‌ها
          </label>
          <Search
            className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی دیدگاه‌ها"
            className="h-[52px] w-full rounded-[16px] border border-[#E1DBD0] bg-surface ps-12 pe-3 text-sm placeholder:text-text-secondary focus-visible:outline-2 focus-visible:outline-focus dark:border-border-default"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            className={
              activeFilter === 'all'
                ? 'bg-primary-subtle! text-primary! hover:bg-surface-sage!'
                : ''
            }
            variant="secondary"
            size="md"
            aria-pressed={activeFilter === 'all'}
            onClick={() => setActiveFilter('all')}
          >
            همه
          </Button>
          <Button
            variant="secondary"
            size="md"
            aria-pressed={activeFilter === 'reported'}
            className={activeFilter === 'reported' ? 'bg-primary-subtle! text-primary! hover:bg-surface-sage!' : ''}
            onClick={() => setActiveFilter('reported')}
          >
            گزارش‌شده
          </Button>
          <Button
            variant="secondary"
            className={
              activeFilter === 'newest'
                ? 'bg-primary-subtle! text-primary! hover:bg-surface-sage!'
                : ''
            }
            size="md"
            aria-pressed={activeFilter === 'newest'}
            onClick={() => setActiveFilter('newest')}
          >
            جدیدترین
          </Button>
          <Button
            variant="secondary"
            className={
              activeFilter === 'unanswered'
                ? 'bg-primary-subtle! text-primary! hover:bg-surface-sage!'
                : ''
            }
            size="md"
            aria-pressed={activeFilter === 'unanswered'}
            onClick={() => setActiveFilter('unanswered')}
          >
            بی‌پاسخ
          </Button>
        </div>
        {activeFilter === 'reported' && reportsFailed ? (
          <InlineAlert tone="error">
            <p>دریافت دیدگاه‌های گزارش‌شده ناموفق بود.</p>
            <Button size="sm" variant="tertiary" onClick={() => {
              setReportsFailed(false)
              setReportedIds(undefined)
              setReportAttempt((value) => value + 1)
            }}>تلاش دوباره</Button>
          </InlineAlert>
        ) : activeFilter === 'reported' && !reportedIds ? (
          <p role="status" className="text-xs text-text-secondary">در حال دریافت دیدگاه‌های گزارش‌شده…</p>
        ) : failed ? (
          <InlineAlert tone="error">
            <p>دریافت نظرات ناموفق بود.</p>
            <Button
              size="sm"
              variant="tertiary"
              onClick={() => {
                setFailed(false)
                setAttempt((value) => value + 1)
              }}
            >
              تلاش دوباره
            </Button>
          </InlineAlert>
        ) : !comments ? (
          <p role="status" className="text-xs text-text-secondary">
            در حال دریافت نظرات…
          </p>
        ) : visible.length === 0 ? (
          <p role="status" className="py-4 text-sm text-text-secondary">
            دیدگاهی پیدا نشد.
          </p>
        ) : (
          <div className="divide-y divide-border-default">
            {visible.map((comment) =>
              admin ? (
                <CommentCard
                  key={comment.id}
                  embedded
                  readOnly
                  storeId={storeId}
                  storeName={storeName}
                  comment={comment}
                  canInteract={false}
                  busy={false}
                  onLikeChange={() => undefined}
                />
              ) : (
                <VendorReply
                  key={comment.id}
                  embedded
                  storeId={storeId}
                  storeName={storeName}
                  comment={comment}
                  loading={false}
                  onChange={(patch) =>
                    setComments((current) =>
                      current?.map((item) =>
                        item.id === comment.id ? { ...item, ...patch } : item,
                      ),
                    )
                  }
                />
              ),
            )}
          </div>
        )}
      </div>
    </section>
  )
}

export function VendorStoreFeedback({
  storeId,
  storeName,
  admin = false,
}: {
  storeId: string
  storeName: string
  admin?: boolean
}) {
  return (
    <div className="space-y-3 text-text-primary">
      <StoreRatingSummary
        storeId={storeId}
        storeName={admin ? storeName : undefined}
        percentages={admin}
        admin={admin}
      />
      <StoreCommentsPanel storeId={storeId} storeName={storeName} admin={admin} />
    </div>
  )
}
