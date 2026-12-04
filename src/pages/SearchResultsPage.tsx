import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ChevronDown,
  MapPin,
  Search,
  SlidersHorizontal,
  UserRound,
  WifiOff,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FoodListingCard } from '@/components/ui/FoodListingCard'
import { SearchField } from '@/components/ui/SearchField'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { DiscoveryFiltersSheet } from '@/features/discovery/components/DiscoveryFiltersSheet'
import {
  activeFilterCount as countActiveFilters,
  baseDiscoveryFilters as defaultFilters,
  filterHourFromTime,
  filterHourToTime,
  formatFilterHour as formatHour,
  isCatalogueSort as isSortOrder,
  pickupDayBounds,
  readDiscoveryFilters as readFilters,
  writeDiscoveryFilters as writeFilters,
  type DiscoveryFilters,
} from '@/features/discovery/filters'
import { catalogueService, type CatalogueFilters } from '@/services/catalogueService'
import type { DiscoveryOffer } from '@/types/discoveryTypes'
import type { CatalogueSort } from '@/types/catalogueTypes'
import { formatPrice } from '@/lib/format'

const DEBOUNCE_MS = 350
function SearchHeader() {
  return (
    <header className="border-b border-border-default">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:h-20 sm:px-8 lg:px-20">
        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            to="/"
            aria-label="بازگشت به اکتشاف"
            className="grid size-11 place-items-center rounded-md text-primary hover:bg-surface-secondary"
          >
            <ArrowRight strokeWidth={1.75} />
          </Link>
          <Link
            to="/map"
            className="inline-flex items-center gap-2 text-caption text-text-secondary sm:text-body-md"
          >
            <MapPin className="size-5 text-primary" strokeWidth={1.75} />
            <span>انتخاب محدوده</span>
          </Link>
        </div>

        <Link to="/" className="text-title-lg font-bold text-primary sm:text-title-xl">
          ته‌دیگ
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/map"
            className="hidden min-h-11 items-center gap-2 rounded-md px-3 text-label-md text-primary hover:bg-surface-secondary sm:inline-flex"
          >
            <MapPin className="size-5" strokeWidth={1.75} />
            نقشه
          </Link>
          <Link
            to="/profile"
            aria-label="پروفایل"
            className="grid size-11 place-items-center rounded-md border border-border-default bg-surface text-primary hover:bg-surface-secondary"
          >
            <UserRound strokeWidth={1.75} />
          </Link>
        </div>
      </div>
    </header>
  )
}

function ActiveFilter({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex min-h-9 items-center gap-2 rounded-full border border-primary bg-primary-subtle px-3 text-caption text-primary"
    >
      {label}
      <X aria-hidden="true" className="size-4" />
    </button>
  )
}

function EmptyResults({
  query,
  hasActiveFilters,
  onClear,
  onClearQuery,
  onOpenFilters,
}: {
  query: string
  hasActiveFilters: boolean
  onClear: () => void
  onClearQuery: () => void
  onOpenFilters: () => void
}) {
  return (
    <section className="grid min-h-72 place-items-center rounded-2xl border border-border-default bg-surface px-5 py-10 text-center">
      <div className="max-w-md space-y-4">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-primary-subtle text-primary">
          <Search className="size-7" strokeWidth={1.75} />
        </div>
        <h2 className="text-title-md text-primary">پیشنهادی پیدا نشد</h2>
        <p className="text-body-md text-text-secondary">
          {query.trim()
            ? `برای «${query.trim()}» نتیجه‌ای پیدا نشد. کلمات کلیدی کلی‌تری امتحان کنید${hasActiveFilters ? ' یا فیلترهای فعال را پاک کنید.' : '.'}`
            : 'با این فیلترها پیشنهادی پیدا نشد. فیلترهای فعال را پاک کنید یا محدوده جستجو را گسترده‌تر کنید.'}
        </p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          {(hasActiveFilters || query.trim()) && (
            <Button variant="primary" onClick={onClear}>
              پاک کردن فیلترها
            </Button>
          )}
          {query.trim() && (
            <Button variant="secondary" onClick={onClearQuery}>
              حذف عبارت جستجو
            </Button>
          )}
          <Button variant="secondary" onClick={onOpenFilters}>
            تغییر فاصله جستجو
          </Button>
        </div>
      </div>
    </section>
  )
}

