import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Clock3, Search } from 'lucide-react'
import { CustomerHeader } from '@/components/customer/CustomerHeader'
import { Button } from '@/components/ui/Button'
import { FoodListingCard } from '@/components/ui/FoodListingCard'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { StoreComments } from '@/features/store-comments/StoreComments'
import { StoreReviews } from '@/features/store-reviews/StoreReviews'
import { useStoreReviews } from '@/features/store-reviews/useStoreReviews'
import { publicStorePath, publicStoreSlug } from '@/lib/publicStorePath'
import { catalogueService } from '@/services/catalogueService'
import { publicStoreService } from '@/services/publicStoreService'
import type { PublicStore } from '@/types/publicStoreTypes'
import { sanitizeImageUrl } from '@/lib/sanitize'

function StoreSummary({ store }: { store: PublicStore }) {
  const isClosed = store.availability === 'closed'

  return (
    <section
      className="rounded-xl border border-border-default bg-surface p-4 sm:p-6"
      aria-labelledby="store-name"
    >
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 id="store-name" className="text-title-lg text-primary sm:text-title-xl">
            {store.name}
          </h1>
          <p
            className={`mt-1 text-body-md sm:text-body-lg ${
              isClosed ? 'text-error' : 'text-text-secondary'
            }`}
          >
            {isClosed ? `${store.headerSubtitle} · اکنون بسته` : store.headerSubtitle}
          </p>
        </div>
        {!isClosed && <StatusBadge status="active" label={store.statusLabel} />}
      </div>

      <div className="mt-5 border-t border-border-default pt-5">
        <h2 className="text-title-sm text-primary">درباره فروشگاه</h2>
        <p className="mt-2 text-body-md leading-7 text-text-primary sm:text-body-lg">
          {store.description}
        </p>
      </div>
    </section>
  )
}

function LocationCard({ store }: { store: PublicStore }) {
  const navigate = useNavigate()

  return (
    <section
      className="rounded-xl border border-border-default bg-surface p-4 sm:p-6"
      aria-labelledby="hours-title"
    >
      <h2 id="hours-title" className="text-title-sm text-primary">
        ساعت کاری و موقعیت
      </h2>
      <p className="mt-2 text-body-md leading-7 text-text-secondary">{store.address}</p>
      <h3 className="mt-5 text-label-lg text-primary">ساعت کاری</h3>
      <dl className="mt-3 space-y-3 text-body-md text-text-primary">
        {store.openingHours.map((item) => (
          <div key={item.days} className="flex items-start justify-between gap-4">
            <dt>{item.days}</dt>
            <dd className={`text-left ${item.hours === 'تعطیل' ? 'text-text-secondary' : ''}`}>
              {item.hours}
            </dd>
          </div>
        ))}
      </dl>
      <Button
        variant="secondary"
        fullWidth
        className="mt-5"
        onClick={() => {
          catalogueService.saveLocation(store.location, store.locationLabel)
          navigate('/map')
        }}
      >
        مشاهده روی نقشه
      </Button>
    </section>
  )
}

function PickupCard({ store }: { store: PublicStore }) {
  return (
    <section
      className="rounded-xl border border-border-default bg-surface p-4 sm:p-6"
      aria-labelledby="pickup-title"
    >
      <h2 id="pickup-title" className="text-title-sm text-primary">
        راهنمای دریافت
      </h2>
      <p className="mt-2 text-body-md leading-7 text-text-primary">{store.pickupGuide}</p>
      {store.pickupSummary && store.availability === 'available' && (
        <p className="mt-2 text-body-md leading-7 text-text-secondary">{store.pickupSummary}</p>
      )}
    </section>
  )
}

function EmptyProducts({ closed }: { closed: boolean }) {
  return (
    <div className="rounded-xl border border-border-default bg-surface px-5 py-10 text-center sm:px-8">
      <div className="flex items-center justify-center gap-3">
        {closed ? (
          <Clock3 className="size-7 text-primary" strokeWidth={1.75} />
        ) : (
          <Search className="size-7 text-primary" strokeWidth={1.75} />
        )}
        <h3 className="text-title-md text-primary">
          {closed ? 'در ساعت کاری برگردید' : 'محصولی برای رزرو موجود نیست'}
        </h3>
      </div>
      <p className="mt-3 text-body-md text-text-secondary">
        {closed
          ? 'محصولات این فروشگاه فعلاً قابل رزرو نیستند.'
          : 'محصولات تازه این فروشگاه اینجا نمایش داده می‌شوند.'}
      </p>
    </div>
  )
}

