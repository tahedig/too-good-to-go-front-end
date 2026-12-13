import { apiRequest } from '@/lib/api/client'
import type {
  CatalogueFiltersResponseDto,
  CatalogueMapResponseDto,
  CatalogueOfferCardDto,
  CatalogueOfferDetailDto,
  CatalogueOfferListDto,
  CatalogueSort,
  DiscoveryLocationDto,
  FavoriteOfferResponseDto,
  HomeCategoriesResponseDto,
} from '@/types/catalogueTypes'
import type {
  DiscoveryLocation,
  DiscoveryOffer,
  DiscoverySection,
  DiscoverySectionId,
} from '@/types/discoveryTypes'
import { tokenStorage } from '@/services/tokenStorage'

const LOCATION_STORAGE_KEY = 'discovery_location'
const LOCATION_CHANGED_EVENT = 'tahedig:location-changed'

type CustomerLocationResponseDto = {
  location_name: string
  latitude?: number
  longitude?: number
}

export type LocationLookupItem = {
  id?: string
  location_name: string
  city: string
  district: string
  address: string
  latitude: number
  longitude: number
}

type LocationSearchResponseDto = {
  items: Array<LocationLookupItem & { id: string }>
}

function readStoredLocation(): Partial<DiscoveryLocation> | undefined {
  const raw = localStorage.getItem(LOCATION_STORAGE_KEY)
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as Partial<DiscoveryLocation>
  } catch {
    localStorage.removeItem(LOCATION_STORAGE_KEY)
    return undefined
  }
}

function validCoordinates(location?: Partial<DiscoveryLocation>): location is DiscoveryLocation {
  return Boolean(
    location &&
      typeof location.latitude === 'number' &&
      Number.isFinite(location.latitude) &&
      location.latitude >= -90 &&
      location.latitude <= 90 &&
      typeof location.longitude === 'number' &&
      Number.isFinite(location.longitude) &&
      location.longitude >= -180 &&
      location.longitude <= 180,
  )
}

function announceLocationChange() {
  window.dispatchEvent(new Event(LOCATION_CHANGED_EVENT))
}

export type CatalogueSearchParams = {
  q?: string
  categoryIds?: number[]
  kind?: string
  priceMin?: number
  priceMax?: number
  pickupFrom?: string
  pickupTo?: string
  pickupTimeFrom?: string
  pickupTimeTo?: string
  excludeAllergens?: string[]
  location?: DiscoveryLocation
  radiusKm?: number
  nearby?: boolean
  sort?: CatalogueSort
  cursor?: string
  limit?: number
}

export type CatalogueMapParams = {
  location: DiscoveryLocation
  categoryIds?: number[]
  kind?: string
  radiusKm?: number
}

export type CatalogueFilters = CatalogueFiltersResponseDto

const sectionTitles: Record<DiscoverySectionId, string> = {
  today: 'فرصت‌های خوشمزه امروز',
  'popular-nearby': 'محبوب‌های اطراف شما',
  'last-chance': 'آخرین فرصت‌های نجات غذا',
}

function mapOffer(
  dto: CatalogueOfferCardDto,
  categoryNamesBySlug: Map<string, string>,
  location?: DiscoveryLocationDto,
): DiscoveryOffer {
  return {
    id: dto.id,
    storeId: dto.store.id,
    merchantName: dto.store.name,
    category: dto.category_name ?? categoryNamesBySlug.get(dto.category_slug ?? '') ?? '',
    distanceKm: dto.distance_m === undefined ? undefined : dto.distance_m / 1000,
    description: dto.title,
    price: dto.price,
    referenceValue: dto.original_price,
    quantityAvailable: dto.quantity_available,
    availabilityBadge: dto.availability_badge,
    pickup: dto.pickup_window,
    pickupStart: dto.pickup_start ?? '',
    imageSrc: dto.image_url,
    isFavorite: dto.is_favorite,
    location,
  }
}

function createCategoryNameMap(categories: CatalogueFilters['categories']) {
  return new Map(categories.map((category) => [category.slug, category.name]))
}

function makeSearchParams(params: CatalogueSearchParams) {
  const search = new URLSearchParams()
  if (params.q?.trim()) search.set('q', params.q.trim())
  if (params.categoryIds?.length) search.set('category', params.categoryIds.join(','))
  if (params.kind) search.set('kind', params.kind)
  if (params.priceMin !== undefined) search.set('price_min', String(params.priceMin))
  if (params.priceMax !== undefined) search.set('price_max', String(params.priceMax))
  if (params.pickupFrom) search.set('pickup_from', params.pickupFrom)
  if (params.pickupTo) search.set('pickup_to', params.pickupTo)
  if (params.pickupTimeFrom) search.set('pickup_time_from', params.pickupTimeFrom)
  if (params.pickupTimeTo) search.set('pickup_time_to', params.pickupTimeTo)
  if (params.excludeAllergens?.length) {
    search.set('exclude_allergens', params.excludeAllergens.join(','))
  }
  if (params.location) {
    search.set('lat', String(params.location.latitude))
    search.set('lng', String(params.location.longitude))
  }
  if (params.radiusKm !== undefined && params.location) {
    search.set('radius_km', String(params.radiusKm))
  }
  if (params.nearby !== undefined) search.set('nearby', String(params.nearby))
  if (params.sort) search.set('sort', params.sort)
  if (params.cursor) search.set('cursor', params.cursor)
  search.set('limit', String(params.limit ?? 50))
  return search
}

