import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import {
  adminOffersOrdersApi,
  getOrderStatusMeta,
  type AdminOrderListResult,
} from '@/features/admin/api/adminOffersOrdersApi'
import { formatVendorDate } from '@/features/vendor-approval/constants'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

const PAGE_SIZE = 20

export default function AdminOrdersPage() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const statusFilter = searchParams.get('status') ?? 'all'
  const search = searchParams.get('q') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [searchInput, setSearchInput] = useState(search)
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<{
    key: string
    data: AdminOrderListResult | null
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
    document.title = 'سفارشات | ته‌دیگ'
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
    adminOffersOrdersApi
      .listOrders({ search, status: statusFilter, page, limit: PAGE_SIZE })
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
      <h1 className="sr-only">سفارشات</h1>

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
          label="وضعیت"
          value={statusFilter}
          onChange={(event) =>
            updateParams({
              status: event.target.value === 'all' ? null : event.target.value,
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
        <StatCard label="ارزش رزروها" value={formatNumber(data?.summary.totalValue ?? 0)} />
        <StatCard label="تحویل‌شده امروز" value={formatNumber(data?.summary.deliveredToday ?? 0)} />
      </dl>

      {error ? (
        <StateCard
          tone="error"
          title="سفارشات بارگذاری نشد"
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
                  updateParams({ status: null, q: null, page: null })
                }}
              >
                پاک کردن فیلترها
              </Button>
            )
          }
        >
          {hasFilters
            ? 'برای مشاهدهٔ همهٔ سفارشات، فیلترها را پاک کنید.'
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

                  <span
                    className={`inline-flex h-7 w-full items-center justify-center rounded-sm px-2 text-caption ${badge.className}`}
                  >
                    {badge.label}
                  </span>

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
                    className={linkButtonClass('outline', 'w-full')}
                  >
                    جزئیات
                  </Link>
                </article>
              )
            })}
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
