import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import { StatCard } from '@/components/ui/StatCard'
import {
  AdminErrorCard,
  AdminFilterPills,
  AdminPagination,
  AdminStatusPill,
} from '@/features/admin/components/AdminUi'
import { useDocumentTitle } from '@/features/admin/utils/useDocumentTitle'
import { getCustomerStatusMeta } from '@/features/admin/utils/adminLabels'
import {
  adminCustomersApi,
  type AdminCustomerListResult,
} from '@/features/admin/api/adminCustomersApi'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

type StatusFilter = 'all' | 'active' | 'suspended'

const FILTERS: { value: StatusFilter; label: string; tone: string }[] = [
  { value: 'all', label: 'همه', tone: 'bg-surface-sage' },
  { value: 'active', label: 'فعال', tone: 'bg-surface-sage text-success' },
  { value: 'suspended', label: 'تعلیق‌شده / غیرفعال', tone: 'bg-error-subtle text-error' },
]

const PAGE_SIZE = 20

export default function AdminCustomersPage() {
  useDocumentTitle('مشتریان')
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStatus = searchParams.get('status')
  const statusFilter: StatusFilter =
    rawStatus === 'active'
      ? 'active'
      : rawStatus === 'suspended' || rawStatus === 'inactive'
        ? 'suspended'
        : 'all'
  const search = searchParams.get('q') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [searchInput, setSearchInput] = useState(search)
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<{
    key: string
    data: AdminCustomerListResult | null
    error: DescribedError | null
  } | null>(null)

  const [prevSearch, setPrevSearch] = useState(search)
  if (prevSearch !== search) {
    setPrevSearch(search)
    setSearchInput(search)
  }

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

      <AdminFilterPills
        ariaLabel="فیلتر وضعیت مشتریان"
        value={statusFilter}
        options={FILTERS}
        onChange={(nextValue) =>
          updateParams({ status: nextValue === 'all' ? null : nextValue, page: null })
        }
      />

      {data && (
        <dl className="grid grid-cols-3 gap-3 lg:gap-4">
          <StatCard label="کل مشتریان" value={formatNumber(data.summary.total)} />
          <StatCard label="فعال" value={formatNumber(data.summary.active)} />
          <StatCard label="تعلیق‌شده" value={formatNumber(data.summary.suspended)} />
        </dl>
      )}

      {error ? (
        <AdminErrorCard
          title="مشتریان بارگذاری نشد"
          error={error}
          onRetry={() => setReloadCount((c) => c + 1)}
        />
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
            {items.map((customer) => {
              const statusMeta = getCustomerStatusMeta(customer.status, customer.isActive)
              return (
                <article
                  key={customer.id}
                  className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-title-md text-primary">{customer.name}</h2>
                    <AdminStatusPill
                      label={statusMeta.label}
                      className={statusMeta.className}
                      fullWidth={false}
                    />
                  </div>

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
                    state={{ backTo: location.pathname + location.search }}
                    className={linkButtonClass('outline', 'w-full')}
                  >
                    مشخصات
                  </Link>
                </article>
              )
            })}
          </div>

          <AdminPagination
            page={page}
            totalPages={totalPages}
            disabled={loading}
            onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
          />
        </div>
      )}
    </div>
  )
}
