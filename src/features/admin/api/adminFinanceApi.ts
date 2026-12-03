import { apiRequest } from '@/lib/api/client'
import { formatVendorDate } from '@/features/vendor-approval/constants'

export type FinancePeriod = 'week' | 'month' | 'quarter'

export type AdminFinanceOverview = {
  grossRevenue: number
  platformCommission: number
  vendorPayouts: number
  pendingSettlements: number
  pendingSettlementCount: number
  completedOrders: number
  activeSubscriptions: number
  period: string
  dailyRevenue: { date: string; grossSales: number; commission: number }[]
}

export type AdminFinanceReports = {
  period: string
  grossSales: number
  platformCommission: number
  refunds: number
  payoutsPaid: number
  payoutsPending: number
  dailyRevenue: { date: string; grossSales: number; commission: number }[]
}

export type AdminPlanItem = {
  id: string
  code: string
  name: string
  description: string
  monthlyPrice: number
  commissionPercent: number
  maxProducts: number
  maxStores: number
  durationDays: number
  isActive: boolean
}

export type AdminPlanPayload = {
  code?: string
  name: string
  description?: string
  monthly_price: number
  commission_percent: number
  max_products: number
  max_stores?: number
  duration_days?: number
  is_active?: boolean
}

export type AdminCommissionSettings = {
  defaultPercent: number
  categoryOverrides: {
    categoryId: number
    categoryName: string
    percent: number
    updatedAt?: string
  }[]
}

export type AdminSubscriptionItem = {
  id: string
  vendorName: string
  planCode: string
  planName: string
  status: string
  pricePaid: number
  startsAt: string
  endsAt: string
  reviewNote: string | null
}

export type AdminTransactionItem = {
  id: string
  type: string
  amount: number
  reference: string
  customerName: string
  storeName: string
  status: string
  itemsTotal: number
  serviceFee: number
  totalAmount: number
  commissionAmount: number
  vendorPayout: number
  completedAt: string
}

