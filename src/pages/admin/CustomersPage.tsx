import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import { PREVIEW_CUSTOMERS } from '@/features/admin/data/adminPreviewData'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

type StatusFilter = 'all' | 'active' | 'inactive'

const FILTERS: { value: StatusFilter; label: string; tone: string }[] = [
  { value: 'all', label: 'همه', tone: 'bg-surface-sage' },
  { value: 'active', label: 'فعال', tone: 'bg-surface-sage text-success' },
  { value: 'inactive', label: 'غیرفعال', tone: 'bg-error-subtle text-error' },
]

export default function AdminCustomersPage() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'مشتریان | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const filtered = PREVIEW_CUSTOMERS.filter((customer) => {
    if (statusFilter === 'active' && !customer.isActive) return false
    if (statusFilter === 'inactive' && customer.isActive) return false
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      return customer.name.toLowerCase().includes(q) || customer.phone.includes(q)
    }
    return true
  })

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">مشتریان</h1>

      <SearchField
        label="جست‌وجوی مشتری"
        placeholder="جست‌وجوی مشتری"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onClear={() => setSearch('')}
        className="bg-surface"
      />

      <div role="group" aria-label="فیلتر وضعیت مشتریان" className="grid grid-cols-3 gap-3">
        {FILTERS.map((option) => {
          const selected = option.value === statusFilter
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => setStatusFilter(option.value)}
              className={[
                'h-9 rounded-md px-3 text-start text-label-md transition-shadow',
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

      {filtered.length === 0 ? (
        <StateCard
          tone="empty"
          title="مشتری پیدا نشد"
          action={
            <Button
              fullWidth
              size="md"
              onClick={() => {
                setSearch('')
                setStatusFilter('all')
              }}
            >
              پاک کردن فیلترها
            </Button>
          }
        >
          برای مشاهدهٔ همهٔ مشتریان، فیلترها را پاک کنید.
        </StateCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((customer) => (
            <article
              key={customer.id}
              className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 sm:p-5"
            >
              <h2 className="text-title-md text-primary">{customer.name}</h2>

              <dl className="flex flex-col gap-3">
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">شماره تلفن</dt>
                  <dd dir="ltr" className="text-label-md text-primary">
                    {toPersianDigits(customer.phone)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">ثبت‌نام</dt>
                  <dd className="text-label-md text-primary">{customer.registeredAt}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">وضعیت حساب</dt>
                  <dd className="text-label-md text-primary">
                    {customer.isActive ? 'فعال' : 'غیرفعال'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">رزرو جاری</dt>
                  <dd className="text-label-md text-primary">
                    {formatNumber(customer.activeReservations)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">ارزش رزرو</dt>
                  <dd className="text-label-md text-primary">
                    {formatNumber(customer.reservationValue)} تومان
                  </dd>
                </div>
              </dl>

              <Link
                to={`/admin/customers/${encodeURIComponent(customer.id)}`}
                state={{ customer }}
                className={linkButtonClass('outline', 'w-full')}
              >
                مشخصات
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
