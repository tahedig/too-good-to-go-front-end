import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { PREVIEW_ORDERS, type PreviewOrder } from '@/features/admin/data/adminPreviewData'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

const STATUS_STYLE: Record<PreviewOrder['status'], string> = {
  active: 'bg-surface-sage text-success',
  completed: 'bg-surface-sage text-primary',
  cancelled: 'bg-error-subtle text-error',
}

export default function AdminOrdersPage() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [storeFilter, setStoreFilter] = useState('all')
  const [vendorFilter, setVendorFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('all')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'سفارشات | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const stores = Array.from(new Set(PREVIEW_ORDERS.map((o) => o.storeName)))
  const vendors = Array.from(new Set(PREVIEW_ORDERS.map((o) => o.ownerName)))
  const dates = Array.from(new Set(PREVIEW_ORDERS.map((o) => o.dateLabel)))

  const filtered = PREVIEW_ORDERS.filter((order) => {
    if (statusFilter !== 'all' && order.status !== statusFilter) return false
    if (storeFilter !== 'all' && order.storeName !== storeFilter) return false
    if (vendorFilter !== 'all' && order.ownerName !== vendorFilter) return false
    if (dateFilter !== 'all' && order.dateLabel !== dateFilter) return false
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      return (
        order.customerName.toLowerCase().includes(q) ||
        order.offerTitle.toLowerCase().includes(q) ||
        order.storeName.toLowerCase().includes(q)
      )
    }
    return true
  })

  const activeCount = PREVIEW_ORDERS.filter((o) => o.status === 'active').length
  const reservedPacks = PREVIEW_ORDERS.reduce((sum, o) => sum + o.quantity, 0)
  const totalValue = PREVIEW_ORDERS.reduce((sum, o) => sum + o.totalAmount, 0)
  const deliveredToday = PREVIEW_ORDERS.filter((o) => o.status === 'completed').length

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">سفارشات</h1>

      <SearchField
        label="جست‌وجوی سفارش"
        placeholder="جست‌وجوی سفارش"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onClear={() => setSearch('')}
        className="bg-surface"
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
        <Select
          label="فروشگاه"
          value={storeFilter}
          onChange={(event) => setStoreFilter(event.target.value)}
          options={[
            { value: 'all', label: 'همه' },
            ...stores.map((s) => ({ value: s, label: s })),
          ]}
        />
        <Select
          label="فروشنده"
          value={vendorFilter}
          onChange={(event) => setVendorFilter(event.target.value)}
          options={[
            { value: 'all', label: 'همه' },
            ...vendors.map((v) => ({ value: v, label: v })),
          ]}
        />
        <Select
          label="تاریخ"
          value={dateFilter}
          onChange={(event) => setDateFilter(event.target.value)}
          options={[
            { value: 'all', label: 'همه' },
            ...dates.map((d) => ({ value: d, label: d })),
          ]}
        />
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="رزروهای فعال" value={formatNumber(activeCount)} />
        <StatCard label="بسته‌های رزروشده" value={formatNumber(reservedPacks)} />
        <StatCard label="ارزش رزروها" value={formatNumber(totalValue)} />
        <StatCard label="تحویل‌شده امروز" value={formatNumber(deliveredToday)} />
      </dl>

      {filtered.length === 0 ? (
        <StateCard
          tone="empty"
          title="سفارشی پیدا نشد"
          action={
            <Button
              fullWidth
              size="md"
              onClick={() => {
                setSearch('')
                setStatusFilter('all')
                setStoreFilter('all')
                setVendorFilter('all')
                setDateFilter('all')
              }}
            >
              پاک کردن فیلترها
            </Button>
          }
        >
          برای مشاهدهٔ همهٔ سفارشات، فیلترها را پاک کنید.
        </StateCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((order) => (
            <article
              key={order.id}
              className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 sm:p-5"
            >
              <h2 className="text-title-md text-primary">{order.customerName}</h2>

              <span
                className={`inline-flex h-7 w-full items-center justify-center rounded-sm px-2 text-caption ${STATUS_STYLE[order.status]}`}
              >
                {order.statusLabel}
              </span>

              <h3 className="text-label-lg text-primary">{order.offerTitle}</h3>

              <dl className="flex flex-col gap-3">
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">فروشگاه</dt>
                  <dd className="text-label-md text-primary">{order.storeName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">فروشنده</dt>
                  <dd className="text-label-md text-primary">{order.ownerName}</dd>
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
                  <dd className="text-label-md text-primary">{order.dateLabel}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">تحویل</dt>
                  <dd className="text-label-md text-primary">
                    {toPersianDigits(order.pickupWindow)}
                  </dd>
                </div>
                <p className="text-caption text-text-secondary">{order.address}</p>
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
    </div>
  )
}
