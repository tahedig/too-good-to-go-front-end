import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import {
  AdminErrorCard,
  AdminStatusPill,
  DetailRow,
} from '@/features/admin/components/AdminUi'
import { useDocumentTitle } from '@/features/admin/utils/useDocumentTitle'
import { getOfferStatusMeta } from '@/features/admin/utils/adminLabels'
import { sanitizeImageUrl } from '@/lib/sanitize'
import {
  adminOffersOrdersApi,
  type AdminOfferItem,
} from '@/features/admin/api/adminOffersOrdersApi'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { BackToListLink } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

export default function AdminProductDetailsPage() {
  useDocumentTitle('جزئیات محصول')
  const { offerId = '' } = useParams()
  const location = useLocation()
  const locState = location.state as { product?: AdminOfferItem; backTo?: string } | null
  const backTo = locState?.backTo ?? '/admin/products'
  const stateProduct = locState?.product ?? null

  const [reloadCount, setReloadCount] = useState(0)
  const [product, setProduct] = useState<AdminOfferItem | null>(stateProduct)
  const [loadError, setLoadError] = useState<DescribedError | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [toggleError, setToggleError] = useState('')
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  useEffect(() => {
    if (!offerId) return
    let active = true
    adminOffersOrdersApi
      .getOffer(offerId)
      .then((dto) => {
        if (!active) return
        setLoadError(null)
        setProduct(dto)
      })
      .catch((caught) => {
        if (!active) return
        setLoadError(describeError(caught, 'جزئیات محصول بارگذاری نشد.'))
      })
    return () => {
      active = false
    }
  }, [offerId, reloadCount])

  async function handleToggleStatus() {
    if (!product) return
    const nextActive = !product.isActive
    setToggling(true)
    setToggleError('')
    try {
      const updated = await adminOffersOrdersApi.updateOfferStatus(product.id, nextActive)
      setProduct(updated)
      setConfirmOpen(false)
      setBanner({
        tone: 'success',
        message: nextActive ? 'محصول فعال شد.' : 'محصول غیرفعال شد.',
      })
    } catch (caught) {
      setToggleError(
        describeError(caught, 'تغییر وضعیت محصول انجام نشد. دوباره تلاش کنید.').message,
      )
    } finally {
      setToggling(false)
    }
  }

  if (loadError && !product) {
    return (
      <div className="mx-auto flex w-full max-w-160 flex-col gap-4">
        <AdminErrorCard
          title={loadError.notFound ? 'محصول پیدا نشد' : 'جزئیات محصول بارگذاری نشد'}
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

  if (!product) {
    return (
      <div role="status" aria-label="در حال بارگذاری" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-96 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
        <div className="h-64 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
      </div>
    )
  }

  const statusMeta = getOfferStatusMeta(product.status, product.isActive)

  return (
    <div className="flex flex-col gap-4">
      {banner && <InlineAlert tone={banner.tone}>{banner.message}</InlineAlert>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
          <h1 className="text-title-lg text-primary">{product.title}</h1>
          <div className="overflow-hidden rounded-lg border border-border-default bg-surface-secondary">
            {sanitizeImageUrl(product.imageUrl) ? (
              <img
                src={sanitizeImageUrl(product.imageUrl)}
                alt={product.title}
                className="aspect-[16/9] w-full object-cover"
              />
            ) : (
              <div className="grid aspect-[16/9] w-full place-items-center text-text-secondary">
                <ShoppingBag className="size-10" strokeWidth={1.5} />
              </div>
            )}
          </div>
          <AdminStatusPill label={statusMeta.label} className={statusMeta.className} />

          <dl className="flex flex-col gap-3">
            <DetailRow label="فروشگاه">{product.storeName}</DetailRow>
            <DetailRow label="فروشنده">{product.ownerName}</DetailRow>
            <DetailRow label="دسته‌بندی">{product.category}</DetailRow>
            <div className="flex justify-between gap-4">
              <dt className="text-caption text-text-secondary line-through">
                {product.originalPrice ? `${formatNumber(product.originalPrice)} تومان` : ''}
              </dt>
              <dd className="text-title-md text-primary">{formatNumber(product.price)} تومان</dd>
            </div>
            <DetailRow label="موجودی">{formatNumber(product.quantityAvailable)} بسته</DetailRow>
            <DetailRow label="رزروشده">{formatNumber(product.reservedCount)} بسته</DetailRow>
          </dl>

          <Button
            variant={product.isActive ? 'destructive' : 'primary'}
            size="md"
            fullWidth
            onClick={() => {
              setToggleError('')
              setConfirmOpen(true)
            }}
          >
            {product.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
          </Button>
        </section>

        <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
          <h2 className="text-title-md text-primary">تحویل و قواعد</h2>
          <dl className="flex flex-col gap-3">
            <DetailRow label="نشانی">{product.address}</DetailRow>
            <DetailRow label="تاریخ">{product.pickupDate}</DetailRow>
            <DetailRow label="بازه تحویل">{toPersianDigits(product.pickupWindow)}</DetailRow>
            <DetailRow label="مهلت لغو">{toPersianDigits(product.cancelDeadline)}</DetailRow>
            <DetailRow label="مواد حساسیت‌زا">{product.allergens}</DetailRow>
          </dl>
          <Link
            to={
              product.storeId
                ? `/admin/stores/${encodeURIComponent(product.storeId)}`
                : '/admin/stores'
            }
            state={{ backTo: location.pathname }}
            className={linkButtonClass('outline', 'w-full')}
          >
            مشخصات فروشگاه
          </Link>
        </section>
      </div>

      <BackToListLink to={backTo} label="بازگشت" />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => !toggling && setConfirmOpen(false)}
        onConfirm={handleToggleStatus}
        title={product.isActive ? 'محصول غیرفعال شود؟' : 'محصول فعال شود؟'}
        description={product.title}
        cancelLabel="لغو"
        confirmLabel={product.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        tone={product.isActive ? 'destructive' : 'default'}
        isLoading={toggling}
        error={toggleError}
      />
    </div>
  )
}
