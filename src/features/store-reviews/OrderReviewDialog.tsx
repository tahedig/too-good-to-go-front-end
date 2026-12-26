import { useEffect, useId, useState, type FormEvent } from 'react'
import { Star } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Modal } from '@/components/ui/Modal'
import { StarRating } from '@/components/ui/StarRating'
import { emptyStarClass, filledStarClass, ratingSteps } from '@/components/ui/starRatingStyles'
import { ApiError } from '@/lib/api/client'
import { storeReviewsService, type StoreReview } from '@/services/storeReviewsService'
import type { OrderDto } from '@/types/orderTypes'

export function OrderReviewDialog({ order, onClose }: { order: OrderDto; onClose: () => void }) {
  const fieldId = useId()
  const [review, setReview] = useState<StoreReview | null>()
  const [attempt, setAttempt] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [rating, setRating] = useState(0)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const body = draft.trim()
  const invalid = [...body].length > 2000 || body.includes('\0')

  useEffect(() => {
    const controller = new AbortController()
    void storeReviewsService
      .getForOrder(order.id, controller.signal)
      .then((existing) => {
        if (!controller.signal.aborted) setReview(existing)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 404) {
          setReview(null)
        } else {
          setLoadError('دریافت نظر این سفارش ناموفق بود.')
        }
      })
    return () => controller.abort()
  }, [order.id, attempt])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (review !== null || !rating || invalid || saving) return
    setSaving(true)
    setSubmitError('')
    try {
      setReview(await storeReviewsService.submit(order.id, rating, body))
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        try {
          setReview(await storeReviewsService.getForOrder(order.id))
        } catch (lookupError) {
          setSubmitError(
            lookupError instanceof ApiError && lookupError.status === 404
              ? 'ثبت نظر فقط برای سفارش تکمیل‌شده امکان‌پذیر است.'
              : 'وضعیت نظر این سفارش مشخص نشد. دوباره تلاش کنید.',
          )
        }
      } else {
        setSubmitError(
          error instanceof ApiError && (error.status === 401 || error.status === 403)
            ? error.message
            : 'ارسال نظر ناموفق بود. دوباره تلاش کنید.',
        )
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} preventClose={saving} title="امتیاز و نظر شما" description={order.store.name}>
      {loadError ? (
        <InlineAlert tone="error">
          <p>{loadError}</p>
          <Button
            size="sm"
            variant="tertiary"
            onClick={() => {
              setLoadError('')
              setAttempt((value) => value + 1)
            }}
          >
            تلاش دوباره
          </Button>
        </InlineAlert>
      ) : review === undefined ? (
        <p role="status" className="text-sm text-text-secondary">در حال دریافت نظر سفارش…</p>
      ) : review ? (
        <div className="space-y-3">
          <InlineAlert tone="success">نظر شما برای این سفارش ثبت شده است.</InlineAlert>
          <StarRating value={review.rating} />
          {review.body && <p dir="auto" className="wrap-anywhere whitespace-pre-wrap text-right text-sm leading-[22px]">{review.body}</p>}
        </div>
      ) : (
        <form className="flex flex-col gap-3" onSubmit={submit}>
          <fieldset disabled={saving}>
            <legend className="text-base font-semibold">امتیاز شما</legend>
            <div dir="ltr" className="mt-1 flex justify-end">
              {ratingSteps.map((step) => (
                <label key={step} className="cursor-pointer">
                  <input
                    type="radio"
                    name={fieldId}
                    value={step}
                    checked={rating === step}
                    onChange={() => setRating(step)}
                    className="peer sr-only"
                    aria-label={`${step.toLocaleString('fa-IR')} از ۵`}
                    required
                  />
                  <span className="grid size-11 place-items-center rounded-md peer-focus-visible:outline-2 peer-focus-visible:outline-focus">
                    <Star className={`size-6 ${step <= rating ? `fill-current ${filledStarClass}` : emptyStarClass}`} aria-hidden="true" />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor={`${fieldId}-body`} className="text-base font-semibold">نظر شما (اختیاری)</label>
          <textarea
            id={`${fieldId}-body`}
            className="min-h-[84px] w-full resize-y rounded-[12px] border border-[#E6E0D5] bg-[#FAF6EE] p-2 text-sm leading-[22px] focus-visible:outline-2 focus-visible:outline-focus dark:border-border-default dark:bg-background"
            value={draft}
            readOnly={saving}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="از تجربهٔ خرید خود بنویسید…"
            aria-describedby={`${fieldId}-help`}
            aria-invalid={invalid || undefined}
          />
          <p id={`${fieldId}-help`} className={`text-xs ${invalid ? 'text-error' : 'text-text-secondary'}`}>
            {invalid ? 'متن نظر باید حداکثر ۲۰۰۰ نویسهٔ معتبر داشته باشد.' : 'حداکثر ۲۰۰۰ نویسه'}
          </p>
          {submitError && <InlineAlert tone="error">{submitError}</InlineAlert>}
          <Button type="submit" size="sm" fullWidth className="h-11! rounded-[12px]!" disabled={!rating || invalid} isLoading={saving}>
            ارسال نظر
          </Button>
        </form>
      )}
    </Modal>
  )
}
