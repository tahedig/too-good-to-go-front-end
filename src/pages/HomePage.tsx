import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, SlidersHorizontal } from 'lucide-react'
import { CustomerHeader } from '@/components/customer/CustomerHeader'
import { Button } from '@/components/ui/Button'
import { FoodListingCard } from '@/components/ui/FoodListingCard'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { SearchField } from '@/components/ui/SearchField'
import { DiscoveryMapPreview } from '@/features/discovery/components/DiscoveryMapPreview'
import { DiscoveryFiltersSheet } from '@/features/discovery/components/DiscoveryFiltersSheet'
import {
  baseDiscoveryFilters,
  filterHourFromTime,
  writeDiscoveryFilters,
  type DiscoveryFilters,
} from '@/features/discovery/filters'
import { catalogueService, type CatalogueFilters } from '@/services/catalogueService'
import { storeReviewsService } from '@/services/storeReviewsService'
import type { DiscoveryOffer, DiscoverySection } from '@/types/discoveryTypes'

function SearchAndFilters({
  query,
  onQueryChange,
  onOpenFilters,
  onSubmitSearch,
}: {
  query: string
  onQueryChange: (value: string) => void
  onOpenFilters: () => void
  onSubmitSearch: () => void
}) {
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmitSearch()
      }}
    >
      <SearchField
        label="جستجوی پیشنهادها"
        placeholder="جستجوی غذا یا فروشگاه محلی"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        className="min-w-0 flex-1"
      />
      <Button
        variant="secondary"
        size="sm"
        icon={<SlidersHorizontal strokeWidth={1.75} />}
        onClick={onOpenFilters}
        className="h-13 shrink-0 rounded-lg border-0 bg-primary-subtle px-3"
      >
        فیلترها
      </Button>
    </form>
  )
}

