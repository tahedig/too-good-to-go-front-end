import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  AdminErrorCard,
  AdminStatusPill,
  DetailRow,
} from '@/features/admin/components/AdminUi'
import { useDocumentTitle } from '@/features/admin/utils/useDocumentTitle'
import {
  getDeliveryStatusMeta,
  getPaymentStatusMeta,
} from '@/features/admin/utils/adminLabels'
import {
  adminOffersOrdersApi,
  getOrderStatusMeta,
  type AdminOrderDetail,
} from '@/features/admin/api/adminOffersOrdersApi'
import { formatVendorDate } from '@/features/vendor-approval/constants'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { BackToListLink } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { formatNumber } from '@/lib/format'

export default function AdminOrderDetailsPage() {
  useDocumentTitle('جزئیات سفارش')
  const { reservationId = '' } = useParams()
  const location = useLocation()
  const backTo = (location.state as { backTo?: string } | null)?.backTo ?? '/admin/orders'

  const [reloadCount, setReloadCount] = useState(0)
  const [order, setOrder] = useState<AdminOrderDetail | null>(null)
  const [loadError, setLoadError] = useState<DescribedError | null>(null)

  useEffect(() => {
    if (!reservationId) return
    let active = true
    adminOffersOrdersApi
      .getOrder(reservationId)
      .then((dto) => {
        if (!active) return
        setLoadError(null)
        setOrder(dto)
      })
      .catch((caught) => {
        if (!active) return
        setLoadError(describeError(caught, 'جزئیات سفارش بارگذاری نشد.'))
      })
    return () => {
      active = false
    }
  }, [reservationId, reloadCount])

  if (loadError && !order) {
    return (
      <div className="mx-auto flex w-full max-w-160 flex-col gap-4">
        <AdminErrorCard
          title={loadError.notFound ? 'سفارش پیدا نشد' : 'جزئیات سفارش بارگذاری نشد'}
          error={loadError}
          hideRetryOnNotFound
          onRetry={() => {
            setLoadError(null)
            setReloadCount((c) => c + 1)
          }}
        />
        <BackToListLink to={backTo} label="بازگشت" />
      </div>
    )
  }

  if (!order) {
    return (
      <div role="status" aria-label="در حال بارگذاری" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
        <div className="h-80 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
      </div>
    )
  }

  const badge = getOrderStatusMeta(order.status)
  const paymentMeta = getPaymentStatusMeta(order.paymentStatus)
  const deliveryMeta = getDeliveryStatusMeta(order.deliveryStatus)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
          <h1 className="text-title-md text-primary">{order.customerName}</h1>

          <AdminStatusPill label={badge.label} className={badge.className} />

          <h2 className="text-label-lg text-primary">{order.offerTitle}</h2>

          <dl className="flex flex-col gap-3">
            <DetailRow label="فروشگاه">{order.storeName}</DetailRow>
            <DetailRow label="فروشنده">{order.vendorOwnerName || order.vendorName}</DetailRow>
            <DetailRow label="بسته‌ها">{formatNumber(order.quantity)} بسته</DetailRow>
            <DetailRow label="مبلغ">{formatNumber(order.finalTotal)} تومان</DetailRow>
            <DetailRow label="تاریخ">{formatVendorDate(order.createdAt)}</DetailRow>
          </dl>

          <Link
            to={
              order.offerId
                ? `/admin/products/${encodeURIComponent(order.offerId)}`
                : '/admin/products'
            }
            state={{ backTo: location.pathname }}
            className={linkButtonClass('outline', 'w-full')}
          >
            مشخصات محصول
          </Link>
        </section>

        <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface-sage/45 p-4 lg:p-5">
          <h2 className="text-title-md text-primary">خلاصهٔ رزرو</h2>

          <div className="flex items-baseline justify-between gap-4">
            <span className="text-caption text-text-secondary line-through">
              {order.originalTotal > order.finalTotal
                ? `${formatNumber(order.originalTotal)} تومان`
                : ''}
            </span>
            <span className="text-title-lg text-primary">
              {formatNumber(order.finalTotal)} تومان
            </span>
          </div>

          <dl className="flex flex-col gap-3">
            <DetailRow label="قیمت هر بسته">{formatNumber(order.unitPrice)} تومان</DetailRow>
            <DetailRow label="تعداد">{formatNumber(order.quantity)} بسته</DetailRow>
            <DetailRow label="وضعیت پرداخت">
              <AdminStatusPill
                label={paymentMeta.label}
                className={paymentMeta.className}
                fullWidth={false}
              />
            </DetailRow>
            <DetailRow label="وضعیت تحویل">
              <AdminStatusPill
                label={deliveryMeta.label}
                className={deliveryMeta.className}
                fullWidth={false}
              />
            </DetailRow>
            <DetailRow label="مهلت لغو">{order.cancelDeadline}</DetailRow>
          </dl>

          <Link
            to={
              order.customerId
                ? `/admin/customers/${encodeURIComponent(order.customerId)}`
                : '/admin/customers'
            }
            state={{ backTo: location.pathname }}
            className={linkButtonClass('outline', 'w-full bg-surface')}
          >
            مشخصات مشتری
          </Link>
        </section>
      </div>

      <BackToListLink to={backTo} label="بازگشت" />
    </div>
  )
}