async function getAllOfferPages(path: string, query: URLSearchParams, signal?: AbortSignal) {
  const items: CatalogueOfferCardDto[] = []
  const seenCursors = new Set<string>()
  let cursor: string | undefined

  do {
    const pageQuery = new URLSearchParams(query)
    if (cursor) pageQuery.set('cursor', cursor)
    const page = await apiRequest<CatalogueOfferListDto>(`${path}?${pageQuery}`, { signal })
    items.push(...page.items)

    const nextCursor = page.has_more ? page.next_cursor : undefined
    if (!nextCursor || seenCursors.has(nextCursor)) break
    seenCursors.add(nextCursor)
    cursor = nextCursor
  } while (cursor)

  return items
}

function mapOfferList(
  response: CatalogueOfferListDto,
  categories: CatalogueFilters['categories'] = [],
): DiscoveryOffer[] {
  const categoryNames = createCategoryNameMap(categories)
  return response.items.map((offer) => mapOffer(offer, categoryNames))
}

export const catalogueService = {
  getOffer(id: string, signal?: AbortSignal) {
    return apiRequest<CatalogueOfferDetailDto>(`/offers/${encodeURIComponent(id)}`, { signal })
  },

  getLocation(): DiscoveryLocation | undefined {
    const location = readStoredLocation()
    if (!validCoordinates(location)) return undefined
    return {
      latitude: location.latitude,
      longitude: location.longitude,
      label: typeof location.label === 'string' ? location.label : undefined,
    }
  },

  getLocationLabel(): string {
    const label = readStoredLocation()?.label
    return typeof label === 'string' && label.trim() ? label.trim() : ''
  },

  saveLocation(location: DiscoveryLocation, label?: string) {
    const currentLabel = this.getLocationLabel()
    localStorage.setItem(
      LOCATION_STORAGE_KEY,
      JSON.stringify({
        latitude: location.latitude,
        longitude: location.longitude,
        label: label?.trim() || location.label?.trim() || currentLabel || undefined,
      }),
    )
    announceLocationChange()
  },

  clearLocation() {
    localStorage.removeItem(LOCATION_STORAGE_KEY)
    announceLocationChange()
  },

  onLocationChange(listener: () => void) {
    window.addEventListener(LOCATION_CHANGED_EVENT, listener)
    return () => window.removeEventListener(LOCATION_CHANGED_EVENT, listener)
  },

  async syncLocationFromAccount() {
    const currentLocation = this.getLocation()
    const currentLabel = this.getLocationLabel()
    if (currentLocation && (!currentLabel || currentLabel === 'موقعیت فعلی')) {
      const resolved = await this.reverseGeocodeLocation(currentLocation)
      this.saveLocation(currentLocation, resolved.location_name)
      return
    }
    if (currentLocation && currentLabel) return
    if (!tokenStorage.getToken()) return
    const response = await apiRequest<CustomerLocationResponseDto>('/customer/location')
    if (response.latitude === undefined || response.longitude === undefined) return
    this.saveLocation(
      { latitude: response.latitude, longitude: response.longitude },
      response.location_name,
    )
  },

  async savePreferredLocation(location: DiscoveryLocation, label: string) {
    this.saveLocation(location, label)
    if (!tokenStorage.getToken()) return
    await apiRequest<CustomerLocationResponseDto>('/customer/location', {
      method: 'PUT',
      body: JSON.stringify({
        location_name: label,
        latitude: location.latitude,
        longitude: location.longitude,
      }),
    })
  },

  reverseGeocodeLocation(location: DiscoveryLocation, signal?: AbortSignal) {
    const query = new URLSearchParams({
      lat: String(location.latitude),
      lng: String(location.longitude),
    })
    return apiRequest<LocationLookupItem>(`/locations/reverse-geocode?${query}`, { signal })
  },

  async searchLocations(query: string, signal?: AbortSignal) {
    const params = new URLSearchParams({ q: query.trim(), limit: '10' })
    const response = await apiRequest<LocationSearchResponseDto>(`/locations/search?${params}`, {
      signal,
    })
    return response.items
  },

  async getHomeCategories() {
    const response = await apiRequest<HomeCategoriesResponseDto>('/home/categories')
    return response.items
  },

  getFilters(signal?: AbortSignal) {
    return apiRequest<CatalogueFilters>('/offers/filters', { signal })
  },

  async getHomeSections(location?: DiscoveryLocation): Promise<DiscoverySection[]> {
    const query = new URLSearchParams({ limit: '30' })
    if (location) {
      query.set('lat', String(location.latitude))
      query.set('lng', String(location.longitude))
    }
    const [today, popularNearby, lastChance] = await Promise.all([
      apiRequest<CatalogueOfferListDto>(`/home/today?${query}`),
      apiRequest<CatalogueOfferListDto>(`/home/popular-nearby?${query}`),
      apiRequest<CatalogueOfferListDto>(`/home/last-chance?${query}`),
    ])
    const sections = [
      ['today', today],
      ['popular-nearby', popularNearby],
      ['last-chance', lastChance],
    ] as const
    return sections.map(([id, response]) => ({
      id,
      title: sectionTitles[id],
      offers: mapOfferList(response),
    }))
  },

  async getHomeCollection(
    id: 'today' | 'popular-nearby' | 'last-chance',
    location?: DiscoveryLocation,
    radiusKm?: number,
  ) {
    const query = new URLSearchParams({ limit: '30' })
    if (location) {
      query.set('lat', String(location.latitude))
      query.set('lng', String(location.longitude))
    }
    if (location && radiusKm !== undefined) query.set('radius_km', String(radiusKm))
    const items = await getAllOfferPages(`/home/${id}`, query)
    return mapOfferList({ items, has_more: false })
  },

  async search(
    params: CatalogueSearchParams,
    categories: CatalogueFilters['categories'] = [],
    signal?: AbortSignal,
  ) {
    const query = makeSearchParams(params)
    const items = await getAllOfferPages('/offers', query, signal)
    return mapOfferList({ items, has_more: false }, categories)
  },

  async searchPage(
    params: CatalogueSearchParams,
    categories: CatalogueFilters['categories'] = [],
    signal?: AbortSignal,
  ): Promise<{
    items: DiscoveryOffer[]
    totalCount?: number
    hasMore: boolean
    nextCursor?: string
  }> {
    const query = makeSearchParams(params)
    const page = await apiRequest<CatalogueOfferListDto>(`/offers?${query}`, { signal })
    return {
      items: mapOfferList(page, categories),
      totalCount: page.total_count,
      hasMore: page.has_more,
      nextCursor: page.next_cursor,
    }
  },

  async getFavorites(location?: DiscoveryLocation) {
    const query = new URLSearchParams({ limit: '50' })
    if (location) {
      query.set('lat', String(location.latitude))
      query.set('lng', String(location.longitude))
    }
    const items = await getAllOfferPages('/favorites/offers', query)
    return mapOfferList({ items, has_more: false })
  },

  async getStoreOffers(
    id: string,
    location?: DiscoveryLocation,
    options?: { q?: string; sort?: CatalogueSort; cursor?: string; signal?: AbortSignal },
  ) {
    const query = new URLSearchParams({
      limit: '50',
    })
    if (options?.q?.trim()) query.set('q', options.q.trim())
    if (options?.sort) query.set('sort', options.sort)
    else if (!options?.q?.trim()) query.set('sort', location ? 'nearest' : 'newest')
    if (options?.cursor) query.set('cursor', options.cursor)
    if (location) {
      query.set('lat', String(location.latitude))
      query.set('lng', String(location.longitude))
    }
    const items = await getAllOfferPages(
      `/stores/${encodeURIComponent(id)}/offers`,
      query,
      options?.signal,
    )
    return mapOfferList({ items, has_more: false })
  },

  async getMapOffers(params: CatalogueMapParams, categories: CatalogueFilters['categories'] = []) {
    const query = new URLSearchParams({
      lat: String(params.location.latitude),
      lng: String(params.location.longitude),
      limit: '300',
    })
    if (params.categoryIds?.length) query.set('category', params.categoryIds.join(','))
    if (params.kind) query.set('kind', params.kind)
    if (params.radiusKm !== undefined) query.set('radius_km', String(params.radiusKm))
    const response = await apiRequest<CatalogueMapResponseDto>(`/offers/map?${query}`)
    const namesBySlug = createCategoryNameMap(categories)
    return {
      center: response.center,
      radiusKm: response.radius_km,
      offers: response.items.map((offer) =>
        mapOffer(
          {
            ...offer,
            availability_badge: '',
            pickup_start: '',
            pickup_end: '',
          },
          namesBySlug,
          offer.location,
        ),
      ),
    }
  },

  setFavorite(id: string, favorite: boolean) {
    const path = `/favorites/offers/${encodeURIComponent(id)}`
    return favorite
      ? apiRequest<FavoriteOfferResponseDto>(path, { method: 'PUT' })
      : apiRequest<null>(path, { method: 'DELETE' })
  },
}
