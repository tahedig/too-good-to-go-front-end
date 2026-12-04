export type CatalogueStoreRefDto = {
  id: string
  name: string
  logo_url?: string
}

export type CatalogueOfferCardDto = {
  id: string
  title: string
  image_url?: string
  price: number
  original_price: number
  discount_percent: number
  currency: string
  quantity_available: number
  availability_badge: string
  pickup_start: string
  pickup_end: string
  pickup_window: string
  category_slug?: string
  category_name?: string
  distance_m?: number
  distance_text?: string
  store: CatalogueStoreRefDto
  is_favorite: boolean
}

export type CatalogueOfferDetailDto = Omit<CatalogueOfferCardDto, 'image_url' | 'store'> & {
  description: string
  image_url?: string | null
  cancellation_deadline: string
  allergens: Array<{ value: string; label: string }>
  allergens_declared: boolean
  store: CatalogueStoreRefDto & {
    address: string
    pickup_instructions?: string
    location: DiscoveryLocationDto
  }
}

export type CatalogueOfferListDto = {
  items: CatalogueOfferCardDto[]
  total_count?: number
  has_more: boolean
  next_cursor?: string
}

export type HomeCategoryDto = {
  id: number
  slug: string
  name: string
  kind: string
}

export type HomeCategoriesResponseDto = {
  items: HomeCategoryDto[]
}

export type FilterOptionDto = {
  value: string
  label: string
}

export type CatalogueSort = 'relevance' | 'nearest' | 'price_asc' | 'price_desc' | 'newest'

export type CatalogueFiltersResponseDto = {
  kinds: FilterOptionDto[]
  categories: HomeCategoryDto[]
  allergens: FilterOptionDto[]
  price: {
    min: number
    max: number
  }
  sort_options: Array<FilterOptionDto & { value: CatalogueSort }>
  offer_count: number
  nearby_radius_km: number
  pickup_time: {
    min: string
    max: string
    step_minutes: number
  }
  pickup_day_range: {
    min_days_ahead: number
    max_days_ahead: number
  }
  timezone: string
}

export type DiscoveryLocationDto = {
  latitude: number
  longitude: number
}

export type CatalogueMapOfferDto = Omit<
  CatalogueOfferCardDto,
  'availability_badge' | 'pickup_start' | 'pickup_end' | 'category_name'
> & {
  location: DiscoveryLocationDto
}

export type CatalogueMapResponseDto = {
  center: DiscoveryLocationDto
  radius_km: number
  items: CatalogueMapOfferDto[]
}

export type FavoriteOfferResponseDto = {
  offer_id: string
  is_favorite: boolean
}
