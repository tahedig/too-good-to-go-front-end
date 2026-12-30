import { apiRequest } from '@/lib/api/client'
import { formatAdminDateRange, formatPickupWindow } from '@/features/admin/utils/adminFormat'
import type {
  Vendor,
  VendorListQuery,
  VendorListResponse,
  VendorStatus,
} from '@/features/vendor-approval/types'

type AdminStoreLocationDto = {
  latitude: number
  longitude: number
  city: string
  district?: string | null
  address_line: string
}

type AdminStoreWorkingHourDto = {
  day_of_week: number
  day_name?: string
  day_name_fa?: string
  open_time: string | null
  close_time: string | null
  is_closed: boolean
}

type AdminStoreImageDto = {
  id: string
  url: string
  is_primary: boolean
  sort_order: number
}

export type AdminManagedStoreDto = {
  id: string
  name: string
  owner_name: string
  category: string
  category_id?: number | null
  category_name: string
  phone: string
  biography: string
  pickup_instructions: string
  city: string
  district?: string | null
  address_line: string
  location: AdminStoreLocationDto
  image_url?: string | null
  logo_url?: string | null
  cover_image_url?: string | null
  status: string
  is_active: boolean
  vendor_status: string
  approval_status: string
  accepts_orders: boolean
  active_products_count: number
  rating_avg: number
  rating_count: number
  trust_score: number
  meals_saved: number
  working_hours: AdminStoreWorkingHourDto[]
  images: AdminStoreImageDto[]
  created_at: string
  updated_at: string
}

type AdminManagedStoreListDto = {
  items: AdminManagedStoreDto[]
  total: number
  has_more: boolean
  next_cursor: string | null
}

export type AdminManagedStoreUpdateDto = Partial<{
  name: string
  biography: string
  pickup_instructions: string
  phone: string
  city: string
  district: string | null
  address_line: string
  category_id: number
  location: Pick<AdminStoreLocationDto, 'latitude' | 'longitude'>
  logo_url: string | null
  cover_image_url: string | null
  working_hours: AdminStoreWorkingHourDto[]
  images: AdminStoreImageDto[]
  accepts_orders: boolean
}>

export type AdminStoreWorkingHour = {
  dayOfWeek: number
  dayName: string
  openTime: string | null
  closeTime: string | null
  isClosed: boolean
}

export type AdminManagedStore = {
  id: string
  name: string
  ownerName: string
  category: string
  categoryId: number | null
  phone: string
  biography: string
  pickupInstructions: string
  city: string
  district: string | null
  addressLine: string
  location: {
    latitude: number
    longitude: number
    city: string
    district?: string | null
    addressLine: string
  }
  imageUrl: string | null
  status: string
  isActive: boolean
  vendorStatus: string
  acceptsOrders: boolean
  activeProductsCount: number
  ratingAvg: number
  ratingCount: number
  trustScore: number
  mealsSaved: number
  workingHours: AdminStoreWorkingHour[]
  createdAt: string
  updatedAt: string
}

export type AdminManagedStoreListResult = {
  items: AdminManagedStore[]
  total: number
  page: number
  pageSize: number
}

export type AdminStoreSubscription = {
  planName: string
  commissionRate: number | null
  periodLabel: string
  remainingDays: number | null
  status: string
  upgradeRequest: string | null
}

export type AdminStoreOrderItem = {
  id: string
  customerName: string
  quantity: number
  totalAmount: number
  status: string
  createdAt: string
}

export type AdminStoreOfferItem = {
  id: string
  title: string
  storeName: string
  ownerName: string
  category: string
  price: number
  originalPrice: number | null
  quantityAvailable: number
  imageUrl: string | null
  isActive: boolean
  status: string
  pickupWindow: string
  description: string
}

const DAY_NAMES_FA: Record<number, string> = {
  0: 'یکشنبه',
  1: 'دوشنبه',
  2: 'سه‌شنبه',
  3: 'چهارشنبه',
  4: 'پنج‌شنبه',
  5: 'جمعه',
  6: 'شنبه',
}

