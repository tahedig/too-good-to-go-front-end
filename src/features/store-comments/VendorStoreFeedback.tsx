import { useEffect, useId, useState } from 'react'
import { Search, Star } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { StarRating } from '@/components/ui/StarRating'
import { storeCommentsService, type StoreComment } from '@/services/storeCommentsService'
import { storeReviewsService, type StoreReview } from '@/services/storeReviewsService'
import { VendorReply } from './VendorReply'

const panelClass = 'rounded-[16px] border border-[#E1DBD0] bg-surface p-4 dark:border-border-default'

async function loadComments(storeId: string, signal: AbortSignal) {
  const comments: StoreComment[] = []
  let page = 1
  let hasMore = true
  while (hasMore && !signal.aborted) {
    const result = await storeCommentsService.list(storeId, page, signal)
    comments.push(...result.items)
    hasMore = result.has_more
    page += 1
  }
  return [...new Map(comments.map((comment) => [comment.id, comment])).values()]
}

async function loadRatings(storeId: string, signal: AbortSignal) {
  const reviews: StoreReview[] = []
  const first = await storeReviewsService.list(storeId, 1, signal, 50)
  reviews.push(...first.items)
  let page = 2
  let hasMore = first.has_more
  while (hasMore && !signal.aborted) {
    const result = await storeReviewsService.list(storeId, page, signal, 50)
    reviews.push(...result.items)
    hasMore = result.has_more
    page += 1
  }
  const uniqueReviews = [...new Map(reviews.map((review) => [review.id, review])).values()]
  return { average: first.rating_avg, count: first.rating_count, reviews: uniqueReviews }
}

function VendorRatings({ storeId }: { storeId: string }) {
  const titleId = useId()
  const [ratings, setRatings] = useState<Awaited<ReturnType<typeof loadRatings>>>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void loadRatings(storeId, controller.signal).then((result) => {
      if (!controller.signal.aborted) setRatings(result)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [storeId, attempt])

  return (
    <section aria-labelledby={titleId} className={`${panelClass} space-y-3`}>
      <h2 id={titleId} className="text-base leading-[22px] font-semibold">امتیازات</h2>
      {failed ? (
        <InlineAlert tone="error">
          <p>دریافت امتیازات ناموفق بود.</p>
          <Button size="sm" variant="tertiary" onClick={() => { setFailed(false); setAttempt((value) => value + 1) }}>
            تلاش دوباره
          </Button>
        </InlineAlert>
      ) : !ratings ? (
        <p role="status" className="text-xs text-text-secondary">در حال دریافت امتیازات…</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {ratings.count > 0 ? <StarRating value={ratings.average} /> : (
              <span role="img" aria-label="هنوز امتیازی ثبت نشده است" className="flex gap-1 text-[#E1DBD0]">
                {[1, 2, 3, 4, 5].map((star) => <Star key={star} className="size-4" aria-hidden="true" />)}
              </span>
            )}
            <p className="text-xs font-medium">
              {ratings.count > 0 ? `${ratings.count.toLocaleString('fa-IR')} امتیاز` : 'هنوز امتیازی ثبت نشده است'}
            </p>
          </div>
          <p className="text-xs leading-[18px] text-text-secondary">فقط امتیاز سفارش‌های تکمیل‌شده محاسبه می‌شود.</p>
          <div className="space-y-3">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = ratings.reviews.filter((review) => review.rating === stars).length
              return (
                <div key={stars} className="flex items-center gap-2 text-xs leading-4">
                  <span className="shrink-0">{stars.toLocaleString('fa-IR')} ستاره</span>
                  <div
                    role="meter"
                    aria-label={`${stars.toLocaleString('fa-IR')} ستاره`}
                    aria-valuemin={0}
                    aria-valuemax={Math.max(ratings.count, 1)}
                    aria-valuenow={count}
                    className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEE8DD] dark:bg-surface-secondary"
                  >
                    <div className="h-full rounded-full bg-primary" style={{ width: `${ratings.count ? count / ratings.count * 100 : 0}%` }} />
                  </div>
                  <span className="shrink-0 text-text-secondary">{count.toLocaleString('fa-IR')} نظر</span>
                </div>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}

function VendorComments({ storeId, storeName }: { storeId: string; storeName: string }) {
  const titleId = useId()
  const searchId = useId()
  const [comments, setComments] = useState<StoreComment[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<'all' | 'newest' | 'unanswered'>('all')

  useEffect(() => {
    const controller = new AbortController()
    void loadComments(storeId, controller.signal).then((result) => {
      if (!controller.signal.aborted) setComments(result)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [storeId, attempt])

  const search = query.trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLocaleLowerCase('fa-IR')
  const visible = (comments ?? []).filter((comment) => {
    const text = `${comment.body} ${comment.author_display_name ?? ''} ${comment.reply?.body ?? ''}`
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLocaleLowerCase('fa-IR')
    return (activeFilter !== 'unanswered' || !comment.reply) && text.includes(search)
  })

  return (
    <section aria-labelledby={titleId} className={`${panelClass} space-y-3`}>
      <h2 id={titleId} className="text-base leading-[22px] font-semibold">نظرات</h2>
      <p className="text-xs leading-[18px] text-text-secondary">{storeName} · فقط محتوای فروشگاه شما</p>
      <div className="space-y-3 px-4 py-4">
        <div className="relative">
          <label htmlFor={searchId} className="sr-only">جست‌وجوی دیدگاه‌ها</label>
          <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2" aria-hidden="true" />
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
            variant={activeFilter === 'all' ? 'primary' : 'secondary'}
            size="md"
            aria-pressed={activeFilter === 'all'}
            onClick={() => setActiveFilter('all')}
          >
            همه
          </Button>
          <Button variant="secondary" size="md" disabled title="فیلتر گزارش‌شده به پشتیبانی سرور نیاز دارد">گزارش‌شده</Button>
          <Button
            variant={activeFilter === 'newest' ? 'primary' : 'secondary'}
            size="md"
            aria-pressed={activeFilter === 'newest'}
            onClick={() => setActiveFilter('newest')}
          >
            جدیدترین
          </Button>
          <Button
            variant={activeFilter === 'unanswered' ? 'primary' : 'secondary'}
            size="md"
            aria-pressed={activeFilter === 'unanswered'}
            onClick={() => setActiveFilter('unanswered')}
          >
            بی‌پاسخ
          </Button>
        </div>
        {failed ? (
          <InlineAlert tone="error">
            <p>دریافت نظرات ناموفق بود.</p>
            <Button size="sm" variant="tertiary" onClick={() => { setFailed(false); setAttempt((value) => value + 1) }}>تلاش دوباره</Button>
          </InlineAlert>
        ) : !comments ? (
          <p role="status" className="text-xs text-text-secondary">در حال دریافت نظرات…</p>
        ) : visible.length === 0 ? (
          <p role="status" className="py-4 text-sm text-text-secondary">دیدگاهی پیدا نشد.</p>
        ) : (
          <div className="divide-y divide-border-default">
            {visible.map((comment) => (
              <VendorReply
                key={comment.id}
                embedded
                storeId={storeId}
                storeName={storeName}
                comment={comment}
                loading={false}
                onChange={(patch) => setComments((current) => current?.map((item) => item.id === comment.id ? { ...item, ...patch } : item))}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export function VendorStoreFeedback({ storeId, storeName }: { storeId: string; storeName: string }) {
  return (
    <div className="space-y-3 text-text-primary">
      <VendorRatings storeId={storeId} />
      <VendorComments storeId={storeId} storeName={storeName} />
    </div>
  )
}
