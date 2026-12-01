import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import {
  PREVIEW_CUSTOMERS,
  PREVIEW_ORDERS,
  type PreviewCustomer,
} from '@/features/admin/data/adminPreviewData'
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
  const stateCustomer = (location.state as { customer?: PreviewCustomer } | null)?.customer
  const customer =
    stateCustomer ?? PREVIEW_CUSTOMERS.find((item) => item.id === customerId) ?? null

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'مشخصات مشتری | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  if (!customer) {
    return (
      <div className="mx-auto flex w-full max-w-160 flex-col gap-4">
        <StateCard tone="error" title="مشتری پیدا نشد">
          اطلاعات مشتری مورد نظر در دسترس نیست.
        </StateCard>
        <BackToListLink to="/admin/customers" label="بازگشت به مشتریان" />
      </div>
    )
  }

  const orders = PREVIEW_ORDERS.filter((order) => order.customerId === customer.id).filter(
    (order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        return (
          order.offerTitle.toLowerCase().includes(q) ||
          order.storeName.toLowerCase().includes(q)
        )
      }
      return true
    },
  )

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
          <DetailRow label="رزرو جاری">{formatNumber(customer.activeReservations)}</DetailRow>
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
              { value: 'active', label: 'فعال' },
              { value: 'completed', label: 'تحویل‌شده' },
              { value: 'cancelled', label: 'لغوشده' },
            ]}
          />
        </div>

        {orders.length === 0 ? (
          <p className="text-body-md text-text-secondary">سفارشی ثبت نشده است.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {orders.map((order) => (
              <article
                key={order.id}
                className="flex flex-col gap-3 rounded-lg border border-border-default p-4"
              >
                <span className="inline-flex h-7 w-full items-center justify-center rounded-sm bg-surface-sage px-2 text-caption text-success">
                  {order.statusLabel}
                </span>
                <h3 className="text-label-lg text-primary">{order.offerTitle}</h3>
                <dl className="flex flex-col gap-2">
                  <DetailRow label="فروشگاه">{order.storeName}</DetailRow>
                  <DetailRow label="بسته‌ها">{formatNumber(order.quantity)} بسته</DetailRow>
                  <DetailRow label="مبلغ">{formatNumber(order.totalAmount)} تومان</DetailRow>
                  <DetailRow label="تاریخ">{order.dateLabel}</DetailRow>
                </dl>
                <Link
                  to={`/admin/orders/${encodeURIComponent(order.id)}`}
                  state={{ order }}
                  className={linkButtonClass('outline', 'w-full')}
                >
                  جزئیات
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      <BackToListLink to="/admin/customers" label="بازگشت به مشتریان" />
    </div>
  )
}