function toManagedStore(dto: AdminManagedStoreDto): AdminManagedStore {
  const isActive =
    typeof dto.is_active === 'boolean'
      ? dto.is_active
      : dto.status === 'active' || dto.vendor_status === 'approved'
  return {
    id: dto.id,
    name: dto.name,
    ownerName: dto.owner_name,
    category: dto.category_name || dto.category,
    categoryId: dto.category_id ?? null,
    phone: dto.phone,
    biography: dto.biography || '',
    pickupInstructions: dto.pickup_instructions || '',
    city: dto.city || dto.location?.city || '',
    district: dto.district ?? dto.location?.district ?? null,
    addressLine: dto.address_line || dto.location?.address_line || dto.city || '',
    location: {
      latitude: dto.location?.latitude ?? 0,
      longitude: dto.location?.longitude ?? 0,
      city: dto.location?.city || dto.city || '',
      district: dto.location?.district ?? dto.district ?? null,
      addressLine: dto.location?.address_line || dto.address_line || '',
    },
    imageUrl: dto.image_url ?? dto.cover_image_url ?? dto.logo_url ?? null,
    status: dto.status || (isActive ? 'active' : 'inactive'),
    isActive,
    vendorStatus: dto.vendor_status || dto.approval_status || 'approved',
    acceptsOrders: Boolean(dto.accepts_orders),
    activeProductsCount: dto.active_products_count ?? 0,
    ratingAvg: dto.rating_avg ?? 0,
    ratingCount: dto.rating_count ?? 0,
    trustScore: dto.trust_score ?? 0,
    mealsSaved: dto.meals_saved ?? 0,
    workingHours: (dto.working_hours ?? []).map((wh) => ({
      dayOfWeek: wh.day_of_week,
      dayName: wh.day_name_fa || wh.day_name || DAY_NAMES_FA[wh.day_of_week] || '',
      openTime: wh.open_time,
      closeTime: wh.close_time,
      isClosed: wh.is_closed,
    })),
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  }
}

const VENDOR_STATUSES: VendorStatus[] = ['pending', 'approved', 'rejected', 'suspended']

function toVendorStatus(dto: AdminManagedStoreDto): VendorStatus {
  const value = dto.vendor_status || dto.approval_status || dto.status
  return VENDOR_STATUSES.includes(value as VendorStatus) ? (value as VendorStatus) : 'approved'
}

function toVendor(dto: AdminManagedStoreDto): Vendor {
  return {
    id: dto.id,
    storeName: dto.name,
    ownerName: dto.owner_name,
    category: dto.category_name || dto.category,
    address: dto.address_line || dto.location?.address_line || dto.city,
    phone: dto.phone,
    email: null,
    description: dto.biography || null,
    imageUrl: dto.image_url ?? dto.cover_image_url ?? dto.logo_url ?? null,
    submittedAt: dto.created_at,
    status: toVendorStatus(dto),
    statusUpdatedAt: dto.updated_at,
    decision: null,
  }
}

function listPath(query: VendorListQuery, cursor?: string): string {
  const params = new URLSearchParams({ limit: String(query.pageSize ?? 20) })
  if (query.search?.trim()) params.set('search', query.search.trim())
  if (query.statuses?.length === 1) params.set('status', query.statuses[0])
  if (cursor) params.set('cursor', cursor)
  return `/admin/stores?${params}`
}