function OfferCarousel({
  title,
  offers,
  saved,
  ratings,
  onSaveChange,
  id,
}: {
  title: string
  offers: DiscoveryOffer[]
  saved: Record<string, boolean>
  ratings: Partial<Record<string, number>>
  onSaveChange: (id: string, value: boolean) => void
  id: string
}) {
  const collectionPath =
    id === 'today' ? '/today' : id === 'last-chance' ? '/last-chance' : '/popular-nearby'

  return (
    <section id={id} className="min-w-0 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-title-md text-primary sm:text-title-lg">{title}</h2>
        <Link
          to={collectionPath}
          className="inline-flex shrink-0 items-center gap-1 text-label-md text-primary hover:text-primary-hover"
        >
          مشاهده همه
          <ArrowLeft className="size-5" strokeWidth={1.75} />
        </Link>
      </div>

      {offers.length > 0 ? (
        <div
          id={`${id}-offers`}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-6"
        >
          {offers.map((offer) => (
            <FoodListingCard
              key={offer.id}
              {...offer}
              averageRating={ratings[offer.storeId]}
              renderLink={(props) => (
                <Link
                  to={`/products/${encodeURIComponent(offer.id)}`}
                  state={{
                    availabilityPreview: {
                      id: offer.id,
                      title: offer.description,
                      imageSrc: offer.imageSrc ?? '',
                      category: offer.category,
                      price: offer.price,
                      referenceValue: offer.referenceValue,
                      pickup: offer.pickup,
                      storeName: offer.merchantName,
                    },
                  }}
                  {...props}
                />
              )}
              saved={saved[offer.id] ?? offer.isFavorite}
              onSaveChange={(value) => onSaveChange(offer.id, value)}
              className="w-[270px] shrink-0 snap-start"
            />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-border-default bg-surface p-5 text-body-md text-text-secondary">
          پیشنهادی با این جستجو پیدا نشد.
        </p>
      )}
    </section>
  )
}

export default function HomePage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filterData, setFilterData] = useState<CatalogueFilters>()
  const [draftFilters, setDraftFilters] = useState<DiscoveryFilters>(baseDiscoveryFilters)
  const [saved, setSaved] = useState<Record<string, boolean>>({})
  const [sections, setSections] = useState<DiscoverySection[]>([])
  const [ratings, setRatings] = useState<Partial<Record<string, number>>>({})
  const [homeError, setHomeError] = useState('')
  const [favoriteError, setFavoriteError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    void Promise.resolve()
      .then(() => {
        if (!active) return undefined
        setLoading(true)
        setHomeError('')
        return Promise.all([
          catalogueService.getFilters(),
          catalogueService.getHomeSections(catalogueService.getLocation()),
        ])
      })
      .then((response) => {
        if (!active || !response) return
        const [filters, homeSections] = response
        if (!active) return
        setFilterData(filters)
        setSections(homeSections)
      })
      .catch((error: unknown) => {
        if (active)
          setHomeError(error instanceof Error ? error.message : 'دریافت پیشنهادها ناموفق بود.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  useEffect(() => {
    const controller = new AbortController()
    const storeIds = new Set(
      sections.flatMap(({ offers }) => offers.map(({ storeId }) => storeId)).filter(Boolean),
    )

    for (const storeId of storeIds) {
      void storeReviewsService
        .list(storeId, 1, controller.signal, 1)
        .then(({ rating_avg, rating_count }) => {
          if (controller.signal.aborted) return
          setRatings((current) => ({
            ...current,
            [storeId]: rating_count > 0 ? rating_avg : undefined,
          }))
        })
        .catch(() => undefined)
    }
    return () => controller.abort()
  }, [sections])

  const filterDefaults = useMemo(
    () => ({
      ...baseDiscoveryFilters,
      minPrice: filterData?.price.min ?? baseDiscoveryFilters.minPrice,
      maxPrice: filterData?.price.max ?? baseDiscoveryFilters.maxPrice,
      startHour: filterData
        ? filterHourFromTime(filterData.pickup_time.min, baseDiscoveryFilters.startHour)
        : baseDiscoveryFilters.startHour,
      endHour: filterData
        ? filterHourFromTime(filterData.pickup_time.max, baseDiscoveryFilters.endHour)
        : baseDiscoveryFilters.endHour,
      sort: catalogueService.getLocation() ? ('nearest' as const) : ('newest' as const),
    }),
    [filterData],
  )

  function openFilters() {
    setDraftFilters(filterDefaults)
    setFiltersOpen(true)
  }

  function showFilteredResults() {
    const params = writeDiscoveryFilters(new URLSearchParams(), draftFilters, filterDefaults)
    if (query.trim()) params.set('q', query.trim())
    const queryString = params.toString()
    navigate(`/search${queryString ? `?${queryString}` : ''}`)
  }

  async function updateSaved(id: string, value: boolean) {
    setFavoriteError('')
    try {
      await catalogueService.setFavorite(id, value)
      setSaved((current) => ({ ...current, [id]: value }))
    } catch (error) {
      setFavoriteError(error instanceof Error ? error.message : 'ذخیره پیشنهاد ناموفق بود.')
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-background text-text-primary">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        <div className="min-w-0 flex-1">
          <CustomerHeader />
          <main
            id="discover"
            className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-4 pb-28 pt-0 sm:gap-8 sm:px-6 sm:pb-10 sm:pt-4 lg:gap-8 lg:px-20 lg:pb-12 lg:pt-12"
          >
            <h1 className="text-title-lg text-primary sm:text-title-xl">اکتشاف</h1>
            <section className="space-y-4">
              <SearchAndFilters
                query={query}
                onQueryChange={setQuery}
                onOpenFilters={openFilters}
                onSubmitSearch={() =>
                  navigate(
                    query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : '/search',
                  )
                }
              />
            </section>

            <DiscoveryMapPreview />

            {homeError && (
              <InlineAlert tone="error">
                <p>{homeError}</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReloadKey((key) => key + 1)}
                >
                  تلاش دوباره
                </Button>
              </InlineAlert>
            )}
            {favoriteError && <InlineAlert tone="error">{favoriteError}</InlineAlert>}

            <div className="space-y-8 sm:space-y-10">
              {loading ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {Array.from({ length: 3 }, (_, index) => (
                    <FoodListingCard key={index} state="loading" />
                  ))}
                </div>
              ) : (
                sections.map((section) => (
                  <OfferCarousel
                    key={section.id}
                    id={section.id}
                    title={section.title}
                    offers={section.offers}
                    saved={saved}
                    ratings={ratings}
                    onSaveChange={updateSaved}
                  />
                ))
              )}
            </div>
          </main>
        </div>
      </div>

      <DiscoveryFiltersSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={draftFilters}
        onChange={setDraftFilters}
        onApply={showFilteredResults}
        onClear={() => setDraftFilters(filterDefaults)}
        categories={filterData?.categories ?? []}
        allergens={filterData?.allergens ?? []}
        priceRange={filterData?.price ?? { min: 0, max: 160000 }}
        timeRange={{
          min: filterDefaults.startHour,
          max: filterDefaults.endHour,
          step: (filterData?.pickup_time.step_minutes ?? 60) / 60,
        }}
        pickupDayRange={{
          min: filterData?.pickup_day_range.min_days_ahead ?? 0,
          max: filterData?.pickup_day_range.max_days_ahead ?? 2,
        }}
        nearbyRadiusKm={filterData?.nearby_radius_km ?? 5}
        hasLocation={Boolean(catalogueService.getLocation())}
      />
    </div>
  )
}
