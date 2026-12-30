import type { FinancePeriod } from '@/features/admin/api/adminFinanceApi'

export const FINANCE_PERIOD_OPTIONS: { value: FinancePeriod; label: string }[] = [
  { value: 'week', label: '۷ روز گذشته' },
  { value: 'month', label: 'ماه جاری' },
  { value: 'quarter', label: 'فصل جاری' },
]
