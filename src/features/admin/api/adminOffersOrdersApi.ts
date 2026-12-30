import { apiRequest } from '@/lib/api/client'
import {
  buildAdminQuery,
  formatAdminDate,
  formatAdminDateTime,
  formatPickupWindow,
} from '@/features/admin/utils/adminFormat'
export { getOrderStatusMeta } from '@/features/admin/utils/adminLabels'

export type AdminOfferItem = {
  id: string
  storeId: string
  title: string
  storeName: string
  ownerName: string
  category: string
  originalPrice: number | null
  price: number
  quantityAvailable: number
  reservedCount: number
  pickupDate: string
  pickupWindow: string
  cancelDeadline: string
  address: string
  allergens: string
  imageUrl: string | null
  isActive: boolean
  status: string
}

export type AdminOfferListSummary = {
  total: number
  activeOffers: number
  availablePacks: number
  reservedPacks: number
}

export type AdminOfferListResult = {
  items: AdminOfferItem[]
  total: number
  page: number
  limit: number
  summary: AdminOfferListSummary
}

export type AdminOrderSummaryItem = {
  id: string
  storeId: string
  storeName: string
  customerId: string
  customerName: string
  quantity: number
  totalAmount: number
  status: string
  createdAt: string
}

export type AdminOrderListSummary = {
  total: number
  activeReservations: number
  reservedPacks: number
  totalValue: number
  deliveredToday: number
}

export type AdminOrderListResult = {
  items: AdminOrderSummaryItem[]
  total: number
  page: number
  limit: number
  summary: AdminOrderListSummary
}

export type AdminOrderDetail = {
  id: string
  status: string
  offerId: string
  offerTitle: string
  quantity: number
  storeId: string
  storeName: string
  vendorId: string
  vendorName: string
  vendorOwnerName: string
  items: {
    offerId: string
    title: string
    quantity: number
    unitPrice: number
    unitOriginalPrice: number | null
  }[]
  unitPrice: number
  originalTotal: number
  finalTotal: number
  paymentStatus: string | null
  deliveryStatus: string
  cancelDeadline: string
  customerId: string
  customerName: string
  createdAt: string
}

export type AdminCategoryItem = {
  id: number
  slug: string
  name: string
  kind: string
}

function normalizeOffer(raw: Record<string, unknown>): AdminOfferItem {
  const status = typeof raw.status === 'string' ? raw.status : 'active'
  const isActive =
    typeof raw.is_active === 'boolean' ? raw.is_active : status === 'active' || status === 'published'
  const pickupStart = typeof raw.pickup_start === 'string' ? raw.pickup_start : ''
  const pickupEnd = typeof raw.pickup_end === 'string' ? raw.pickup_end : ''
  const pickupWindow = formatPickupWindow(
    pickupStart,
    pickupEnd,
    typeof raw.pickup_window === 'string' ? raw.pickup_window : null,
  )

  const rawDate =
    typeof raw.pickup_date === 'string' && raw.pickup_date
      ? raw.pickup_date
      : pickupStart || (typeof raw.created_at === 'string' ? raw.created_at : '')
  const rawCancelDeadline = typeof raw.cancel_deadline === 'string' ? raw.cancel_deadline : null

  return {
    id: String(raw.id ?? ''),
    storeId: String(raw.store_id ?? ''),
    title: String(raw.title ?? raw.name ?? 'بسته غافلگیری'),
    storeName: String(raw.store_name ?? '—'),
    ownerName: String(raw.owner_name ?? raw.vendor_owner_name ?? '—'),
    category: String(raw.category_name ?? raw.category ?? '—'),
    originalPrice: typeof raw.original_price === 'number' ? raw.original_price : null,
    price: Number(raw.discount_price ?? raw.price ?? raw.discounted_price ?? 0),
    quantityAvailable: Number(raw.quantity_available ?? raw.stock ?? raw.quantity ?? 0),
    reservedCount: Number(raw.reserved_count ?? 0),
    pickupDate: formatAdminDate(rawDate),
    pickupWindow,
    cancelDeadline: formatAdminDateTime(rawCancelDeadline),
    address: typeof raw.address === 'string' && raw.address.trim() ? raw.address : '—',
    allergens: typeof raw.allergens === 'string' && raw.allergens.trim() ? raw.allergens : 'نامشخص',
    imageUrl: typeof raw.image_url === 'string' ? raw.image_url : null,
    isActive,
    status,
  }
}

export function normalizeOrderSummary(raw: Record<string, unknown>): AdminOrderSummaryItem {
  return {
    id: String(raw.id ?? ''),
    storeId: String(raw.store_id ?? ''),
    storeName: String(raw.store_name ?? '—'),
    customerId: String(raw.customer_id ?? ''),
    customerName: String(raw.customer_name ?? 'مشتری'),
    quantity: Number(raw.quantity ?? 1),
    totalAmount: Number(raw.total_amount ?? raw.final_total ?? 0),
    status: String(raw.status ?? 'pending_payment'),
    createdAt: String(raw.created_at ?? ''),
  }
}

