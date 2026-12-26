import { UserRound } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { StarRating } from '@/components/ui/StarRating'
import type { useStoreReviews } from './useStoreReviews'

const reviewDate = new Intl.DateTimeFormat('fa-IR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Tehran',
})

export function StoreReviews({ feed }: { feed: ReturnType<typeof useStoreReviews> }) {
  const { result, loading, failedPage, requestPage } = feed

  return (
    <section id="store-reviews" aria-labelledby="store-reviews-title" className="min-w-0 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="store-reviews-title" className="text-lg leading-[26px] font-bold text-text-primary">
          امتیازها و نظر خریداران
        </h2>
        {result && result.rating_count > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <StarRating value={result.rating_avg} />
            <span className="text-xs font-medium text-text-secondary">
              {result.rating_count.toLocaleString('fa-IR')} امتیاز
            </span>
          </div>
        )}
      </header>

      {result?.items.map((review) => (
        <article key={review.id} className="space-y-2 rounded-[16px] border border-[#E6E0D5] bg-surface p-4 dark:border-border-default">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-secondary text-text-secondary">
                <UserRound className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-base leading-6 font-semibold">خریدار</h3>
                <time dateTime={review.created_at} className="block text-xs leading-[18px] text-text-secondary">
                  {reviewDate.format(new Date(review.created_at))}
                </time>
              </div>
            </div>
            <StarRating value={review.rating} />
          </header>
          {review.body && (
            <p dir="auto" className="wrap-anywhere whitespace-pre-wrap text-right text-sm leading-[22px]">
              {review.body}
            </p>
          )}
        </article>
      ))}

      {loading && <p role="status" className="text-sm text-text-secondary">در حال دریافت نظر خریداران…</p>}
      {failedPage !== undefined && (
        <InlineAlert tone="error">
          <p>دریافت نظر خریداران ناموفق بود.</p>
          <Button size="sm" variant="tertiary" onClick={() => requestPage(failedPage)}>
            تلاش دوباره
          </Button>
        </InlineAlert>
      )}
      {!loading && failedPage === undefined && result?.has_more && (
        <Button size="sm" variant="secondary" onClick={() => requestPage(result.page + 1)}>
          نظرهای بیشتر
        </Button>
      )}
      {result?.rating_count === 0 && (
        <p className="rounded-[16px] border border-[#E6E0D5] bg-surface p-4 text-sm leading-[22px] text-text-secondary dark:border-border-default">
          هنوز امتیازی برای این فروشگاه ثبت نشده است.
        </p>
      )}
      <ButtonLink to="/orders" size="sm" variant="tertiary">ثبت امتیاز از سفارش‌های گذشته</ButtonLink>
    </section>
  )
}