export type AdminSettlementItem = {
  id: string
  vendorName: string
  storeName: string
  amount: number
  status: string
  iban: string
  bankReference: string | null
  rejectionReason: string | null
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

function normalizeDailyRevenue(raw: unknown): { date: string; grossSales: number; commission: number }[] {
  if (!Array.isArray(raw)) return []
  return raw.map((entry) => {
    const rec = (entry ?? {}) as Record<string, unknown>
    const rawDate = String(rec.date ?? '')
    return {
      date: rawDate ? formatVendorDate(rawDate) : '—',
      grossSales: Number(rec.gross_sales ?? 0),
      commission: Number(rec.commission ?? 0),
    }
  })
}

function normalizePlan(raw: Record<string, unknown>): AdminPlanItem {
  return {
    id: String(raw.id ?? ''),
    code: String(raw.code ?? ''),
    name: String(raw.name_fa ?? raw.name ?? 'طرح'),
    description: String(raw.description ?? ''),
    monthlyPrice: Number(raw.monthly_price ?? 0),
    commissionPercent: Number(raw.commission_rate ?? raw.commission_percent ?? 0),
    maxProducts: Number(raw.max_active_offers ?? raw.max_products ?? 0),
    maxStores: Number(raw.max_stores ?? 1),
    durationDays: Number(raw.duration_days ?? 30),
    isActive: typeof raw.is_active === 'boolean' ? raw.is_active : true,
  }
}

function normalizeSettlement(raw: Record<string, unknown>): AdminSettlementItem {
  const created = typeof raw.created_at === 'string' ? raw.created_at : ''
  return {
    id: String(raw.id ?? ''),
    vendorName: String(raw.vendor_name ?? '—'),
    storeName: String(raw.store_name ?? '—'),
    amount: Number(raw.amount ?? 0),
    status: String(raw.status ?? 'pending'),
    iban: String(raw.iban ?? '—'),
    bankReference: typeof raw.bank_reference === 'string' ? raw.bank_reference : null,
    rejectionReason: typeof raw.rejection_reason === 'string' ? raw.rejection_reason : null,
    createdAt: created ? formatVendorDate(created) : '—',
  }
}

export const adminFinanceApi = {
  async getOverview(period: FinancePeriod = 'month'): Promise<AdminFinanceOverview> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/finance/overview${buildQuery({ period })}`,
    )
    return {
      grossRevenue: Number(raw?.gross_revenue ?? 0),
      platformCommission: Number(raw?.platform_commission ?? 0),
      vendorPayouts: Number(raw?.vendor_payouts ?? 0),
      pendingSettlements: Number(raw?.pending_settlements ?? 0),
      pendingSettlementCount: Number(raw?.pending_settlement_count ?? 0),
      completedOrders: Number(raw?.completed_orders ?? 0),
      activeSubscriptions: Number(raw?.active_subscriptions ?? 0),
      period: String(raw?.period ?? period),
      dailyRevenue: normalizeDailyRevenue(raw?.daily_revenue),
    }
  },

  async getReports(period: FinancePeriod = 'month'): Promise<AdminFinanceReports> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/finance/reports${buildQuery({ period })}`,
    )
    return {
      period: String(raw?.period ?? period),
      grossSales: Number(raw?.gross_sales ?? 0),
      platformCommission: Number(raw?.platform_commission ?? 0),
      refunds: Number(raw?.refunds ?? 0),
      payoutsPaid: Number(raw?.payouts_paid ?? 0),
      payoutsPending: Number(raw?.payouts_pending ?? 0),
      dailyRevenue: normalizeDailyRevenue(raw?.daily_revenue),
    }
  },

  async listPlans(): Promise<AdminPlanItem[]> {
    const raw = await apiRequest<Record<string, unknown>>('/admin/finance/plans')
    const items = Array.isArray(raw?.items) ? raw.items : []
    return items.map((item) => normalizePlan((item ?? {}) as Record<string, unknown>))
  },

  async createPlan(payload: AdminPlanPayload): Promise<AdminPlanItem> {
    const raw = await apiRequest<Record<string, unknown>>('/admin/finance/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return normalizePlan(raw ?? {})
  },

  async updatePlan(planId: string, payload: Partial<AdminPlanPayload>): Promise<AdminPlanItem> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/finance/plans/${encodeURIComponent(planId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    )
    return normalizePlan(raw ?? {})
  },

  async getCommission(): Promise<AdminCommissionSettings> {
    const raw = await apiRequest<Record<string, unknown>>('/admin/finance/commission')
    const overrides = Array.isArray(raw?.category_overrides)
      ? raw.category_overrides.map((item) => {
          const rec = (item ?? {}) as Record<string, unknown>
          return {
            categoryId: Number(rec.category_id ?? 0),
            categoryName: String(rec.category_name ?? `دسته‌بندی ${String(rec.category_id ?? '')}`),
            percent: Number(rec.percent ?? 0),
            updatedAt: typeof rec.updated_at === 'string' ? rec.updated_at : undefined,
          }
        })
      : []
    return {
      defaultPercent: Number(raw?.default_percent ?? 0),
      categoryOverrides: overrides,
    }
  },

  async updateCommission(payload: {
    default_percent?: number
    category_overrides?: { category_id: number; percent: number | null }[]
  }): Promise<AdminCommissionSettings> {
    const raw = await apiRequest<Record<string, unknown>>('/admin/finance/commission', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
    const overrides = Array.isArray(raw?.category_overrides)
      ? raw.category_overrides.map((item) => {
          const rec = (item ?? {}) as Record<string, unknown>
          return {
            categoryId: Number(rec.category_id ?? 0),
            categoryName: String(rec.category_name ?? `دسته‌بندی ${String(rec.category_id ?? '')}`),
            percent: Number(rec.percent ?? 0),
            updatedAt: typeof rec.updated_at === 'string' ? rec.updated_at : undefined,
          }
        })
      : []
    return {
      defaultPercent: Number(raw?.default_percent ?? 0),
      categoryOverrides: overrides,
    }
  },

  async listSubscriptions(
    params: { search?: string; status?: string; page?: number; limit?: number } = {},
  ): Promise<{ items: AdminSubscriptionItem[]; total: number }> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/finance/subscriptions${buildQuery({
        search: params.search,
        status: params.status === 'all' ? undefined : params.status,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      })}`,
    )
    const items = Array.isArray(raw?.items)
      ? raw.items.map((item) => {
          const rec = (item ?? {}) as Record<string, unknown>
          return {
            id: String(rec.id ?? ''),
            vendorName: String(rec.vendor_name ?? '—'),
            planCode: String(rec.plan_code ?? ''),
            planName: String(rec.plan_name ?? '—'),
            status: String(rec.status ?? 'active'),
            pricePaid: Number(rec.price_paid ?? 0),
            startsAt: typeof rec.starts_at === 'string' ? formatVendorDate(rec.starts_at) : '—',
            endsAt: typeof rec.ends_at === 'string' ? formatVendorDate(rec.ends_at) : '—',
            reviewNote: typeof rec.review_note === 'string' ? rec.review_note : null,
          }
        })
      : []
    return { items, total: Number(raw?.total ?? items.length) }
  },

  async approveSubscriptionUpgrade(subscriptionId: string): Promise<AdminSubscriptionItem> {
    const rec = await apiRequest<Record<string, unknown>>(
      `/admin/finance/subscriptions/${encodeURIComponent(subscriptionId)}/approve-upgrade`,
      { method: 'POST' },
    )
    return {
      id: String(rec?.id ?? subscriptionId),
      vendorName: String(rec?.vendor_name ?? '—'),
      planCode: String(rec?.plan_code ?? ''),
      planName: String(rec?.plan_name ?? '—'),
      status: String(rec?.status ?? 'active'),
      pricePaid: Number(rec?.price_paid ?? 0),
      startsAt: typeof rec?.starts_at === 'string' ? formatVendorDate(rec.starts_at) : '—',
      endsAt: typeof rec?.ends_at === 'string' ? formatVendorDate(rec.ends_at) : '—',
      reviewNote: typeof rec?.review_note === 'string' ? rec.review_note : null,
    }
  },

  async listTransactions(
    params: { search?: string; page?: number; limit?: number } = {},
  ): Promise<{ items: AdminTransactionItem[]; total: number }> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/finance/transactions${buildQuery({
        search: params.search,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      })}`,
    )
    const items = Array.isArray(raw?.items)
      ? raw.items.map((item) => {
          const rec = (item ?? {}) as Record<string, unknown>
          const completed = typeof rec.completed_at === 'string' ? rec.completed_at : ''
          return {
            id: String(rec.id ?? ''),
            type: String(rec.type ?? '—'),
            amount: Number(rec.amount ?? rec.total_amount ?? 0),
            reference: String(rec.reference ?? ''),
            customerName: String(rec.customer_name ?? '—'),
            storeName: String(rec.store_name ?? '—'),
            status: String(rec.status ?? '—'),
            itemsTotal: Number(rec.items_total ?? 0),
            serviceFee: Number(rec.service_fee ?? 0),
            totalAmount: Number(rec.total_amount ?? rec.amount ?? 0),
            commissionAmount: Number(rec.commission_amount ?? 0),
            vendorPayout: Number(rec.vendor_payout ?? 0),
            completedAt: completed ? formatVendorDate(completed) : '—',
          }
        })
      : []
    return { items, total: Number(raw?.total ?? items.length) }
  },

  async listSettlements(
    params: { status?: string; search?: string; page?: number; limit?: number } = {},
  ): Promise<{ items: AdminSettlementItem[]; total: number }> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/finance/settlements${buildQuery({
        status: params.status === 'all' ? undefined : params.status,
        search: params.search,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      })}`,
    )
    const items = Array.isArray(raw?.items)
      ? raw.items.map((item) => normalizeSettlement((item ?? {}) as Record<string, unknown>))
      : []
    return { items, total: Number(raw?.total ?? items.length) }
  },

  async approveSettlement(settlementId: string): Promise<AdminSettlementItem> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/finance/settlements/${encodeURIComponent(settlementId)}/approve`,
      { method: 'POST' },
    )
    return normalizeSettlement(raw ?? {})
  },

  async rejectSettlement(settlementId: string, reason: string): Promise<AdminSettlementItem> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/finance/settlements/${encodeURIComponent(settlementId)}/reject`,
      { method: 'POST', body: JSON.stringify({ reason }) },
    )
    return normalizeSettlement(raw ?? {})
  },

  async completeSettlement(
    settlementId: string,
    referenceCode: string,
  ): Promise<AdminSettlementItem> {
    const raw = await apiRequest<Record<string, unknown>>(
      `/admin/finance/settlements/${encodeURIComponent(settlementId)}/complete`,
      { method: 'POST', body: JSON.stringify({ reference_code: referenceCode }) },
    )
    return normalizeSettlement(raw ?? {})
  },
}