function NetworkError({ onRetry, message }: { onRetry: () => void; message: string }) {
  return (
    <section
      role="alert"
      className="grid min-h-72 place-items-center rounded-2xl border border-border-default bg-surface px-5 py-10 text-center"
    >
      <div className="max-w-md space-y-4">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-error-subtle text-error">
          <WifiOff className="size-7" strokeWidth={1.75} />
        </div>
        <h2 className="text-title-md text-primary">ارتباط برقرار نشد</h2>
        <p className="text-body-md text-text-secondary">
          {message ||
            'دریافت پیشنهادها با مشکل روبه‌رو شد. اتصال اینترنتت را بررسی کن و دوباره تلاش کن.'}
        </p>
        <Button onClick={onRetry}>تلاش دوباره</Button>
      </div>
    </section>
  )
}

export default function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = (searchParams.get('q') ?? '').trim()
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') ?? '')
  const [userPickedSort, setUserPickedSort] = useState(() => isSortOrder(searchParams.get('sort')))
  const [filterData, setFilterData] = useState<CatalogueFilters>()
  const [location] = useState(() => catalogueService.getLocation())
  const defaults = useMemo(
    () => ({
      ...defaultFilters,
      minPrice: filterData?.price.min ?? defaultFilters.minPrice,
      maxPrice: filterData?.price.max ?? defaultFilters.maxPrice,
      startHour: filterData
        ? filterHourFromTime(filterData.pickup_time.min, defaultFilters.startHour)
        : defaultFilters.startHour,
      endHour: filterData
        ? filterHourFromTime(filterData.pickup_time.max, defaultFilters.endHour)
        : defaultFilters.endHour,
      sort: query
        ? ('relevance' as const)
        : location
          ? ('nearest' as const)
          : ('newest' as const),
    }),
    [filterData, location, query],
  )
  const filters = useMemo(() => readFilters(searchParams, defaults), [defaults, searchParams])
  const [draftFilters, setDraftFilters] = useState(defaultFilters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [offers, setOffers] = useState<DiscoveryOffer[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | undefined>(undefined)
  const [totalCount, setTotalCount] = useState<number>()
  const [pagination, setPagination] = useState<{ filterKey: string; cursor?: string }>({
    filterKey: '',
    cursor: undefined,
  })
  const [savedOffers, setSavedOffers] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [favoriteError, setFavoriteError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const isDebouncing = searchInput.trim() !== query
  const categories = filterData?.categories ?? []
  const allergenOptions = filterData?.allergens ?? []
  const sortOptions =
    filterData?.sort_options.filter((option) => location || option.value !== 'nearest') ?? []
  const activeAllergens = allergenOptions.filter((option) =>
    filters.excludedAllergens.includes(option.value),
  )
  const activeCategories = categories.filter((category) =>
    filters.categoryIds.includes(category.id),
  )

  useEffect(() => {
    const controller = new AbortController()
    catalogueService
      .getFilters(controller.signal)
      .then((data) => {
        setFilterData(data)
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setLoadError(error instanceof Error ? error.message : 'دریافت فیلترها ناموفق بود.')
        setLoading(false)
      })
    return () => {
      controller.abort()
    }
  }, [reloadKey])

  // Debounce search input by 350ms before committing q to the URL and querying GET /offers.
  useEffect(() => {
    const trimmed = searchInput.trim()
    if (trimmed === query) return

    const timer = window.setTimeout(() => {
      setPagination({ filterKey: '', cursor: undefined })
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (trimmed) {
            next.set('q', trimmed)
            if (!userPickedSort) next.delete('sort')
          } else {
            next.delete('q')
            if (!userPickedSort) {
              next.delete('sort')
              setUserPickedSort(false)
            }
          }
          return next
        },
        { replace: true },
      )
    }, DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [query, searchInput, setSearchParams, userPickedSort])

  const filterKey = useMemo(() => JSON.stringify({ q: query, filters }), [filters, query])
  const activeCursor = pagination.filterKey === filterKey ? pagination.cursor : undefined

  useEffect(() => {
    if (!filterData) return
    const controller = new AbortController()
    const isNextPage = Boolean(activeCursor)
    void Promise.resolve()
      .then(() => {
        if (controller.signal.aborted) return undefined
        if (isNextPage) setLoadingMore(true)
        else {
          setLoading(true)
          setTotalCount(undefined)
        }
        setLoadError('')
        const sort: CatalogueSort =
          filters.sort === 'nearest' && !location ? 'newest' : filters.sort
        const supportedAllergens = filters.excludedAllergens.filter((allergen) =>
          filterData.allergens.some((option) => option.value === allergen),
        )
        const pickupBounds = pickupDayBounds(filters.pickupDay, filterData.timezone)
        const hasTimeFilter =
          filters.startHour !== defaults.startHour || filters.endHour !== defaults.endHour
        return catalogueService.searchPage(
          {
            q: query || undefined,
            categoryIds: filters.categoryIds.length ? filters.categoryIds : undefined,
            priceMin: filters.minPrice,
            priceMax: filters.maxPrice,
            pickupFrom: pickupBounds?.from,
            pickupTo: pickupBounds?.to,
            pickupTimeFrom: hasTimeFilter ? filterHourToTime(filters.startHour) : undefined,
            pickupTimeTo: hasTimeFilter ? filterHourToTime(filters.endHour) : undefined,
            excludeAllergens: supportedAllergens,
            location,
            nearby: location ? filters.nearby : undefined,
            sort,
            cursor: activeCursor,
            limit: 20,
          },
          filterData.categories,
          controller.signal,
        )
      })
      .then((page) => {
        if (controller.signal.aborted || !page) return
        setOffers((prev) => (isNextPage ? [...prev, ...page.items] : page.items))
        if (!isNextPage) setTotalCount(page.totalCount)
        setHasMore(page.hasMore)
        setNextCursor(page.nextCursor)
        setSavedOffers((prev) => ({
          ...(isNextPage ? prev : {}),
          ...Object.fromEntries(page.items.map((offer) => [offer.id, offer.isFavorite])),
        }))
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setLoadError(error instanceof Error ? error.message : 'دریافت پیشنهادها ناموفق بود.')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
          setLoadingMore(false)
        }
      })
    return () => {
      controller.abort()
    }
  }, [activeCursor, filterData, filters, location, query, reloadKey, userPickedSort])

  const results = offers

  function updateFilters(nextFilters: DiscoveryFilters, explicitSort?: boolean) {
    if (explicitSort !== undefined) setUserPickedSort(explicitSort)
    setPagination({ filterKey: '', cursor: undefined })
    setSearchParams(writeFilters(searchParams, nextFilters, defaults), { replace: true })
  }

  function clearQuery() {
    setSearchInput('')
    setPagination({ filterKey: '', cursor: undefined })
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('q')
        if (!userPickedSort) {
          next.delete('sort')
          setUserPickedSort(false)
        }
        return next
      },
      { replace: true },
    )
  }

  function clearAllFilters() {
    setDraftFilters(defaults)
    setSearchInput('')
    setUserPickedSort(false)
    setPagination({ filterKey: '', cursor: undefined })
    const next = writeFilters(searchParams, defaults, defaults)
    next.delete('q')
    setSearchParams(next, { replace: true })
    setFiltersOpen(false)
  }

  async function updateSaved(id: string, value: boolean) {
    setFavoriteError('')
    try {
      await catalogueService.setFavorite(id, value)
      setSavedOffers((current) => ({ ...current, [id]: value }))
    } catch (error) {
      setFavoriteError(error instanceof Error ? error.message : 'ذخیره پیشنهاد ناموفق بود.')
    }
  }

  const activeFilterCount = countActiveFilters(filters, defaults)

  return (
    <div dir="rtl" className="min-h-screen bg-background text-text-primary">
      <SearchHeader />

      <main className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-4 pb-28 pt-5 sm:gap-8 sm:px-6 sm:pb-12 sm:pt-8 lg:px-8">
        <section className="space-y-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              aria-label="بازگشت به اکتشاف"
              className="grid size-11 shrink-0 place-items-center rounded-md border border-border-default bg-surface text-primary hover:bg-surface-secondary"
            >
              <ArrowRight strokeWidth={1.75} />
            </Link>
            <h1 className="min-w-0 flex-1 text-title-lg text-primary sm:text-title-xl">
              نتایج جستجو
            </h1>
          </div>

          <form
            className="flex items-center gap-2"
            aria-busy={isDebouncing}
            onSubmit={(event) => {
              event.preventDefault()
              const trimmed = searchInput.trim()
              if (trimmed !== query) {
                setPagination({ filterKey: '', cursor: undefined })
                setSearchParams(
                  (current) => {
                    const next = new URLSearchParams(current)
                    if (trimmed) next.set('q', trimmed)
                    else next.delete('q')
                    return next
                  },
                  { replace: true },
                )
              }
            }}
          >
            <SearchField
              label="جستجوی پیشنهادها"
              placeholder="جستجوی غذا یا فروشگاه محلی"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onClear={clearQuery}
              className="min-w-0 flex-1"
            />
            <Button
              variant="secondary"
              size="sm"
              icon={<SlidersHorizontal strokeWidth={1.75} />}
              onClick={() => {
                setDraftFilters(filters)
                setFiltersOpen(true)
              }}
              aria-label="باز کردن فیلترها"
              className="h-13 shrink-0 rounded-lg border-0 bg-primary-subtle px-3"
            >
              <span className="hidden sm:inline">فیلترها</span>
              <span className="sm:hidden">فیلتر</span>
              {activeFilterCount > 0 && (
                <span className="grid size-5 place-items-center rounded-full bg-primary text-caption text-on-primary">
                  {activeFilterCount.toLocaleString('fa-IR')}
                </span>
              )}
            </Button>
          </form>
        </section>

        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2" aria-label="فیلترهای فعال">
            {activeCategories.map((category) => (
              <ActiveFilter
                key={category.id}
                label={category.name}
                onClear={() =>
                  updateFilters({
                    ...filters,
                    categoryIds: filters.categoryIds.filter((id) => id !== category.id),
                  })
                }
              />
            ))}
            {(filters.minPrice !== defaults.minPrice || filters.maxPrice !== defaults.maxPrice) && (
              <ActiveFilter
                label={`${formatPrice(filters.minPrice)} تا ${formatPrice(filters.maxPrice)}`}
                onClear={() =>
                  updateFilters({
                    ...filters,
                    minPrice: defaults.minPrice,
                    maxPrice: defaults.maxPrice,
                  })
                }
              />
            )}
            {filters.nearby && (
              <ActiveFilter
                label="نزدیک‌ها"
                onClear={() => updateFilters({ ...filters, nearby: false })}
              />
            )}
            {filters.pickupDay !== 'any' && (
              <ActiveFilter
                label={
                  filters.pickupDay === 'today'
                    ? 'امروز'
                    : filters.pickupDay === 'tomorrow'
                      ? 'فردا'
                      : 'پس‌فردا'
                }
                onClear={() => updateFilters({ ...filters, pickupDay: 'any' })}
              />
            )}
            {(filters.startHour !== defaults.startHour || filters.endHour !== defaults.endHour) && (
              <ActiveFilter
                label={`${formatHour(filters.startHour)} تا ${formatHour(filters.endHour)}`}
                onClear={() =>
                  updateFilters({
                    ...filters,
                    startHour: defaults.startHour,
                    endHour: defaults.endHour,
                  })
                }
              />
            )}
            {activeAllergens.map((allergen) => (
              <ActiveFilter
                key={allergen.value}
                label={`بدون ${allergen.label}`}
                onClear={() =>
                  updateFilters({
                    ...filters,
                    excludedAllergens: filters.excludedAllergens.filter(
                      (value) => value !== allergen.value,
                    ),
                  })
                }
              />
            ))}
          </div>
        )}

        <div className="flex flex-col gap-3 border-b border-border-default pb-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-body-md text-text-secondary">
            {totalCount !== undefined && (
              <span className="font-semibold text-primary">
                {totalCount.toLocaleString('fa-IR')} نتیجه
              </span>
            )}
            {query.trim() && (
              <>
                {totalCount !== undefined ? ' برای ' : 'نتیجه برای '}
                <span className="font-semibold text-primary">«{query.trim()}»</span>
              </>
            )}
          </p>

          <div className="relative ml-auto w-fit shrink-0">
            <select
              aria-label="مرتب‌سازی پیشنهادها"
              value={filters.sort === 'nearest' && !location ? 'newest' : filters.sort}
              onChange={(event) => {
                if (isSortOrder(event.target.value)) {
                  updateFilters({ ...filters, sort: event.target.value }, true)
                }
              }}
              className="h-11 w-full appearance-none rounded-md border border-border-input bg-surface pr-3 pl-10 text-body-md text-primary"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary"
            />
          </div>
        </div>

        {loadError ? (
          <NetworkError
            message={loadError}
            onRetry={() => {
              setFilterData(undefined)
              setReloadKey((key) => key + 1)
            }}
          />
        ) : (
          <>
            {favoriteError && <InlineAlert tone="error">{favoriteError}</InlineAlert>}
            {loading && results.length === 0 ? (
              <div
                aria-label="در حال بارگذاری پیشنهادها"
                aria-busy="true"
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 sm:gap-6"
              >
                {Array.from({ length: 6 }, (_, index) => (
                  <FoodListingCard key={index} state="loading" className="min-h-full" />
                ))}
              </div>
            ) : results.length > 0 ? (
              <div className="space-y-6">
                <div
                  aria-label="پیشنهادهای جستجو"
                  aria-busy={loadingMore}
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 sm:gap-6"
                >
                  {results.map((offer) => (
                    <FoodListingCard
                      key={offer.id}
                      {...offer}
                      renderLink={(props) => (
                        <Link to={`/products/${encodeURIComponent(offer.id)}`} {...props} />
                      )}
                      headingLevel={2}
                      saved={savedOffers[offer.id] ?? offer.isFavorite}
                      onSaveChange={(saved) => void updateSaved(offer.id, saved)}
                      className="min-h-full"
                    />
                  ))}
                </div>

                {hasMore && nextCursor && (
                  <div className="flex justify-center">
                    <Button
                      variant="secondary"
                      disabled={loadingMore}
                      onClick={() => setPagination({ filterKey, cursor: nextCursor })}
                    >
                      {loadingMore ? 'در حال دریافت…' : 'نمایش پیشنهادهای بیشتر'}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <EmptyResults
                query={query}
                hasActiveFilters={activeFilterCount > 0}
                onClear={clearAllFilters}
                onClearQuery={clearQuery}
                onOpenFilters={() => {
                  setDraftFilters(filters)
                  setFiltersOpen(true)
                }}
              />
            )}
          </>
        )}
      </main>

      <DiscoveryFiltersSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={draftFilters}
        onChange={setDraftFilters}
        onApply={() => {
          updateFilters(draftFilters, draftFilters.sort !== filters.sort ? true : undefined)
          setFiltersOpen(false)
        }}
        onClear={() => setDraftFilters(defaults)}
        categories={categories}
        allergens={allergenOptions}
        priceRange={filterData?.price ?? { min: 0, max: 160000 }}
        timeRange={{
          min: defaults.startHour,
          max: defaults.endHour,
          step: (filterData?.pickup_time.step_minutes ?? 60) / 60,
        }}
        pickupDayRange={{
          min: filterData?.pickup_day_range.min_days_ahead ?? 0,
          max: filterData?.pickup_day_range.max_days_ahead ?? 2,
        }}
        nearbyRadiusKm={filterData?.nearby_radius_km ?? 5}
        hasLocation={Boolean(location)}
      />
    </div>
  )
}
