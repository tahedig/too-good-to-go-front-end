import { apiRequest } from '@/lib/api/client'
import { formatVendorDate } from '@/features/vendor-approval/constants'

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved'

export type AdminSupportMessage = {
  authorName: string
  authorType: string
  body: string
  createdAt: string
}

export type AdminSupportTicket = {
  id: string
  userName: string
  subject: string
  body: string
  status: SupportTicketStatus
  createdAt: string
  updatedAt: string
  messages: AdminSupportMessage[]
}

export type AdminPlatformSettings = {
  supportPhone: string
  cancelWindowHours: number
  maintenanceMode: boolean
  updatedAt?: string
}

export type AdminActivityLogItem = {
  id: string
  adminPublicId: string
  adminName: string
  action: string
  entityType: string
  entityId: string
  details: string
  ip: string
  requestId: string
  createdAt: string
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && String(v).trim() !== '') sp.set(k, String(v).trim())
  })
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

function normalizeTicket(raw: Record<string, unknown>): AdminSupportTicket {
  const statusRaw = String(raw.status ?? 'open')
  const status: SupportTicketStatus =
    statusRaw === 'in_progress' || statusRaw === 'resolved' ? statusRaw : 'open'
  const created = typeof raw.created_at === 'string' ? raw.created_at : ''
  const updated = typeof raw.updated_at === 'string' ? raw.updated_at : ''
  const messages = Array.isArray(raw.messages)
    ? raw.messages.map((m) => {
        const rec = (m ?? {}) as Record<string, unknown>
        const mDate = typeof rec.created_at === 'string' ? rec.created_at : ''
        return {
          authorName: String(rec.author_name ?? 'کاربر'),
          authorType: String(rec.author_type ?? ''),
          body: String(rec.body ?? ''),
          createdAt: mDate ? formatVendorDate(mDate) : '—',
        }
      })
    : []

  return {
    id: String(raw.id ?? ''),
    userName: String(raw.user_name ?? 'کاربر'),
    subject: String(raw.subject ?? ''),
    body: String(raw.body ?? ''),
    status,
    createdAt: created ? formatVendorDate(created) : '—',
    updatedAt: updated ? formatVendorDate(updated) : '—',
    messages,
  }
}

export const adminSupportSettingsApi = {
  async listTickets(
    params: { search?: string; status?: string; page?: number; limit?: number } = {},
  ): Promise<{ items: AdminSupportTicket[]; total: number }> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/support/tickets${buildQuery({
        search: params.search,
        status: params.status === 'all' ? undefined : params.status,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      })}`,
    )
    const items = Array.isArray(raw?.items)
      ? raw.items.map((item) => normalizeTicket((item ?? {}) as Record<string, unknown>))
      : []
    return { items, total: Number(raw?.total ?? items.length) }
  },

  async getTicket(ticketId: string): Promise<AdminSupportTicket> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/support/tickets/${encodeURIComponent(ticketId)}`,
    )
    return normalizeTicket(raw ?? {})
  },

  async replyTicket(
    ticketId: string,
    payload: { status?: SupportTicketStatus; reply: string },
  ): Promise<AdminSupportTicket> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/support/tickets/${encodeURIComponent(ticketId)}/reply`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    )
    return normalizeTicket(raw ?? {})
  },

  async getSettings(): Promise<AdminPlatformSettings> {
    const raw = await apiRequest<Record<string, unknown>>('/admin/settings')
    return {
      supportPhone: String(raw?.support_phone ?? ''),
      cancelWindowHours: Number(raw?.cancel_window_hours ?? 2),
      maintenanceMode: Boolean(raw?.maintenance_mode),
      updatedAt: typeof raw?.updated_at === 'string' ? raw.updated_at : undefined,
    }
  },

  async updateSettings(payload: {
    support_phone: string
    cancel_window_hours: number
    maintenance_mode: boolean
  }): Promise<AdminPlatformSettings> {
    const raw = await apiRequest<Record<string, unknown>>('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
    return {
      supportPhone: String(raw?.support_phone ?? payload.support_phone),
      cancelWindowHours: Number(raw?.cancel_window_hours ?? payload.cancel_window_hours),
      maintenanceMode: Boolean(raw?.maintenance_mode ?? payload.maintenance_mode),
      updatedAt: typeof raw?.updated_at === 'string' ? raw.updated_at : undefined,
    }
  },

  async listActivity(
    params: { search?: string; page?: number; limit?: number } = {},
  ): Promise<{ items: AdminActivityLogItem[]; total: number }> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/activity${buildQuery({
        search: params.search,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      })}`,
    )
    const items = Array.isArray(raw?.items)
      ? raw.items.map((item) => {
          const rec = (item ?? {}) as Record<string, unknown>
          const created = typeof rec.created_at === 'string' ? rec.created_at : ''
          return {
            id: String(rec.id ?? ''),
            adminPublicId: String(rec.admin_public_id ?? ''),
            adminName: String(rec.admin_name ?? 'مدیر سیستم'),
            action: String(rec.action ?? ''),
            entityType: String(rec.entity_type ?? ''),
            entityId: String(rec.entity_id ?? ''),
            details:
              typeof rec.details === 'string'
                ? rec.details
                : rec.details
                  ? JSON.stringify(rec.details)
                  : '',
            ip: String(rec.ip ?? ''),
            requestId: String(rec.request_id ?? ''),
            createdAt: created ? formatVendorDate(created) : '—',
          }
        })
      : []
    return { items, total: Number(raw?.total ?? items.length) }
  },
}
