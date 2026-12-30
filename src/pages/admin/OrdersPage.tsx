import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import {
  AdminErrorCard,
  AdminPagination,
  AdminStatusPill,
} from '@/features/admin/components/AdminUi'
import { useDocumentTitle } from '@/features/admin/utils/useDocumentTitle'
import {
  adminOffersOrdersApi,
  getOrderStatusMeta,
  type AdminOrderListResult,
} from '@/features/admin/api/adminOffersOrdersApi'
import { formatVendorDate } from '@/features/vendor-approval/constants'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { formatNumber } from '@/lib/format'

const PAGE_SIZE = 20

export default function AdminOrdersPage() {
  useDocumentTitle('سفارش‌ها')
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const statusFilter = searchParams.get('status') ?? 'all'
  const storeIdFilter = searchParams.get('store_id') ?? ''
  const search = searchParams.get('q') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [searchInput, setSearchInput] = useState(search)
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<{
    key: string
    data: AdminOrderListResult | null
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

  const requestKey = `${statusFilter}|${storeIdFilter}|${search}|${page}|${reloadCount}`
  useEffect(() => {
    let active = true
    adminOffersOrdersApi
      .listOrders({
        search,
        status: statusFilter,
        store_id: storeIdFilter || undefined,
        page,
        limit: PAGE_SIZE,
      })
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
  }, [statusFilter, storeIdFilter, search, page, requestKey])

  const loading = result?.key !== requestKey
  const data = result?.data ?? null
  const error = loading ? null : (result?.error ?? null)
  const items = data?.items ?? []
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const hasFilters = statusFilter !== 'all' || Boolean(storeIdFilter) || Boolean(search)

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">سفارش‌ها</h1>

      <SearchField
        label="جست‌وجوی سفارش"
        placeholder="جست‌وجوی سفارش"
        value={searchInput}
        onChange={(event) => setSearchInput(event.target.value)}
        onClear={() => setSearchInput('')}
        className="bg-surface"
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select
          variant="filter"
          label="وضعیت"
          value={statusFilter}
          onValueChange={(value) =>
            updateParams({
              status: value === 'all' ? null : value,
              page: null,
            })
          }
          options={[
            { value: 'all', label: 'همه وضعیت‌ها' },
            { value: 'pending_payment', label: 'در انتظار پرداخت' },
            { value: 'paid', label: 'پرداخت‌شده' },
            { value: 'ready', label: 'آماده تحویل' },
            { value: 'completed', label: 'تحویل‌شده' },
            { value: 'cancelled', label: 'لغوشده' },
            { value: 'expired', label: 'منقضی‌شده' },
            { value: 'no_show', label: 'عدم مراجعه' },
          ]}
        />
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="رزروهای فعال" value={formatNumber(data?.summary.activeReservations ?? 0)} />
        <StatCard label="بسته‌های رزروشده" value={formatNumber(data?.summary.reservedPacks ?? 0)} />
        <StatCard
          label="ارزش رزروها"
          value={`${formatNumber(data?.summary.totalValue ?? 0)} تومان`}
        />
        <StatCard label="تحویل‌شده امروز" value={formatNumber(data?.summary.deliveredToday ?? 0)} />
      </dl>

      {error ? (
        <AdminErrorCard
          title="سفارش‌ها بارگذاری نشد"
          error={error}
          onRetry={() => setReloadCount((c) => c + 1)}
        />
      ) : loading && items.length === 0 ? (
        <div role="status" aria-label="در حال بارگذاری" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-64 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <StateCard
          tone="empty"
          title="سفارشی پیدا نشد"
          action={
            hasFilters && (
              <Button
                fullWidth
                size="md"
                onClick={() => {
                  setSearchInput('')
                  updateParams({ status: null, store_id: null, q: null, page: null })
                }}
              >
                پاک کردن فیلترها
              </Button>
            )
          }
        >
          {hasFilters
            ? 'برای مشاهدهٔ همهٔ سفارش‌ها، فیلترها را پاک کنید.'
            : 'هنوز سفارشی ثبت نشده است.'}
        </StateCard>
      ) : (
        <div aria-busy={loading} className="flex flex-col gap-4">
          <div className={`grid grid-cols-1 gap-4 transition-opacity lg:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
            {items.map((order) => {
              const badge = getOrderStatusMeta(order.status)
              return (
                <article
                  key={order.id}
                  className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 sm:p-5"
                >
                  <h2 className="text-title-md text-primary">{order.customerName}</h2>

                  <AdminStatusPill label={badge.label} className={badge.className} />

                  <dl className="flex flex-col gap-3">
                    <div className="flex justify-between gap-4">
                      <dt className="text-caption text-text-secondary">فروشگاه</dt>
                      <dd className="text-label-md text-primary">{order.storeName}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-caption text-text-secondary">بسته‌ها</dt>
                      <dd className="text-label-md text-primary">
                        {formatNumber(order.quantity)} بسته
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-caption text-text-secondary">مبلغ</dt>
                      <dd className="text-title-md text-primary">
                        {formatNumber(order.totalAmount)} تومان
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-caption text-text-secondary">تاریخ</dt>
                      <dd className="text-label-md text-primary">
                        {formatVendorDate(order.createdAt)}
                      </dd>
                    </div>
                  </dl>

                  <Link
                    to={`/admin/orders/${encodeURIComponent(order.id)}`}
                    state={{ backTo: location.pathname + location.search }}
                    className={linkButtonClass('outline', 'w-full')}
                  >
                    جزئیات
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
