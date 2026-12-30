import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import type { AdminFinanceReports, FinancePeriod } from '@/features/admin/api/adminFinanceApi'
import { formatNumber } from '@/lib/format'
import { FINANCE_PERIOD_OPTIONS } from './financeConstants'

export function ReportsSection({
  reports,
  period,
  onPeriodChange,
}: {
  reports: AdminFinanceReports
  period: FinancePeriod
  onPeriodChange: (next: FinancePeriod) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-title-md text-primary">گزارش مالی</h2>
            {reports.periodRangeLabel !== '—' && (
              <p className="text-caption text-text-secondary">بازه: {reports.periodRangeLabel}</p>
            )}
          </div>
          <div className="w-48">
            <Select
              variant="filter"
              label="بازه زمانی"
              value={period}
              onValueChange={(value) => onPeriodChange(value as FinancePeriod)}
              options={FINANCE_PERIOD_OPTIONS}
            />
          </div>
        </div>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="فروش ناخالص" value={`${formatNumber(reports.grossSales)} تومان`} />
          <StatCard
            label="کمیسیون پلتفرم"
            value={`${formatNumber(reports.platformCommission)} تومان`}
          />
          <StatCard label="تسویه‌شده" value={`${formatNumber(reports.payoutsPaid)} تومان`} />
          <StatCard
            label="تسویه در انتظار"
            value={`${formatNumber(reports.payoutsPending)} تومان`}
          />
          <StatCard label="بازگشت وجه" value={`${formatNumber(reports.refunds)} تومان`} />
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
        <h3 className="text-title-md text-primary">جزئیات روزانه</h3>
        {reports.dailyRevenue.length === 0 ? (
          <p className="text-body-md text-text-secondary">داده‌ای برای این بازه ثبت نشده است.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {reports.dailyRevenue.map((row) => (
              <div
                key={row.date}
                className="flex items-center justify-between gap-4 border-b border-border-default py-2 last:border-0"
              >
                <span className="text-body-md text-text-secondary">{row.date}</span>
                <span className="text-label-md text-primary">
                  فروش: {formatNumber(row.grossSales)} تومان · کمیسیون:{' '}
                  {formatNumber(row.commission)} تومان
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
