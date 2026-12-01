import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import {
  adminManagedStoresApi,
  type AdminStoreOfferItem,
} from '@/features/admin/api/adminManagedStoresApi'
import { PREVIEW_PRODUCTS, type PreviewProduct } from '@/features/admin/data/adminPreviewData'
import { describeError } from '@/features/vendor-approval/errors'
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

function fromOfferDto(dto: AdminStoreOfferItem): PreviewProduct {
  return {
    id: dto.id,
    storeId: '',
    title: dto.title,
    storeName: dto.storeName || '—',
    ownerName: dto.ownerName || '—',
    category: dto.category || '—',
    originalPrice: dto.originalPrice ?? dto.price,
    price: dto.price,
    quantityAvailable: dto.quantityAvailable,
    reservedCount: 0,
    pickupDate: '—',
    pickupWindow: dto.pickupWindow || '—',
    cancelDeadline: '—',
    address: '—',
    allergens: 'نامشخص',
    imageUrl: dto.imageUrl ?? PREVIEW_PRODUCTS[0].imageUrl,
    isActive: dto.isActive,
  }
}

export default function AdminProductDetailsPage() {
  const { offerId = '' } = useParams()
  const location = useLocation()
  const stateProduct = (location.state as { product?: PreviewProduct; offer?: AdminStoreOfferItem } | null)

  const [product, setProduct] = useState<PreviewProduct | null>(() => {
    if (stateProduct?.product) return stateProduct.product
    if (stateProduct?.offer) return fromOfferDto(stateProduct.offer)
    return PREVIEW_PRODUCTS.find((item) => item.id === offerId) ?? null
  })
  const [loadError, setLoadError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [toggleError, setToggleError] = useState('')
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'جزئیات محصول | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    if (!offerId) return
    let active = true
    adminManagedStoresApi
      .getOffer(offerId)
      .then((dto) => {
        if (active) setProduct(fromOfferDto(dto))
      })
      .catch((caught) => {
        if (!active) return
        const fallback = PREVIEW_PRODUCTS.find((item) => item.id === offerId)
        if (fallback) {
          setProduct(fallback)
          return
        }
        setLoadError(describeError(caught, 'جزئیات محصول بارگذاری نشد.').message)
      })
    return () => {
      active = false
    }
  }, [offerId])

  async function handleToggleStatus() {
    if (!product) return
    const nextActive = !product.isActive
    setToggling(true)
    setToggleError('')
    try {
      const updated = await adminManagedStoresApi.updateOfferStatus(product.id, nextActive)
      setProduct(fromOfferDto(updated))
      setConfirmOpen(false)
      setBanner({
        tone: 'success',
        message: nextActive ? 'محصول فعال شد.' : 'محصول غیرفعال شد.',
      })
    } catch (caught) {
      if (PREVIEW_PRODUCTS.some((item) => item.id === product.id)) {
        setProduct({ ...product, isActive: nextActive })
        setConfirmOpen(false)
        setBanner({
          tone: 'success',
          message: nextActive ? 'محصول فعال شد.' : 'محصول غیرفعال شد.',
        })
      } else {
        setToggleError(describeError(caught, 'تغییر وضعیت محصول انجام نشد. دوباره تلاش کنید.').message)
      }
    } finally {
      setToggling(false)
    }
  }

  if (loadError && !product) {
    return (
      <div className="mx-auto flex w-full max-w-160 flex-col gap-4">
        <StateCard tone="error" title="محصول پیدا نشد">
          {loadError}
        </StateCard>
        <BackToListLink to="/admin/products" label="بازگشت به محصولات" />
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

  return (
    <div className="flex flex-col gap-4">
      {banner && <InlineAlert tone={banner.tone}>{banner.message}</InlineAlert>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
          <h1 className="text-title-lg text-primary">{product.title}</h1>
          <img
            src={product.imageUrl}
            alt={product.title}
            className="aspect-[16/9] w-full rounded-lg object-cover"
          />
          <span
            className={`inline-flex h-7 w-full items-center justify-center rounded-sm px-2 text-caption ${
              product.isActive ? 'bg-surface-sage text-success' : 'bg-error-subtle text-error'
            }`}
          >
            {product.isActive ? 'فعال' : 'غیرفعال'}
          </span>

          <dl className="flex flex-col gap-3">
            <DetailRow label="فروشگاه">{product.storeName}</DetailRow>
            <DetailRow label="فروشنده">{product.ownerName}</DetailRow>
            <DetailRow label="دسته‌بندی">{product.category}</DetailRow>
            <div className="flex justify-between gap-4">
              <dt className="text-caption text-text-secondary line-through">
                {formatNumber(product.originalPrice)} تومان
              </dt>
              <dd className="text-title-md text-primary">{formatNumber(product.price)} تومان</dd>
            </div>
            <DetailRow label="موجودی">{formatNumber(product.quantityAvailable)} بسته</DetailRow>
            <DetailRow label="رزروشده">{formatNumber(product.reservedCount)} بسته</DetailRow>
            <DetailRow label="تحویل">
              {product.pickupDate} · {toPersianDigits(product.pickupWindow)}
            </DetailRow>
            <DetailRow label="مهلت لغو">{toPersianDigits(product.cancelDeadline)}</DetailRow>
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
            to={product.storeId ? `/admin/stores/${encodeURIComponent(product.storeId)}` : '/admin/stores'}
            className={linkButtonClass('outline', 'w-full')}
          >
            مشخصات فروشگاه
          </Link>
        </section>
      </div>

      <BackToListLink to="/admin/products" label="بازگشت به محصولات" />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => !toggling && setConfirmOpen(false)}
        onConfirm={handleToggleStatus}
        title={product.isActive ? 'محصول غیرفعال شود؟' : 'محصول فعال شود؟'}
        description={product.title}
        cancelLabel="لغو"
        confirmLabel={product.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        isLoading={toggling}
        error={toggleError}
      />
    </div>
  )
}
