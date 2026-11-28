import { ApiError, apiRequest } from '@/lib/api/client'

export type AdminStore = {
  id: string
  name: string
  owner_name: string
  category: string
  phone: string
  image_url?: string
  is_active: boolean
  created_at: string
  location: {
    latitude: number
    longitude: number
    city: string
    district?: string
    address_line: string
  }
  working_hours: AdminStoreWorkingHour[]
}

export type AdminStoreWorkingHour = {
  day_of_week: number
  open_time?: string
  close_time?: string
  is_closed: boolean
}

type SubscriptionStatus = 'active' | 'pending_review' | 'expired' | 'rejected' | 'cancelled'

export type AdminStoreSubscription = {
  status: SubscriptionStatus
  current_plan: string
  commission_rate: number
  period_start?: string
  period_end?: string
  remaining_days: number
  upgrade_request?: string
}

export type AdminStoreOffer = {
  id: string
  store_name: string
  owner_name: string
  category: string
  title: string
  description: string
  image_url?: string
  original_price: number
  discount_price: number
  quantity_total: number
  quantity_available: number
  is_active: boolean
  pickup_start: string
  pickup_end: string
}

export type AdminStoreOrder = {
  id: string
  customer_name: string
  quantity: number
  total_amount: number
  status: string
}

export type AdminStoreOrderPage = {
  items: AdminStoreOrder[]
  total: number
  page: number
  page_size: number
}

const storePath = (id: string) => `/admin/stores/${encodeURIComponent(id)}`
const offerPath = (id: string) => `/admin/offers/${encodeURIComponent(id)}`

function updateStatus<T>(path: string, active: boolean) {
  return apiRequest<T>(`${path}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: active }),
  })
}

export const adminStoreApi = {
  getStore: (id: string, signal?: AbortSignal) => apiRequest<AdminStore>(storePath(id), { signal }),

  updateStoreStatus: (id: string, active: boolean) =>
    updateStatus<AdminStore>(storePath(id), active),

  async getSubscription(id: string, signal?: AbortSignal) {
    try {
      return await apiRequest<AdminStoreSubscription>(`${storePath(id)}/subscription`, { signal })
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  },

  async getOffers(id: string, signal?: AbortSignal) {
    const response = await apiRequest<{ items: AdminStoreOffer[] }>(`${storePath(id)}/offers`, {
      signal,
    })
    return response.items
  },

  getOffer: (id: string, signal?: AbortSignal) =>
    apiRequest<AdminStoreOffer>(offerPath(id), { signal }),

  updateOfferStatus: (id: string, active: boolean) =>
    updateStatus<AdminStoreOffer>(offerPath(id), active),

  getOrders(
    id: string,
    {
      page,
      pageSize,
      activeOnly = false,
    }: { page: number; pageSize: number; activeOnly?: boolean },
    signal?: AbortSignal,
  ) {
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) })
    if (activeOnly) params.set('status', 'active')
    return apiRequest<AdminStoreOrderPage>(`${storePath(id)}/orders?${params}`, { signal })
  },
}
