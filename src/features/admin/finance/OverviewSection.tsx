import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import type { AdminFinanceOverview, FinancePeriod } from '@/features/admin/api/adminFinanceApi'
import { formatNumber } from '@/lib/format'
import { FINANCE_PERIOD_OPTIONS } from './financeConstants'

export function OverviewSection({
  overview,
  period,
  onPeriodChange,
}: {
  overview: AdminFinanceOverview
  period: FinancePeriod
  onPeriodChange: (next: FinancePeriod) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-title-md text-primary">مرور کلی مالی</h2>
          {overview.periodRangeLabel !== '—' && (
            <p className="text-caption text-text-secondary">بازه: {overview.periodRangeLabel}</p>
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

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="فروش ناخالص" value={`${formatNumber(overview.grossRevenue)} تومان`} />
        <StatCard
          label="کمیسیون پلتفرم"
          value={`${formatNumber(overview.platformCommission)} تومان`}
        />
        <StatCard
          label="تسویه‌های معلق"
          value={`${formatNumber(overview.pendingSettlements)} تومان`}
        />
        <StatCard label="اشتراک‌های فعال" value={formatNumber(overview.activeSubscriptions)} />
      </dl>

      <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
        <h3 className="text-title-md text-primary">روند درآمد دوره‌ای</h3>
        {overview.dailyRevenue.length === 0 ? (
          <p className="text-body-md text-text-secondary">داده‌ای برای این بازه ثبت نشده است.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {overview.dailyRevenue.map((row) => (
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
