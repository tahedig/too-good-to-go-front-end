import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { sanitizeImageUrl } from '@/lib/sanitize'
import {
  adminOffersOrdersApi,
  type AdminOfferItem,
  type AdminOfferListResult,
} from '@/features/admin/api/adminOffersOrdersApi'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

const PAGE_SIZE = 20

export default function AdminProductsPage() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const statusFilter = searchParams.get('status') ?? 'all'
  const categoryFilter = searchParams.get('category') ?? 'all'
  const search = searchParams.get('q') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [searchInput, setSearchInput] = useState(search)
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<{
    key: string
    data: AdminOfferListResult | null
    error: DescribedError | null
  } | null>(null)

  const [pendingToggle, setPendingToggle] = useState<AdminOfferItem | null>(null)
  const [toggling, setToggling] = useState(false)
  const [toggleError, setToggleError] = useState('')
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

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
    document.title = 'محصولات | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    if (searchInput.trim() === search) return
    const timer = setTimeout(() => updateParams({ q: searchInput.trim() || null, page: null }), 350)
    return () => clearTimeout(timer)
  }, [searchInput, search, updateParams])

  const requestKey = `${statusFilter}|${categoryFilter}|${search}|${page}|${reloadCount}`
  useEffect(() => {
    let active = true
    adminOffersOrdersApi
      .listOffers({
        search,
        status: statusFilter,
        category: categoryFilter,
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
  }, [statusFilter, categoryFilter, search, page, requestKey])

  const loading = result?.key !== requestKey
  const data = result?.data ?? null
  const error = loading ? null : (result?.error ?? null)
  const items = data?.items ?? []
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const hasFilters = statusFilter !== 'all' || categoryFilter !== 'all' || Boolean(search)
  const loginReturnTo = encodeURIComponent(location.pathname + location.search)

  const categories = Array.from(new Set(items.map((p) => p.category).filter((c) => c && c !== '—')))

  async function handleConfirmToggle() {
    if (!pendingToggle) return
    const nextActive = !pendingToggle.isActive
    setToggling(true)
    setToggleError('')
    try {
      const updated = await adminOffersOrdersApi.updateOfferStatus(pendingToggle.id, nextActive)
      setResult((prev) =>
        prev?.data
          ? {
              ...prev,
              data: {
                ...prev.data,
                items: prev.data.items.map((item) => (item.id === updated.id ? updated : item)),
              },
            }
          : prev,
      )
      setBanner({
        tone: 'success',
        message: nextActive ? 'محصول فعال شد.' : 'محصول غیرفعال شد.',
      })
      setPendingToggle(null)
    } catch (caught) {
      setToggleError(describeError(caught, 'تغییر وضعیت محصول انجام نشد. دوباره تلاش کنید.').message)
    } finally {
      setToggling(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">محصولات</h1>

      {banner && <InlineAlert tone={banner.tone}>{banner.message}</InlineAlert>}

      <SearchField
        label="جست‌وجوی محصول"
        placeholder="جست‌وجوی محصول"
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
            { value: 'active', label: 'فعال' },
            { value: 'inactive', label: 'غیرفعال' },
            { value: 'sold_out', label: 'اتمام موجودی' },
            { value: 'expired', label: 'منقضی‌شده' },
          ]}
        />
        <Select
          label="دسته‌بندی"
          value={categoryFilter}
          onChange={(event) =>
            updateParams({
              category: event.target.value === 'all' ? null : event.target.value,
              page: null,
            })
          }
          options={[
            { value: 'all', label: 'همه دسته‌بندی‌ها' },
            ...categories.map((cat) => ({ value: cat, label: cat })),
          ]}
        />
      </div>

      <dl className="grid grid-cols-3 gap-3 lg:gap-4">
        <StatCard label="محصول فعال" value={formatNumber(data?.summary.activeOffers ?? 0)} />
        <StatCard label="بسته موجود" value={formatNumber(data?.summary.availablePacks ?? 0)} />
        <StatCard label="بسته رزروشده" value={formatNumber(data?.summary.reservedPacks ?? 0)} />
      </dl>

      {error ? (
        <StateCard
          tone="error"
          title="محصولات بارگذاری نشد"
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
        <div role="status" aria-label="در حال بارگذاری" className="flex flex-col gap-3">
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
          title="محصولی پیدا نشد"
          action={
            hasFilters && (
              <Button
                fullWidth
                size="md"
                onClick={() => {
                  setSearchInput('')
                  updateParams({ status: null, category: null, q: null, page: null })
                }}
              >
                پاک کردن فیلترها
              </Button>
            )
          }
        >
          {hasFilters
            ? 'برای مشاهدهٔ همهٔ محصولات، فیلترها را پاک کنید.'
            : 'هنوز محصولی ثبت نشده است.'}
        </StateCard>
      ) : (
        <div aria-busy={loading} className="flex flex-col gap-4">
          {items.map((product) => (
            <article
              key={product.id}
              className={`flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 transition-opacity sm:p-5 ${loading ? 'opacity-60' : ''}`}
            >
              <h2 className="text-title-md text-primary">{product.title}</h2>

              <div className="overflow-hidden rounded-lg border border-border-default bg-surface-secondary">
                {sanitizeImageUrl(product.imageUrl) ? (
                  <img
                    src={sanitizeImageUrl(product.imageUrl)}
                    alt={product.title}
                    className="aspect-[16/9] w-full object-cover lg:aspect-[5/1]"
                  />
                ) : (
                  <div className="grid aspect-[16/9] w-full place-items-center text-text-secondary lg:aspect-[5/1]">
                    <ShoppingBag className="size-10" strokeWidth={1.5} />
                  </div>
                )}
              </div>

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
                    {product.originalPrice ? `${formatNumber(product.originalPrice)} تومان` : ''}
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
                    setToggleError('')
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

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        onClose={() => !toggling && setPendingToggle(null)}
        onConfirm={handleConfirmToggle}
        title={pendingToggle?.isActive ? 'محصول غیرفعال شود؟' : 'محصول فعال شود؟'}
        description={pendingToggle?.title ?? ''}
        cancelLabel="لغو"
        confirmLabel={pendingToggle?.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        isLoading={toggling}
        error={toggleError}
      />
    </div>
  )
}
