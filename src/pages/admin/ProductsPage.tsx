import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { PREVIEW_PRODUCTS, type PreviewProduct } from '@/features/admin/data/adminPreviewData'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

export default function AdminProductsPage() {
  const [products, setProducts] = useState<PreviewProduct[]>(PREVIEW_PRODUCTS)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [pendingToggle, setPendingToggle] = useState<PreviewProduct | null>(null)
  const [banner, setBanner] = useState<string | null>(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'محصولات | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const categories = Array.from(new Set(products.map((p) => p.category)))
  const filtered = products.filter((product) => {
    if (statusFilter === 'active' && !product.isActive) return false
    if (statusFilter === 'inactive' && product.isActive) return false
    if (categoryFilter !== 'all' && product.category !== categoryFilter) return false
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      return (
        product.title.toLowerCase().includes(q) ||
        product.storeName.toLowerCase().includes(q) ||
        product.ownerName.toLowerCase().includes(q)
      )
    }
    return true
  })

  const activeCount = products.filter((p) => p.isActive).length
  const availableCount = products.reduce((sum, p) => sum + p.quantityAvailable, 0)
  const reservedCount = products.reduce((sum, p) => sum + p.reservedCount, 0)

  function handleConfirmToggle() {
    if (!pendingToggle) return
    const nextActive = !pendingToggle.isActive
    setProducts((prev) =>
      prev.map((item) => (item.id === pendingToggle.id ? { ...item, isActive: nextActive } : item)),
    )
    setBanner(nextActive ? 'محصول فعال شد.' : 'محصول غیرفعال شد.')
    setPendingToggle(null)
  }

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">محصولات</h1>

      {banner && <InlineAlert tone="success">{banner}</InlineAlert>}

      <SearchField
        label="جست‌وجوی محصول"
        placeholder="جست‌وجوی محصول"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onClear={() => setSearch('')}
        className="bg-surface"
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select
          label="وضعیت"
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as 'all' | 'active' | 'inactive')
          }
          options={[
            { value: 'all', label: 'همه وضعیت‌ها' },
            { value: 'active', label: 'فعال' },
            { value: 'inactive', label: 'غیرفعال' },
          ]}
        />
        <Select
          label="دسته‌بندی"
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          options={[
            { value: 'all', label: 'همه دسته‌بندی‌ها' },
            ...categories.map((cat) => ({ value: cat, label: cat })),
          ]}
        />
      </div>

      <dl className="grid grid-cols-3 gap-3 lg:gap-4">
        <StatCard label="محصول فعال" value={formatNumber(activeCount)} />
        <StatCard label="بسته موجود" value={formatNumber(availableCount)} />
        <StatCard label="بسته رزروشده" value={formatNumber(reservedCount)} />
      </dl>

      {filtered.length === 0 ? (
        <StateCard
          tone="empty"
          title="محصولی پیدا نشد"
          action={
            <Button
              fullWidth
              size="md"
              onClick={() => {
                setSearch('')
                setStatusFilter('all')
                setCategoryFilter('all')
              }}
            >
              پاک کردن فیلترها
            </Button>
          }
        >
          برای مشاهدهٔ همهٔ محصولات، فیلترها را پاک کنید.
        </StateCard>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((product) => (
            <article
              key={product.id}
              className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 sm:p-5"
            >
              <h2 className="text-title-md text-primary">{product.title}</h2>

              <img
                src={product.imageUrl}
                alt={product.title}
                className="aspect-[16/9] w-full rounded-lg object-cover lg:aspect-[5/1]"
              />

              <span
                className={`inline-flex h-7 w-full items-center justify-center rounded-sm px-2 text-caption ${
                  product.isActive ? 'bg-surface-sage text-success' : 'bg-error-subtle text-error'
                }`}
              >
                {product.isActive ? 'فعال' : 'غیرفعال'}
              </span>

              <dl className="flex flex-col gap-3">
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">فروشگاه</dt>
                  <dd className="text-label-md text-primary">{product.storeName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">فروشنده</dt>
                  <dd className="text-label-md text-primary">{product.ownerName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">دسته‌بندی</dt>
                  <dd className="text-label-md text-primary">{product.category}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary line-through">
                    {formatNumber(product.originalPrice)} تومان
                  </dt>
                  <dd className="text-title-md text-primary">
                    {formatNumber(product.price)} تومان
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">موجودی</dt>
                  <dd className="text-label-md text-primary">
                    {formatNumber(product.quantityAvailable)} بسته
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">رزروشده</dt>
                  <dd className="text-label-md text-primary">
                    {formatNumber(product.reservedCount)} بسته
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">تحویل</dt>
                  <dd className="text-label-md text-primary">
                    {product.pickupDate} · {toPersianDigits(product.pickupWindow)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-caption text-text-secondary">مهلت لغو</dt>
                  <dd className="text-label-md text-primary">
                    {toPersianDigits(product.cancelDeadline)}
                  </dd>
                </div>
              </dl>

              <div className="grid grid-cols-2 gap-4">
                <Button
                  variant={product.isActive ? 'destructive' : 'primary'}
                  size="md"
                  onClick={() => {
                    setBanner(null)
                    setPendingToggle(product)
                  }}
                >
                  {product.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                </Button>
                <Link
                  to={`/admin/products/${encodeURIComponent(product.id)}`}
                  state={{ product }}
                  className={linkButtonClass('outline', 'w-full')}
                >
                  جزئیات
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        onClose={() => setPendingToggle(null)}
        onConfirm={handleConfirmToggle}
        title={pendingToggle?.isActive ? 'محصول غیرفعال شود؟' : 'محصول فعال شود؟'}
        description={pendingToggle?.title ?? ''}
        cancelLabel="لغو"
        confirmLabel={pendingToggle?.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
      />
    </div>
  )
}
