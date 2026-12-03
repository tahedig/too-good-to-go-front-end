import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import {
  adminCustomersApi,
  type AdminCustomerDetail,
} from '@/features/admin/api/adminCustomersApi'
import {
  getOrderStatusMeta,
  type AdminOrderSummaryItem,
} from '@/features/admin/api/adminOffersOrdersApi'
import { formatVendorDate } from '@/features/vendor-approval/constants'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { BackToListLink, StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-caption text-text-secondary">{label}</dt>
      <dd className="text-end text-label-md text-primary">{children}</dd>
    </div>
  )
}

export default function AdminCustomerDetailsPage() {
  const { customerId = '' } = useParams()
  const location = useLocation()
  const loginReturnTo = encodeURIComponent(location.pathname + location.search)

  const [reloadCount, setReloadCount] = useState(0)
  const [customer, setCustomer] = useState<AdminCustomerDetail | null>(null)
  const [loadError, setLoadError] = useState<DescribedError | null>(null)
  const [orders, setOrders] = useState<AdminOrderSummaryItem[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'مشخصات مشتری | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    if (!customerId) return
    let active = true
    adminCustomersApi
      .getCustomer(customerId)
      .then((dto) => {
        if (!active) return
        setLoadError(null)
        setCustomer(dto)
      })
      .catch((caught) => {
        if (!active) return
        setLoadError(describeError(caught, 'اطلاعات مشتری بارگذاری نشد.'))
      })
    return () => {
      active = false
    }
  }, [customerId, reloadCount])

  useEffect(() => {
    if (!customerId) return
    let active = true
    const timer = setTimeout(() => {
      adminCustomersApi
        .getCustomerOrders(customerId, { search, status: statusFilter })
        .then((res) => {
          if (active) setOrders(res.items)
        })
        .catch(() => {
          if (active) setOrders([])
        })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [customerId, search, statusFilter, reloadCount])

  if (loadError && !customer) {
    return (
      <div className="mx-auto flex w-full max-w-160 flex-col gap-4">
        <StateCard
          tone="error"
          title={loadError.notFound ? 'مشتری پیدا نشد' : 'اطلاعات مشتری بارگذاری نشد'}
          action={
            loadError.unauthorized || loadError.forbidden ? (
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
                  onClick={() => {
                    setLoadError(null)
                    setReloadCount((c) => c + 1)
                  }}
                >
                  تلاش دوباره
                </Button>
              </div>
            ) : (
              !loadError.notFound && (
                <Button
                  fullWidth
                  size="md"
                  onClick={() => {
                    setLoadError(null)
                    setReloadCount((c) => c + 1)
                  }}
                >
                  تلاش دوباره
                </Button>
              )
            )
          }
        >
          {loadError.message}
        </StateCard>
        <BackToListLink to="/admin/customers" label="بازگشت به مشتریان" />
      </div>
    )
  }

  if (!customer) {
    return (
      <div role="status" aria-label="در حال بارگذاری" className="mx-auto flex w-full max-w-260 flex-col gap-4">
        <div className="h-56 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
        <div className="h-64 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
        <h1 className="text-title-md text-primary">{customer.name}</h1>
        <dl className="flex flex-col gap-3">
          <DetailRow label="شماره تلفن">
            <span dir="ltr">{toPersianDigits(customer.phone)}</span>
          </DetailRow>
          <DetailRow label="تاریخ ثبت‌نام">{customer.registeredAt}</DetailRow>
          <DetailRow label="وضعیت حساب">{customer.isActive ? 'فعال' : 'غیرفعال'}</DetailRow>
          <DetailRow label="کل سفارش‌ها">{formatNumber(customer.orderCount)}</DetailRow>
          <DetailRow label="مجموع خرید">{formatNumber(customer.totalSpent)} تومان</DetailRow>
          {customer.noShowCount > 0 && (
            <DetailRow label="عدم مراجعه">{formatNumber(customer.noShowCount)}</DetailRow>
          )}
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
        <h2 className="text-title-md text-primary">تاریخچهٔ سفارشات</h2>

        <SearchField
          label="جست‌وجوی سفارش"
          placeholder="جست‌وجوی سفارش"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onClear={() => setSearch('')}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="وضعیت"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            options={[
              { value: 'all', label: 'همه' },
              { value: 'pending_payment', label: 'در انتظار پرداخت' },
              { value: 'paid', label: 'پرداخت‌شده' },
              { value: 'ready', label: 'آماده تحویل' },
              { value: 'completed', label: 'تحویل‌شده' },
              { value: 'cancelled', label: 'لغوشده' },
            ]}
          />
        </div>

        {orders.length === 0 ? (
          <p className="text-body-md text-text-secondary">سفارشی ثبت نشده است.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {orders.map((order) => {
              const badge = getOrderStatusMeta(order.status)
              return (
                <article
                  key={order.id}
                  className="flex flex-col gap-3 rounded-lg border border-border-default p-4"
                >
                  <span
                    className={`inline-flex h-7 w-full items-center justify-center rounded-sm px-2 text-caption ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                  <dl className="flex flex-col gap-2">
                    <DetailRow label="فروشگاه">{order.storeName}</DetailRow>
                    <DetailRow label="بسته‌ها">{formatNumber(order.quantity)} بسته</DetailRow>
                    <DetailRow label="مبلغ">{formatNumber(order.totalAmount)} تومان</DetailRow>
                    <DetailRow label="تاریخ">{formatVendorDate(order.createdAt)}</DetailRow>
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
        )}
      </section>

      <BackToListLink to="/admin/customers" label="بازگشت به مشتریان" />
    </div>
  )
}
