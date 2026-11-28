import { apiRequest } from '@/lib/api/client'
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

const storePath = (id: string) => `/admin/stores/${encodeURIComponent(id)}`

export const adminManagedStoresApi = {
  list,
  get(id: string): Promise<Vendor> {
    return apiRequest<AdminManagedStoreDto>(storePath(id)).then(toVendor)
  },
  update(id: string, payload: AdminManagedStoreUpdateDto): Promise<Vendor> {
    return apiRequest<AdminManagedStoreDto>(storePath(id), {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }).then(toVendor)
  },
}
