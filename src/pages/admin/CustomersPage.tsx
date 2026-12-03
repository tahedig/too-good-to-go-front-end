import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import {
  adminCustomersApi,
  type AdminCustomerListResult,
} from '@/features/admin/api/adminCustomersApi'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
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

const PAGE_SIZE = 20

export default function AdminCustomersPage() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStatus = searchParams.get('status')
  const statusFilter: StatusFilter =
    rawStatus === 'active' || rawStatus === 'inactive' ? rawStatus : 'all'
  const search = searchParams.get('q') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [searchInput, setSearchInput] = useState(search)
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<{
    key: string
    data: AdminCustomerListResult | null
    error: DescribedError | null
  } | null>(null)

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'مشتریان | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    if (searchInput.trim() === search) return
    const timer = setTimeout(() => updateParams({ q: searchInput.trim() || null, page: null }), 350)
    return () => clearTimeout(timer)
  }, [searchInput, search, updateParams])

  const requestKey = `${statusFilter}|${search}|${page}|${reloadCount}`
  useEffect(() => {
    let active = true
    adminCustomersApi
      .listCustomers({ search, status: statusFilter, page, limit: PAGE_SIZE })
      .then((data) => {
        if (active) setResult({ key: requestKey, data, error: null })
      })
      .catch((caught) => {
        if (active) {
          setResult((prev) => ({
            key: requestKey,
            data: prev?.data ?? null,
            error: describeError(caught, 'اتصال اینترنت را بررسی و دوباره تلاش کنید.'),
          }))
        }
      })
    return () => {
      active = false
    }
  }, [statusFilter, search, page, requestKey])

  const loading = result?.key !== requestKey
  const data = result?.data ?? null
  const error = loading ? null : (result?.error ?? null)
  const items = data?.items ?? []
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const hasFilters = statusFilter !== 'all' || Boolean(search)
  const loginReturnTo = encodeURIComponent(location.pathname + location.search)

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">مشتریان</h1>

      <SearchField
        label="جست‌وجوی مشتری"
        placeholder="جست‌وجوی مشتری"
        value={searchInput}
        onChange={(event) => setSearchInput(event.target.value)}
        onClear={() => setSearchInput('')}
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
              onClick={() =>
                updateParams({ status: option.value === 'all' ? null : option.value, page: null })
              }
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

      {error ? (
        <StateCard
          tone="error"
          title="مشتریان بارگذاری نشد"
          action={
            error.unauthorized || error.forbidden ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  to={`/admin/login?returnTo=${loginReturnTo}`}
                  className={linkButtonClass('primary', 'w-full')}
                >
                  ورود به پنل مدیریت
                </Link>
                <Button
                  variant="secondary"
                  fullWidth
                  size="md"
                  onClick={() => setReloadCount((c) => c + 1)}
                >
                  تلاش دوباره
                </Button>
              </div>
            ) : (
              <Button fullWidth size="md" onClick={() => setReloadCount((c) => c + 1)}>
                تلاش دوباره
              </Button>
            )
          }
        >
          {error.message}
        </StateCard>
      ) : loading && items.length === 0 ? (
        <div role="status" aria-label="در حال بارگذاری" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-56 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <StateCard
          tone="empty"
          title="مشتری پیدا نشد"
          action={
            hasFilters && (
              <Button
                fullWidth
                size="md"
                onClick={() => {
                  setSearchInput('')
                  updateParams({ status: null, q: null, page: null })
                }}
              >
                پاک کردن فیلترها
              </Button>
            )
          }
        >
          {hasFilters
            ? 'برای مشاهدهٔ همهٔ مشتریان، فیلترها را پاک کنید.'
            : 'هنوز مشتری ثبت نشده است.'}
        </StateCard>
      ) : (
        <div aria-busy={loading} className="flex flex-col gap-4">
          <div className={`grid grid-cols-1 gap-4 transition-opacity lg:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
            {items.map((customer) => (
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
                      {formatNumber(customer.activeReservationsCount)}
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
                  className={linkButtonClass('outline', 'w-full')}
                >
                  مشخصات
                </Link>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="صفحه‌بندی"
              className="flex items-center justify-between gap-3 rounded-lg border border-border-default bg-surface p-4"
            >
              <Button
                variant="tertiary"
                size="sm"
                icon={<ChevronRight className="size-6" />}
                disabled={page <= 1 || loading}
                onClick={() => updateParams({ page: String(page - 1) })}
              >
                قبلی
              </Button>
              <span className="text-caption text-text-secondary">
                صفحهٔ {toPersianDigits(page)} از {toPersianDigits(totalPages)}
              </span>
              <Button
                variant="tertiary"
                size="sm"
                disabled={page >= totalPages || loading}
                onClick={() => updateParams({ page: String(page + 1) })}
              >
                بعدی
                <ChevronLeft className="size-6" />
              </Button>
            </nav>
          )}
        </div>
      )}
    </div>
  )
}