async function list(query: VendorListQuery): Promise<VendorListResponse> {
  const targetPage = Math.max(1, query.page ?? 1)
  let cursor: string | undefined
  let dto: AdminManagedStoreListDto | undefined

  // The backend uses opaque cursors while the existing UI uses page buttons.
  // Walk the cursor chain so bookmarked page URLs still load the correct page.
  for (let page = 1; page <= targetPage; page += 1) {
    dto = await apiRequest<AdminManagedStoreListDto>(listPath(query, cursor))
    if (page < targetPage) {
      if (!dto.has_more || !dto.next_cursor) {
        return {
          items: [],
          total: dto.total,
          page: targetPage,
          pageSize: query.pageSize ?? 20,
          counts: { pending: 0, approved: 0, rejected: 0, suspended: 0 },
        }
      }
      cursor = dto.next_cursor
    }
  }

  const counts: Record<VendorStatus, number> = {
    pending: 0,
    approved: 0,
    rejected: 0,
    suspended: 0,
  }
  if (query.statuses?.length === 1 && dto) counts[query.statuses[0]] = dto.total

  return {
    items: (dto?.items ?? []).map(toVendor),
    total: dto?.total ?? 0,
    page: targetPage,
    pageSize: query.pageSize ?? 20,
    counts,
  }
}

type RawSubscriptionDto = Record<string, unknown>
type RawOrdersListDto = { items?: Record<string, unknown>[]; total?: number } | Record<string, unknown>[]
type RawOffersListDto = { items?: Record<string, unknown>[]; total?: number } | Record<string, unknown>[]

function normalizeSubscription(raw: RawSubscriptionDto): AdminStoreSubscription {
  const planName =
    (typeof raw.plan_name === 'string' && raw.plan_name) ||
    (typeof raw.planName === 'string' && raw.planName) ||
    (typeof raw.current_plan === 'string' && raw.current_plan) ||
    'پایه'
  const commissionRaw = raw.commission_rate ?? raw.commissionRate ?? raw.commission_percent
  const commissionRate = typeof commissionRaw === 'number' ? commissionRaw : null
  const start = typeof raw.period_start === 'string' ? raw.period_start : ''
  const end = typeof raw.period_end === 'string' ? raw.period_end : ''
  const periodLabel =
    (typeof raw.period_label === 'string' && raw.period_label) ||
    formatAdminDateRange(start, end)
  const remainingRaw = raw.remaining_days ?? raw.days_remaining ?? raw.remainingDays
  const remainingDays = typeof remainingRaw === 'number' ? remainingRaw : null
  const status = (typeof raw.status === 'string' && raw.status) || 'active'
  const upgradeRequest =
    (typeof raw.upgrade_request_plan === 'string' && raw.upgrade_request_plan) ||
    (typeof raw.requested_plan_name === 'string' && raw.requested_plan_name) ||
    null

  return { planName, commissionRate, periodLabel, remainingDays, status, upgradeRequest }
}

function normalizeOffer(raw: Record<string, unknown>): AdminStoreOfferItem {
  const status = typeof raw.status === 'string' ? raw.status : 'active'
  const isActive =
    typeof raw.is_active === 'boolean' ? raw.is_active : status === 'active' || status === 'published'
  const pickupStart = typeof raw.pickup_start === 'string' ? raw.pickup_start : ''
  const pickupEnd = typeof raw.pickup_end === 'string' ? raw.pickup_end : ''
  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? raw.name ?? 'بسته غافلگیری'),
    storeName: String(raw.store_name ?? ''),
    ownerName: String(raw.owner_name ?? ''),
    category: String(raw.category_name ?? raw.category ?? ''),
    price: Number(raw.discount_price ?? raw.price ?? raw.discounted_price ?? 0),
    originalPrice:
      typeof raw.original_price === 'number' ? raw.original_price : null,
    quantityAvailable: Number(raw.quantity_available ?? raw.stock ?? raw.quantity ?? 0),
    imageUrl: typeof raw.image_url === 'string' ? raw.image_url : null,
    isActive,
    status,
    pickupWindow: formatPickupWindow(
      pickupStart,
      pickupEnd,
      typeof raw.pickup_window === 'string' ? raw.pickup_window : null,
    ),
    description: typeof raw.description === 'string' ? raw.description : '',
  }
}

