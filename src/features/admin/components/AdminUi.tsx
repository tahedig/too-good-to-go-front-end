import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import type { DescribedError } from '@/features/vendor-approval/errors'
import { toPersianDigits } from '@/lib/digits'

export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-caption text-text-secondary">{label}</dt>
      <dd className="text-end text-label-md text-primary">{children}</dd>
    </div>
  )
}

export function AdminStatusPill({
  label,
  className,
  fullWidth = true,
}: {
  label: string
  className: string
  fullWidth?: boolean
}) {
  return (
    <span
      className={`inline-flex h-7 items-center justify-center rounded-sm px-2.5 text-caption whitespace-nowrap ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
    >
      {label}
    </span>
  )
}

export function AdminErrorCard({
  title,
  error,
  onRetry,
  hideRetryOnNotFound = false,
}: {
  title: string
  error: DescribedError
  onRetry: () => void
  hideRetryOnNotFound?: boolean
}) {
  const location = useLocation()
  const loginReturnTo = encodeURIComponent(location.pathname + location.search)

  return (
    <StateCard
      tone="error"
      title={title}
      action={
        error.unauthorized || error.forbidden ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              to={`/admin/login?returnTo=${loginReturnTo}`}
              className={linkButtonClass('primary', 'w-full')}
            >
              ورود به پنل مدیریت
            </Link>
            <Button variant="secondary" fullWidth size="md" onClick={onRetry}>
              تلاش دوباره
            </Button>
          </div>
        ) : hideRetryOnNotFound && error.notFound ? undefined : (
          <Button fullWidth size="md" onClick={onRetry}>
            تلاش دوباره
          </Button>
        )
      }
    >
      {error.message}
    </StateCard>
  )
}

export function AdminPagination({
  page,
  totalPages,
  disabled = false,
  onPageChange,
}: {
  page: number
  totalPages: number
  disabled?: boolean
  onPageChange: (nextPage: number) => void
}) {
  if (totalPages <= 1) return null
  return (
    <nav
      aria-label="صفحه‌بندی"
      className="flex items-center justify-between gap-3 rounded-lg border border-border-default bg-surface p-4"
    >
      <Button
        variant="tertiary"
        size="sm"
        icon={<ChevronRight className="size-6" />}
        disabled={page <= 1 || disabled}
        onClick={() => onPageChange(page - 1)}
      >
        قبلی
      </Button>
      <span className="text-caption text-text-secondary">
        صفحهٔ {toPersianDigits(page)} از {toPersianDigits(totalPages)}
      </span>
      <Button
        variant="tertiary"
        size="sm"
        disabled={page >= totalPages || disabled}
        onClick={() => onPageChange(page + 1)}
      >
        بعدی
        <ChevronLeft className="size-6" />
      </Button>
    </nav>
  )
}

export function AdminFilterPills<T extends string>({
  ariaLabel,
  value,
  options,
  onChange,
}: {
  ariaLabel: string
  value: T
  options: readonly { value: T; label: string; tone: string }[]
  onChange: (nextValue: T) => void
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:px-0"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={[
              'h-9 min-w-24 shrink-0 rounded-md px-3 text-start text-label-md transition-shadow',
              option.tone,
              selected
                ? 'font-bold shadow-[inset_0_0_0_1.5px_var(--color-primary)]'
                : 'opacity-80 hover:opacity-100',
            ].join(' ')}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
