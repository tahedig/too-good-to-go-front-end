import { Star } from 'lucide-react'

export const ratingSteps = [1, 2, 3, 4, 5]
export const filledStarClass = 'text-[#9A4A07] dark:text-[#E9A568]'
export const emptyStarClass = 'text-[#D5CFC4] dark:text-text-secondary'

const scoreFormat = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 })

export function StarRating({
  value,
  scoreFirst = false,
}: {
  value: number
  scoreFirst?: boolean
}) {
  const score = scoreFormat.format(value)

  return (
    <span
      dir="ltr"
      role="img"
      aria-label={`امتیاز ${score} از ۵`}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-text-primary ${scoreFirst ? 'flex-row-reverse' : ''}`}
    >
      <span className="flex" aria-hidden="true">
        {ratingSteps.map((step) => {
          const fill = Math.max(0, Math.min(1, value - step + 1))
          return (
            <span key={step} className="relative size-4">
              <Star className={`size-4 ${emptyStarClass}`} />
              {fill > 0 && (
                <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                  <Star className={`size-4 max-w-none fill-current ${filledStarClass}`} />
                </span>
              )}
            </span>
          )
        })}
      </span>
      <bdi aria-hidden="true">{score}</bdi>
    </span>
  )
}
