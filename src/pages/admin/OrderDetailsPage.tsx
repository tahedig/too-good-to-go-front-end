import { useEffect, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { PREVIEW_ORDERS, type PreviewOrder } from '@/features/admin/data/adminPreviewData'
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

export default function AdminOrderDetailsPage() {
  const { reservationId = '' } = useParams()
  const location = useLocation()
  const stateOrder = (location.state as { order?: PreviewOrder } | null)?.order
  const order = stateOrder ?? PREVIEW_ORDERS.find((item) => item.id === reservationId) ?? null

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'جزئیات سفارش | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  if (!order) {
    return (
      <div className="mx-auto flex w-full max-w-160 flex-col gap-4">
        <StateCard tone="error" title="سفارش پیدا نشد">
          سفارش مورد نظر در دسترس نیست.
        </StateCard>
        <BackToListLink to="/admin/orders" label="بازگشت به سفارشات" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
          <h1 className="text-title-md text-primary">{order.customerName}</h1>

          <span className="inline-flex h-7 w-full items-center justify-center rounded-sm bg-surface-sage px-2 text-caption text-success">
            {order.statusLabel}
          </span>

          <h2 className="text-label-lg text-primary">{order.offerTitle}</h2>

          <dl className="flex flex-col gap-3">
            <DetailRow label="فروشگاه">{order.storeName}</DetailRow>
            <DetailRow label="فروشنده">{order.ownerName}</DetailRow>
            <DetailRow label="بسته‌ها">{formatNumber(order.quantity)} بسته</DetailRow>
            <DetailRow label="مبلغ">{formatNumber(order.totalAmount)} تومان</DetailRow>
            <DetailRow label="تاریخ">{order.dateLabel}</DetailRow>
            <DetailRow label="تحویل">{toPersianDigits(order.pickupWindow)}</DetailRow>
            <p className="text-caption text-text-secondary">{order.address}</p>
          </dl>

          <Link
            to={`/admin/products/${encodeURIComponent(order.offerId)}`}
            className={linkButtonClass('outline', 'w-full')}
          >
            مشخصات محصول
          </Link>
        </section>

        <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface-sage/45 p-4 lg:p-5">
          <h2 className="text-title-md text-primary">خلاصهٔ رزرو</h2>

          <div className="flex items-baseline justify-between gap-4">
            <span className="text-caption text-text-secondary line-through">
              {formatNumber(order.originalTotal)} تومان
            </span>
            <span className="text-title-lg text-primary">
              {formatNumber(order.totalAmount)} تومان
            </span>
          </div>

          <dl className="flex flex-col gap-3">
            <DetailRow label="قیمت هر بسته">{formatNumber(order.unitPrice)} تومان</DetailRow>
            <DetailRow label="تعداد">{formatNumber(order.quantity)} بسته</DetailRow>
            <DetailRow label="پرداخت دریافت‌شده">{order.paymentStatus}</DetailRow>
            <DetailRow label="تحویل">{order.deliveryStatus}</DetailRow>
            <DetailRow label="مهلت لغو">{toPersianDigits(order.cancelDeadline)}</DetailRow>
          </dl>

          <Link
            to={`/admin/customers/${encodeURIComponent(order.customerId)}`}
            className={linkButtonClass('outline', 'w-full bg-surface')}
          >
            مشخصات مشتری
          </Link>
        </section>
      </div>

      <BackToListLink to="/admin/orders" label="بازگشت به سفارشات" />
    </div>
  )
}
