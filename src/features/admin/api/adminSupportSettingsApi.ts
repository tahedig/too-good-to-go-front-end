import { apiRequest } from '@/lib/api/client'
import { buildAdminQuery, formatAdminDateTime } from '@/features/admin/utils/adminFormat'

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

export type AdminSupportSummary = {
  open: number
  inProgress: number
  resolved: number
}

export type AdminSupportListResult = {
  items: AdminSupportTicket[]
  total: number
  page: number
  limit: number
  summary: AdminSupportSummary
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
          createdAt: formatAdminDateTime(mDate),
        }
      })
    : []

  return {
    id: String(raw.id ?? ''),
    userName: String(raw.user_name ?? 'کاربر'),
    subject: String(raw.subject ?? ''),
    body: String(raw.body ?? ''),
    status,
    createdAt: formatAdminDateTime(created),
    updatedAt: formatAdminDateTime(updated),
    messages,
  }
}

export const adminSupportSettingsApi = {
  async listTickets(
    params: { search?: string; status?: string; page?: number; limit?: number } = {},
  ): Promise<AdminSupportListResult> {
    const page = params.page ?? 1
    const limit = params.limit ?? 20
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/support/tickets${buildAdminQuery({
        search: params.search,
        status: params.status === 'all' ? undefined : params.status,
        page,
        limit,
      })}`,
    )
    const items = Array.isArray(raw?.items)
      ? raw.items.map((item) => normalizeTicket((item ?? {}) as Record<string, unknown>))
      : []
    const summaryRaw = (raw?.summary ?? {}) as Record<string, unknown>
    return {
      items,
      total: Number(raw?.total ?? items.length),
      page: Number(raw?.page ?? page),
      limit: Number(raw?.limit ?? limit),
      summary: {
        open: Number(summaryRaw.open ?? items.filter((t) => t.status === 'open').length),
        inProgress: Number(
          summaryRaw.in_progress ?? items.filter((t) => t.status === 'in_progress').length,
        ),
        resolved: Number(
          summaryRaw.resolved ?? items.filter((t) => t.status === 'resolved').length,
        ),
      },
    }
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

  async listActivity(
    params: { search?: string; page?: number; limit?: number } = {},
  ): Promise<{ items: AdminActivityLogItem[]; total: number }> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/activity${buildAdminQuery({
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
            createdAt: formatAdminDateTime(created),
          }
        })
      : []
    return { items, total: Number(raw?.total ?? items.length) }
  },
}
