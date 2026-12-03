import { apiRequest } from '@/lib/api/client'
import { formatVendorDate } from '@/features/vendor-approval/constants'
import {
  normalizeOrderListResponse,
  type AdminOrderListResult,
} from './adminOffersOrdersApi'

export type AdminCustomerSummaryItem = {
  id: string
  name: string
  phone: string
  status: string
  registeredAt: string
  isActive: boolean
  activeReservationsCount: number
  reservationValue: number
  totalOrders: number
  totalSpent: number
}

export type AdminCustomerListResult = {
  items: AdminCustomerSummaryItem[]
  total: number
  page: number
  limit: number
  summary: {
    total: number
    active: number
    suspended: number
  }
}

export type AdminCustomerDetail = {
  id: string
  name: string
  phone: string
  avatarUrl: string | null
  status: string
  isActive: boolean
  registeredAt: string
  lastLoginAt: string | null
  noShowCount: number
  penaltyUntil: string | null
  orderCount: number
  completedCount: number
  cancelledCount: number
  totalSpent: number
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && String(v).trim() !== '') sp.set(k, String(v).trim())
  })
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

export const adminCustomersApi = {
  async listCustomers(
    params: { search?: string; status?: string; page?: number; limit?: number } = {},
  ): Promise<AdminCustomerListResult> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/customers${buildQuery({
        search: params.search,
        status: params.status === 'all' ? undefined : params.status,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      })}`,
    )
    const items = Array.isArray(raw?.items)
      ? raw.items.map((item) => {
          const rec = (item ?? {}) as Record<string, unknown>
          const status = String(rec.status ?? 'active')
          const isActive =
            typeof rec.is_active === 'boolean' ? rec.is_active : status === 'active'
          const reg = typeof rec.registered_at === 'string' ? rec.registered_at : typeof rec.created_at === 'string' ? rec.created_at : ''
          return {
            id: String(rec.id ?? ''),
            name: String(rec.name ?? 'مشتری'),
            phone: String(rec.phone ?? ''),
            status,
            registeredAt: reg ? formatVendorDate(reg) : '—',
            isActive,
            activeReservationsCount: Number(rec.active_reservations_count ?? 0),
            reservationValue: Number(rec.reservation_value ?? 0),
            totalOrders: Number(rec.total_orders ?? 0),
            totalSpent: Number(rec.total_spent ?? 0),
          }
        })
      : []

    const summary = (raw?.summary ?? {}) as Record<string, unknown>
    return {
      items,
      total: Number(raw?.total ?? items.length),
      page: Number(raw?.page ?? params.page ?? 1),
      limit: Number(raw?.limit ?? params.limit ?? 20),
      summary: {
        total: Number(summary.total ?? raw?.total ?? items.length),
        active: Number(summary.active ?? 0),
        suspended: Number(summary.suspended ?? 0),
      },
    }
  },

  async getCustomer(customerId: string): Promise<AdminCustomerDetail> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/customers/${encodeURIComponent(customerId)}`,
    )
    const status = String(raw?.status ?? 'active')
    const reg = typeof raw?.registered_at === 'string' ? raw.registered_at : ''
    return {
      id: String(raw?.id ?? customerId),
      name: String(raw?.name ?? 'مشتری'),
      phone: String(raw?.phone ?? ''),
      avatarUrl: typeof raw?.avatar_url === 'string' ? raw.avatar_url : null,
      status,
      isActive: status === 'active',
      registeredAt: reg ? formatVendorDate(reg) : '—',
      lastLoginAt:
        typeof raw?.last_login_at === 'string' ? formatVendorDate(raw.last_login_at) : null,
      noShowCount: Number(raw?.no_show_count ?? 0),
      penaltyUntil:
        typeof raw?.penalty_until === 'string' ? formatVendorDate(raw.penalty_until) : null,
      orderCount: Number(raw?.order_count ?? 0),
      completedCount: Number(raw?.completed_count ?? 0),
      cancelledCount: Number(raw?.cancelled_count ?? 0),
      totalSpent: Number(raw?.total_spent ?? 0),
    }
  },

  async getCustomerOrders(
    customerId: string,
    params: { search?: string; status?: string; page?: number; limit?: number } = {},
  ): Promise<AdminOrderListResult> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/customers/${encodeURIComponent(customerId)}/orders${buildQuery({
        search: params.search,
        status: params.status === 'all' ? undefined : params.status,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      })}`,
    )
    return normalizeOrderListResponse(raw ?? {}, params.page ?? 1, params.limit ?? 20)
  },
}