function normalizeOrder(raw: Record<string, unknown>): AdminStoreOrderItem {
  return {
    id: String(raw.id ?? ''),
    customerName: String(raw.customer_name ?? raw.buyer_name ?? 'مشتری'),
    quantity: Number(raw.quantity ?? 1),
    totalAmount: Number(raw.total_amount ?? raw.final_amount ?? raw.amount ?? 0),
    status: String(raw.status ?? 'pending'),
    createdAt: String(raw.created_at ?? ''),
  }
}

async function listStores(params: {
  status?: 'all' | 'active' | 'inactive'
  search?: string
  page?: number
  pageSize?: number
}): Promise<AdminManagedStoreListResult> {
  const pageSize = params.pageSize ?? 20
  const targetPage = Math.max(1, params.page ?? 1)
  let cursor: string | undefined
  let dto: AdminManagedStoreListDto | undefined

  for (let page = 1; page <= targetPage; page += 1) {
    const query = new URLSearchParams({ limit: String(pageSize) })
    if (params.search?.trim()) query.set('search', params.search.trim())
    // Backend GET /admin/stores uses `accepts_orders` for active/inactive toggle
    // and reserves `status` for approval status (pending|approved|rejected|suspended).
    if (params.status === 'active') query.set('accepts_orders', 'true')
    if (params.status === 'inactive') query.set('accepts_orders', 'false')
    if (cursor) query.set('cursor', cursor)

    dto = await apiRequest<AdminManagedStoreListDto>(`/admin/stores?${query}`)
    if (page < targetPage) {
      if (!dto.has_more || !dto.next_cursor) {
        return { items: [], total: dto.total, page: targetPage, pageSize }
      }
      cursor = dto.next_cursor
    }
  }

  return {
    items: (dto?.items ?? []).map(toManagedStore),
    total: dto?.total ?? 0,
    page: targetPage,
    pageSize,
  }
}

const storePath = (id: string) => `/admin/stores/${encodeURIComponent(id)}`

export const adminManagedStoresApi = {
  list,
  listStores,
  get(id: string): Promise<Vendor> {
    return apiRequest<AdminManagedStoreDto>(storePath(id)).then(toVendor)
  },
  getStore(id: string): Promise<AdminManagedStore> {
    return apiRequest<AdminManagedStoreDto>(storePath(id)).then(toManagedStore)
  },
  update(id: string, payload: AdminManagedStoreUpdateDto): Promise<Vendor> {
    return apiRequest<AdminManagedStoreDto>(storePath(id), {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }).then(toVendor)
  },
  updateStore(id: string, payload: AdminManagedStoreUpdateDto): Promise<AdminManagedStore> {
    return apiRequest<AdminManagedStoreDto>(storePath(id), {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }).then(toManagedStore)
  },
  updateStatus(id: string, isActive: boolean): Promise<AdminManagedStore> {
    return apiRequest<AdminManagedStoreDto>(`${storePath(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    }).then(toManagedStore)
  },
  async getSubscription(id: string): Promise<AdminStoreSubscription> {
    const raw = await apiRequest<RawSubscriptionDto>(`${storePath(id)}/subscription`)
    return normalizeSubscription(raw ?? {})
  },
  async getOrders(id: string): Promise<AdminStoreOrderItem[]> {
    const raw = await apiRequest<RawOrdersListDto>(`${storePath(id)}/orders`)
    const items = Array.isArray(raw) ? raw : (raw?.items ?? [])
    return items.map(normalizeOrder)
  },
  async getOffers(id: string): Promise<AdminStoreOfferItem[]> {
    const raw = await apiRequest<RawOffersListDto>(`${storePath(id)}/offers`)
    const items = Array.isArray(raw) ? raw : (raw?.items ?? [])
    return items.map(normalizeOffer)
  },
  async getOffer(offerId: string): Promise<AdminStoreOfferItem> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/offers/${encodeURIComponent(offerId)}`,
    )
    return normalizeOffer(raw ?? {})
  },
  async updateOfferStatus(offerId: string, isActive: boolean): Promise<AdminStoreOfferItem> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/offers/${encodeURIComponent(offerId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ is_active: isActive }),
      },
    )
    return normalizeOffer(raw ?? {})
  },
}