export function normalizeOrderListResponse(
  raw: Record<string, unknown>,
  fallbackPage = 1,
  fallbackLimit = 20,
): AdminOrderListResult {
  const items = Array.isArray(raw.items)
    ? raw.items.map((item) => normalizeOrderSummary((item ?? {}) as Record<string, unknown>))
    : []
  const summary = (raw.summary ?? {}) as Record<string, unknown>
  return {
    items,
    total: Number(raw.total ?? items.length),
    page: Number(raw.page ?? fallbackPage),
    limit: Number(raw.limit ?? fallbackLimit),
    summary: {
      total: Number(summary.total ?? raw.total ?? items.length),
      activeReservations: Number(summary.active_reservations ?? summary.active ?? 0),
      reservedPacks: Number(summary.reserved_packs ?? 0),
      totalValue: Number(summary.total_value ?? 0),
      deliveredToday: Number(summary.delivered_today ?? 0),
    },
  }
}

export const adminOffersOrdersApi = {
  async listOffers(
    params: { search?: string; status?: string; category?: string; page?: number; limit?: number } = {},
  ): Promise<AdminOfferListResult> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/offers${buildAdminQuery({
        search: params.search,
        status: params.status === 'all' ? undefined : params.status,
        category: params.category === 'all' ? undefined : params.category,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      })}`,
    )
    const items = Array.isArray(raw?.items)
      ? raw.items.map((item) => normalizeOffer((item ?? {}) as Record<string, unknown>))
      : []
    const summary = (raw?.summary ?? {}) as Record<string, unknown>
    return {
      items,
      total: Number(raw?.total ?? items.length),
      page: Number(raw?.page ?? params.page ?? 1),
      limit: Number(raw?.limit ?? params.limit ?? 20),
      summary: {
        total: Number(summary.total ?? raw?.total ?? items.length),
        activeOffers: Number(summary.active_offers ?? summary.active ?? 0),
        availablePacks: Number(summary.available_packs ?? 0),
        reservedPacks: Number(summary.reserved_packs ?? 0),
      },
    }
  },

  async getOffer(offerId: string): Promise<AdminOfferItem> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/offers/${encodeURIComponent(offerId)}`,
    )
    return normalizeOffer(raw ?? {})
  },

  async updateOfferStatus(offerId: string, isActive: boolean): Promise<AdminOfferItem> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/offers/${encodeURIComponent(offerId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ is_active: isActive }),
      },
    )
    return normalizeOffer(raw ?? {})
  },

  async listOrders(
    params: {
      search?: string
      status?: string
      store_id?: string
      vendor_id?: string
      date?: string
      page?: number
      limit?: number
    } = {},
  ): Promise<AdminOrderListResult> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/orders${buildAdminQuery({
        search: params.search,
        status: params.status === 'all' ? undefined : params.status,
        store_id: params.store_id === 'all' ? undefined : params.store_id,
        vendor_id: params.vendor_id === 'all' ? undefined : params.vendor_id,
        date: params.date === 'all' ? undefined : params.date,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      })}`,
    )
    return normalizeOrderListResponse(raw ?? {}, params.page ?? 1, params.limit ?? 20)
  },

  async listCategories(): Promise<AdminCategoryItem[]> {
    const raw = await apiRequest<{ items?: Record<string, unknown>[] }>('/home/categories')
    const items = Array.isArray(raw?.items) ? raw.items : []
    return items
      .map((item) => ({
        id: Number(item.id ?? 0),
        slug: String(item.slug ?? ''),
        name: String(item.name_fa ?? item.name ?? ''),
        kind: String(item.kind ?? ''),
      }))
      .filter((item) => item.name)
  },

  async getOrder(orderId: string): Promise<AdminOrderDetail> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/orders/${encodeURIComponent(orderId)}`,
    )
    const items = Array.isArray(raw?.items)
      ? raw.items.map((item) => {
          const rec = (item ?? {}) as Record<string, unknown>
          return {
            offerId: String(rec.offer_id ?? ''),
            title: String(rec.title ?? ''),
            quantity: Number(rec.quantity ?? 1),
            unitPrice: Number(rec.unit_price ?? 0),
            unitOriginalPrice:
              typeof rec.unit_original_price === 'number' ? rec.unit_original_price : null,
          }
        })
      : []

    return {
      id: String(raw?.id ?? orderId),
      status: String(raw?.status ?? 'pending_payment'),
      offerId: String(raw?.offer_id ?? items[0]?.offerId ?? ''),
      offerTitle: String(raw?.offer_title ?? items[0]?.title ?? 'بسته غافلگیری'),
      quantity: Number(raw?.quantity ?? 1),
      storeId: String(raw?.store_id ?? ''),
      storeName: String(raw?.store_name ?? '—'),
      vendorId: String(raw?.vendor_id ?? ''),
      vendorName: String(raw?.vendor_name ?? '—'),
      vendorOwnerName: String(raw?.vendor_owner_name ?? '—'),
      items,
      unitPrice: Number(raw?.unit_price ?? items[0]?.unitPrice ?? 0),
      originalTotal: Number(raw?.original_total ?? raw?.final_total ?? 0),
      finalTotal: Number(raw?.final_total ?? 0),
      paymentStatus: typeof raw?.payment_status === 'string' ? raw.payment_status : null,
      deliveryStatus: String(raw?.delivery_status ?? ''),
      cancelDeadline: formatAdminDateTime(
        typeof raw?.cancel_deadline === 'string' ? raw.cancel_deadline : null,
      ),
      customerId: String(raw?.customer_id ?? ''),
      customerName: String(raw?.customer_name ?? 'مشتری'),
      createdAt: String(raw?.created_at ?? ''),
    }
  },
}