function ProductSection({ store }: { store: PublicStore }) {
  const [savedOffers, setSavedOffers] = useState<Record<string, boolean>>({})
  const [saveError, setSaveError] = useState('')
  const closed = store.availability === 'closed'

  async function updateSaved(id: string, value: boolean) {
    setSaveError('')
    try {
      await catalogueService.setFavorite(id, value)
      setSavedOffers((current) => ({ ...current, [id]: value }))
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'ذخیره پیشنهاد ناموفق بود.')
    }
  }

  return (
    <section aria-labelledby="products-title" className="min-w-0 space-y-4">
      <div className="flex items-center gap-2">
        {closed && <Clock3 className="size-6 text-primary" strokeWidth={1.75} />}
        <h2 id="products-title" className="text-title-md text-primary sm:text-title-lg">
          {closed ? 'فروشگاه بسته است' : 'محصولات فروشگاه'}
        </h2>
      </div>

      {saveError && <InlineAlert tone="error">{saveError}</InlineAlert>}

      {store.products.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
          {store.products.map((product) => (
            <FoodListingCard
              key={product.id}
              merchantName={store.name}
              category={product.category}
              distanceKm={product.distanceKm}
              description={product.name}
              price={product.price}
              referenceValue={product.referenceValue}
              pickup={product.pickup}
              imageSrc={product.imageSrc}
              status="available"
              statusLabel={product.availabilityBadge}
              saved={savedOffers[product.id] ?? product.isFavorite}
              onSaveChange={(saved) => void updateSaved(product.id, saved)}
              renderLink={(props) => (
                <Link to={`/products/${encodeURIComponent(product.id)}`} {...props} />
              )}
              showDisclaimer={false}
              className="min-h-full"
            />
          ))}
        </div>
      ) : (
        <EmptyProducts closed={closed} />
      )}
    </section>
  )
}

function StorePageFrame({ children }: { children: ReactNode }) {
  return (
    <div dir="rtl" className="min-h-screen bg-background text-text-primary">
      <CustomerHeader />
      <main className="mx-auto w-full max-w-[1180px] px-4 pb-10 pt-2 sm:px-6 sm:pt-6 lg:px-20 lg:pb-12 lg:pt-10">
        {children}
      </main>
    </div>
  )
}

export default function PublicStorePage() {
  const { storeId = '', storeSlug } = useParams()
  const reviews = useStoreReviews(storeId)
  const navigate = useNavigate()
  const [store, setStore] = useState<PublicStore>()
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    void Promise.resolve()
      .then(() => {
        if (!active) return undefined
        setLoading(true)
        setLoadError('')
        return publicStoreService.get(storeId, catalogueService.getLocation())
      })
      .then((response) => {
        if (active && response) setStore(response)
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : 'دریافت اطلاعات فروشگاه ناموفق بود.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey, storeId])

  useEffect(() => {
    if (!store || storeSlug === publicStoreSlug(store.name)) return
    navigate(publicStorePath(store.id, store.name), { replace: true })
  }, [navigate, store, storeSlug])

  if (loading) {
    return (
      <StorePageFrame>
        <InlineAlert>در حال دریافت اطلاعات فروشگاه…</InlineAlert>
      </StorePageFrame>
    )
  }

  if (loadError || !store) {
    return (
      <StorePageFrame>
        <div className="mx-auto max-w-xl space-y-4">
          <InlineAlert tone="error">{loadError || 'فروشگاه پیدا نشد.'}</InlineAlert>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>
              تلاش دوباره
            </Button>
            <Button variant="secondary" onClick={() => navigate('/')}>
              بازگشت به اکتشاف
            </Button>
          </div>
        </div>
      </StorePageFrame>
    )
  }

  return (
    <StorePageFrame>
      <div className="space-y-5 sm:space-y-6">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="بازگشت به اکتشاف"
            className="grid size-11 shrink-0 place-items-center rounded-md border border-border-default bg-surface text-primary hover:bg-surface-secondary"
          >
            <ArrowRight strokeWidth={1.75} />
          </Link>

          <h1 className="min-w-0 flex-1 text-title-lg text-primary sm:text-title-xl">
            صفحه فروشگاه
          </h1>
        </div>

        {sanitizeImageUrl(store.heroImageSrc) ? (
          <img
            src={sanitizeImageUrl(store.heroImageSrc)}
            alt={`ویترین ${store.name}`}
            className="h-44 w-full rounded-xl bg-surface-secondary object-cover sm:h-64 lg:h-80"
          />
        ) : (
          <div
            role="img"
            aria-label={`تصویری برای ${store.name} ثبت نشده است`}
            className="h-44 w-full rounded-xl bg-surface-secondary sm:h-64 lg:h-80"
          />
        )}

        <StoreSummary store={store} />

        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <ProductSection store={store} />
          <aside className="space-y-4 lg:sticky lg:top-6">
            <LocationCard store={store} />
            <PickupCard store={store} />
          </aside>
        </div>

        <div className="space-y-6 lg:max-w-[358px]">
          <StoreReviews feed={reviews} />
          <StoreComments key={store.id} storeId={store.id} storeName={store.name} />
        </div>
      </div>
    </StorePageFrame>
  )
}
