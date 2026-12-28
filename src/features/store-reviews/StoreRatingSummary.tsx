import { useEffect, useId, useState } from 'react'
import { Star } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { StarRating } from '@/components/ui/StarRating'
import { storeReviewsService, type StoreReview } from '@/services/storeReviewsService'

const panelClass =
  'rounded-[16px] border border-[#E1DBD0] bg-surface p-4 dark:border-border-default'
const distributionColors: Record<number, string> = {
  5: '#326747',
  4: '#8FC7A0',
  3: '#C28A0B',
  2: '#E8B477',
  1: '#A33E32',
}

async function loadRatings(storeId: string, signal: AbortSignal, admin: boolean) {
  const reviews: StoreReview[] = []
  const list = admin ? storeReviewsService.listForAdmin : storeReviewsService.list
  const first = await list(storeId, 1, signal, 50)
  reviews.push(...first.items)
  let page = 2
  let hasMore = first.has_more
  while (hasMore && !signal.aborted) {
    const result = await list(storeId, page, signal, 50)
    reviews.push(...result.items)
    hasMore = result.has_more
    page += 1
  }
  const uniqueReviews = [...new Map(reviews.map((review) => [review.id, review])).values()]
  return { average: first.rating_avg, count: first.rating_count, reviews: uniqueReviews }
}

export function StoreRatingSummary({
  storeId,
  storeName,
  percentages = false,
  admin = false,
}: {
  storeId: string
  storeName?: string
  percentages?: boolean
  admin?: boolean
}) {
  const titleId = useId()
  const [ratings, setRatings] = useState<Awaited<ReturnType<typeof loadRatings>>>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void loadRatings(storeId, controller.signal, admin)
      .then((result) => {
        if (!controller.signal.aborted) setRatings(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [storeId, attempt, admin])

  return (
    <section aria-labelledby={titleId} className={`${panelClass} space-y-3`}>
      <h2 id={titleId} className="text-base leading-[22px] font-semibold">
        {storeName ? 'امتیاز مشتریان به فروشگاه' : 'امتیازات'}
      </h2>
      {storeName && <p className="text-xs text-text-secondary">فروشگاه {storeName}</p>}
      {failed ? (
        <InlineAlert tone="error">
          <p>دریافت امتیازات ناموفق بود.</p>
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
      ) : !ratings ? (
        <p role="status" className="text-xs text-text-secondary">
          در حال دریافت امتیازات…
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {ratings.count > 0 ? (
              <StarRating value={ratings.average} />
            ) : (
              <span
                role="img"
                aria-label="هنوز امتیازی ثبت نشده است"
                className="flex gap-1 text-[#E1DBD0]"
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star key={star} className="size-4" aria-hidden="true" />
                ))}
              </span>
            )}
            <p className="text-xs font-medium">
              {ratings.count > 0
                ? `${ratings.count.toLocaleString('fa-IR')} امتیاز`
                : 'هنوز امتیازی ثبت نشده است'}
            </p>
          </div>
          {!percentages && (
            <p className="text-xs leading-[18px] text-text-secondary">
              فقط امتیاز سفارش‌های تکمیل‌شده محاسبه می‌شود.
            </p>
          )}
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
                    <div
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: percentages
                          ? distributionColors[stars]
                          : 'var(--color-primary)',
                        width: `${ratings.count ? (count / ratings.count) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <span className="shrink-0 text-text-secondary">
                    {percentages
                      ? `${Math.round(ratings.count ? (count / ratings.count) * 100 : 0).toLocaleString('fa-IR')}٪`
                      : `${count.toLocaleString('fa-IR')} نظر`}
                  </span>
                </div>
              )
            })}
          </div>
          {percentages && (
            <p className="text-xs leading-[18px] text-text-secondary">
              فقط امتیاز سفارش‌های تکمیل‌شده محاسبه می‌شود.
            </p>
          )}
        </>
      )}
    </section>
  )
}
