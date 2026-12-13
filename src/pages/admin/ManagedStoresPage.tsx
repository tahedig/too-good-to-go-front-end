import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Store } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { SearchField } from '@/components/ui/SearchField'
import { StatCard } from '@/components/ui/StatCard'
import { sanitizeImageUrl } from '@/lib/sanitize'
import { adminDashboardApi } from '@/features/admin/api/adminDashboardApi'
import {
  adminManagedStoresApi,
  type AdminManagedStore,
} from '@/features/admin/api/adminManagedStoresApi'
import { formatVendorDate } from '@/features/vendor-approval/constants'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

type StatusFilter = 'all' | 'active' | 'inactive'

const FILTERS: { value: StatusFilter; label: string; tone: string }[] = [
  { value: 'all', label: 'همه', tone: 'bg-surface-sage' },
  { value: 'active', label: 'فعال', tone: 'bg-surface-sage text-success' },
  { value: 'inactive', label: 'غیرفعال', tone: 'bg-error-subtle text-error' },
]

const PAGE_SIZE = 20

function StoreStatusPill({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex h-7 w-full items-center justify-center rounded-sm px-2 text-caption whitespace-nowrap ${
        active ? 'bg-surface-sage text-success' : 'bg-error-subtle text-error'
      }`}
    >
      {active ? 'فعال' : 'غیرفعال'}
    </span>
  )
}

export default function ManagedStoresPage() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStatus = searchParams.get('status')
  const statusFilter: StatusFilter =
    rawStatus === 'active' || rawStatus === 'inactive' ? rawStatus : 'all'
  const search = searchParams.get('q') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [searchInput, setSearchInput] = useState(search)
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<{
    key: string
    items: AdminManagedStore[]
    total: number
    error: DescribedError | null
  } | null>(null)
  const [summaryStats, setSummaryStats] = useState<{
    registeredStores: number
    activeProducts: number
    activeReservations: number
  } | null>(null)

  const [pendingToggle, setPendingToggle] = useState<AdminManagedStore | null>(null)
  const [toggling, setToggling] = useState(false)
  const [toggleError, setToggleError] = useState('')
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          Object.entries(changes).forEach(([key, value]) =>
            value ? next.set(key, value) : next.delete(key),
          )
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'فروشگاه‌ها | ته‌دیگ'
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
    adminManagedStoresApi
      .listStores({ status: statusFilter, search, page, pageSize: PAGE_SIZE })
      .then((res) => {
        if (active) {
          setResult({ key: requestKey, items: res.items, total: res.total, error: null })
        }
      })
      .catch((caught) => {
        if (active) {
          setResult((prev) => ({
            key: requestKey,
            items: prev?.items ?? [],
            total: prev?.total ?? 0,
            error: describeError(caught, 'اتصال اینترنت را بررسی و دوباره تلاش کنید.'),
          }))
        }
      })
    return () => {
      active = false
    }
  }, [statusFilter, search, page, requestKey])

  useEffect(() => {
    let active = true
    adminDashboardApi
      .getSummary({ activityLimit: 1 })
      .then((summary) => {
        if (active) {
          setSummaryStats({
            registeredStores: summary.metrics.registeredStores,
            activeProducts: summary.metrics.activeProducts,
            activeReservations: summary.metrics.activeReservations,
          })
        }
      })
      .catch(() => {
        // Summary cards fall back to list-derived values if dashboard endpoint fails.
      })
    return () => {
      active = false
    }
  }, [reloadCount])

  const loading = result?.key !== requestKey
  const items = result?.items ?? []
  const total = result?.total ?? 0
  const error = loading ? null : (result?.error ?? null)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const hasFilters = statusFilter !== 'all' || Boolean(search)
  const loginReturnTo = encodeURIComponent(location.pathname + location.search)

  const registeredCount = summaryStats?.registeredStores ?? total
  const activeProductsCount =
    summaryStats?.activeProducts ?? items.reduce((sum, item) => sum + item.activeProductsCount, 0)
  const activeReservationsCount = summaryStats?.activeReservations ?? 0

  async function handleConfirmToggle() {
    if (!pendingToggle) return
    const nextActive = !pendingToggle.isActive
    setToggling(true)
    setToggleError('')
    try {
      const updated = await adminManagedStoresApi.updateStatus(pendingToggle.id, nextActive)
      setResult((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((store) => (store.id === updated.id ? updated : store)),
            }
          : prev,
      )
      setBanner({
        tone: 'success',
        message: nextActive ? 'فروشگاه فعال شد.' : 'فروشگاه غیرفعال شد.',
      })
      setPendingToggle(null)
    } catch (caught) {
      const described = describeError(caught, 'تغییر وضعیت فروشگاه انجام نشد. دوباره تلاش کنید.')
      setToggleError(described.message)
    } finally {
      setToggling(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">فروشگاه‌ها</h1>

      {banner && <InlineAlert tone={banner.tone}>{banner.message}</InlineAlert>}

      <SearchField
        label="جست‌وجوی فروشگاه"
        placeholder="جست‌وجوی فروشگاه"
        value={searchInput}
        onChange={(event) => setSearchInput(event.target.value)}
        onClear={() => setSearchInput('')}
        className="bg-surface"
      />

      <div
        role="group"
        aria-label="فیلتر وضعیت فروشگاه‌ها"
        className="grid grid-cols-3 gap-3"
      >
        {FILTERS.map((option) => {
          const selected = option.value === statusFilter
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() =>
                updateParams({ status: option.value === 'all' ? null : option.value, page: null })
              }
              className={[
                'h-9 rounded-md px-3 text-start text-label-md transition-shadow',
                option.tone,
                selected
                  ? 'font-bold shadow-[inset_0_0_0_1.5px_var(--color-primary)]'
                  : 'opacity-80 hover:opacity-100',
              ].join(' ')}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      <dl className="grid grid-cols-3 gap-3 lg:gap-4">
        <StatCard label="ثبت‌شده" value={formatNumber(registeredCount)} />
        <StatCard label="محصول فعال" value={formatNumber(activeProductsCount)} />
        <StatCard label="رزرو فعال" value={formatNumber(activeReservationsCount)} />
      </dl>

      {error ? (
        <StateCard
          tone="error"
          title="فروشگاه‌ها بارگذاری نشد"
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
              className="h-56 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <StateCard
          tone="empty"
          title="فروشگاهی پیدا نشد"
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
            ? 'برای مشاهدهٔ همهٔ فروشگاه‌ها، فیلترها را پاک کنید.'
            : 'هنوز فروشگاه تأییدشده‌ای وجود ندارد.'}
        </StateCard>
      ) : (
        <section aria-busy={loading} className="flex flex-col gap-4">
          {items.map((store) => (
            <article
              key={store.id}
              className={`flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 transition-opacity sm:p-5 ${loading ? 'opacity-60' : ''}`}
            >
              <h2 className="text-title-md text-primary">{store.name}</h2>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
                <div className="flex flex-col gap-3">
                  <StoreStatusPill active={store.isActive} />

                  <dl className="flex flex-col gap-3 text-body-md">
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-caption text-text-secondary">مالک</dt>
                      <dd className="text-end text-label-md text-primary">{store.ownerName}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-caption text-text-secondary">دسته‌بندی</dt>
                      <dd className="text-end text-label-md text-primary">{store.category}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-caption text-text-secondary">نشانی</dt>
                      <dd className="text-end text-label-md text-primary">{store.addressLine}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-caption text-text-secondary">ثبت</dt>
                      <dd className="text-end text-label-md text-primary">
                        {formatVendorDate(store.createdAt)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="shrink-0 text-caption text-text-secondary">محصولات</dt>
                      <dd className="text-end text-label-md text-primary">
                        {formatNumber(store.activeProductsCount)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="overflow-hidden rounded-lg border border-border-default bg-surface-secondary">
                  {sanitizeImageUrl(store.imageUrl) ? (
                    <img
                      src={sanitizeImageUrl(store.imageUrl)}
                      alt={`نمای فروشگاه ${store.name}`}
                      className="aspect-[16/9] w-full object-cover lg:aspect-[2/1]"
                    />
                  ) : (
                    <div className="grid aspect-[16/9] w-full place-items-center text-text-secondary lg:aspect-[2/1]">
                      <Store className="size-10" strokeWidth={1.5} />
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Button
                  variant={store.isActive ? 'destructive' : 'primary'}
                  size="md"
                  onClick={() => {
                    setToggleError('')
                    setBanner(null)
                    setPendingToggle(store)
                  }}
                >
                  {store.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                </Button>
                <Link
                  to={`/admin/stores/${encodeURIComponent(store.id)}`}
                  state={{ store }}
                  className={linkButtonClass('outline', 'w-full')}
                >
                  مشخصات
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
        </section>
      )}

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        onClose={() => !toggling && setPendingToggle(null)}
        onConfirm={handleConfirmToggle}
        title={pendingToggle?.isActive ? 'فروشگاه غیرفعال شود؟' : 'فروشگاه فعال شود؟'}
        description={
          pendingToggle ? (
            <>
              {pendingToggle.name}
              <br />
              {pendingToggle.isActive
                ? 'با غیرفعال‌سازی، پیشنهادهای این فروشگاه از دید مشتریان پنهان می‌شود.'
                : 'پس از فعال‌سازی، فروشگاه دوباره در فهرست مشتریان نمایش داده می‌شود.'}
            </>
          ) : (
            ''
          )
        }
        cancelLabel="لغو"
        confirmLabel={pendingToggle?.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        isLoading={toggling}
        error={toggleError}
      />
    </div>
  )
}
