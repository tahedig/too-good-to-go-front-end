import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { AdminErrorCard } from '@/features/admin/components/AdminUi'
import { useDocumentTitle } from '@/features/admin/utils/useDocumentTitle'
import {
  adminFinanceApi,
  type AdminCommissionSettings,
  type AdminFinanceOverview,
  type AdminFinanceReports,
  type AdminPlanItem,
  type AdminSettlementItem,
  type AdminSubscriptionItem,
  type AdminTransactionItem,
  type FinancePeriod,
} from '@/features/admin/api/adminFinanceApi'
import { CommissionSection } from '@/features/admin/finance/CommissionSection'
import { OverviewSection } from '@/features/admin/finance/OverviewSection'
import { PlansSection } from '@/features/admin/finance/PlansSection'
import { ReportsSection } from '@/features/admin/finance/ReportsSection'
import { SettlementsSection } from '@/features/admin/finance/SettlementsSection'
import { SubscriptionsSection } from '@/features/admin/finance/SubscriptionsSection'
import { TransactionsSection } from '@/features/admin/finance/TransactionsSection'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'

export type AdminFinanceSection =
  | 'overview'
  | 'plans'
  | 'commission'
  | 'subscriptions'
  | 'transactions'
  | 'settlements'
  | 'reports'

const FINANCE_TABS: [AdminFinanceSection, string][] = [
  ['overview', 'مرور کلی'],
  ['plans', 'طرح‌ها'],
  ['commission', 'کمیسیون'],
  ['subscriptions', 'اشتراک‌ها'],
  ['transactions', 'تراکنش‌ها'],
  ['settlements', 'تسویه‌ها'],
  ['reports', 'گزارش مالی'],
]

const PAGE_SIZE = 20

export default function AdminFinancePage({ section }: { section: AdminFinanceSection }) {
  const sectionLabel = FINANCE_TABS.find(([key]) => key === section)?.[1] ?? 'مالی'
  useDocumentTitle(`مالی · ${sectionLabel}`)

  const [reloadCount, setReloadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<DescribedError | null>(null)
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)
  const [period, setPeriod] = useState<FinancePeriod>('month')

  // Section data
  const [overview, setOverview] = useState<AdminFinanceOverview | null>(null)
  const [reports, setReports] = useState<AdminFinanceReports | null>(null)
  const [plans, setPlans] = useState<AdminPlanItem[]>([])
  const [commission, setCommission] = useState<AdminCommissionSettings | null>(null)
  const [subscriptions, setSubscriptions] = useState<AdminSubscriptionItem[]>([])
  const [subTotal, setSubTotal] = useState(0)
  const [transactions, setTransactions] = useState<AdminTransactionItem[]>([])
  const [txTotal, setTxTotal] = useState(0)
  const [settlements, setSettlements] = useState<AdminSettlementItem[]>([])
  const [settleTotal, setSettleTotal] = useState(0)

  // Filters & pagination
  const [subSearch, setSubSearch] = useState('')
  const [subStatus, setSubStatus] = useState('all')
  const [subPage, setSubPage] = useState(1)
  const [txSearch, setTxSearch] = useState('')
  const [txPage, setTxPage] = useState(1)
  const [settleStatus, setSettleStatus] = useState('all')
  const [settlePage, setSettlePage] = useState(1)

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      setLoading(true)
      setLoadError(null)

      let request: Promise<void>
      if (section === 'overview') {
        request = adminFinanceApi.getOverview(period).then((data) => {
          if (active) setOverview(data)
        })
      } else if (section === 'plans') {
        request = adminFinanceApi.listPlans().then((data) => {
          if (active) setPlans(data)
        })
      } else if (section === 'commission') {
        request = adminFinanceApi.getCommission().then((data) => {
          if (active) setCommission(data)
        })
      } else if (section === 'subscriptions') {
        request = adminFinanceApi
          .listSubscriptions({ search: subSearch, status: subStatus, page: subPage, limit: PAGE_SIZE })
          .then((res) => {
            if (!active) return
            setSubscriptions(res.items)
            setSubTotal(res.total)
          })
      } else if (section === 'transactions') {
        request = adminFinanceApi
          .listTransactions({ search: txSearch, page: txPage, limit: PAGE_SIZE })
          .then((res) => {
            if (!active) return
            setTransactions(res.items)
            setTxTotal(res.total)
          })
      } else if (section === 'settlements') {
        request = adminFinanceApi
          .listSettlements({ status: settleStatus, page: settlePage, limit: PAGE_SIZE })
          .then((res) => {
            if (!active) return
            setSettlements(res.items)
            setSettleTotal(res.total)
          })
      } else {
        request = adminFinanceApi.getReports(period).then((data) => {
          if (active) setReports(data)
        })
      }

      request
        .catch((caught) => {
          if (active) setLoadError(describeError(caught, 'بارگذاری اطلاعات مالی انجام نشد.'))
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, 150)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [
    section,
    period,
    subSearch,
    subStatus,
    subPage,
    txSearch,
    txPage,
    settleStatus,
    settlePage,
    reloadCount,
  ])

  const hasSectionData =
    (section === 'overview' && overview !== null) ||
    (section === 'plans' && plans.length > 0) ||
    (section === 'commission' && commission !== null) ||
    (section === 'subscriptions' && subscriptions.length > 0) ||
    (section === 'transactions' && transactions.length > 0) ||
    (section === 'settlements' && settlements.length > 0) ||
    (section === 'reports' && reports !== null)

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">مدیریت مالی</h1>

      <nav
        aria-label="بخش‌های مالی"
        className="flex gap-2 overflow-x-auto rounded-lg border border-border-default bg-surface p-2"
      >
        {FINANCE_TABS.map(([key, label]) => (
          <NavLink
            key={key}
            to={`/admin/finance/${key}`}
            className={({ isActive }) =>
              `shrink-0 rounded-md px-3 py-2 text-label-md font-semibold transition-colors ${
                isActive
                  ? 'bg-surface-sage text-primary'
                  : 'text-text-secondary hover:bg-surface-secondary'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>

      {banner && <InlineAlert tone={banner.tone}>{banner.message}</InlineAlert>}

      {loadError ? (
        <AdminErrorCard
          title="اطلاعات مالی بارگذاری نشد"
          error={loadError}
          onRetry={() => setReloadCount((c) => c + 1)}
        />
      ) : loading && !hasSectionData ? (
        <div role="status" aria-label="در حال بارگذاری" className="flex flex-col gap-4">
          <div className="h-32 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
          <div className="h-64 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
        </div>
      ) : (
        <div aria-busy={loading} className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {section === 'overview' && overview && (
            <OverviewSection overview={overview} period={period} onPeriodChange={setPeriod} />
          )}

          {section === 'plans' && (
            <PlansSection plans={plans} onPlansChange={setPlans} onBanner={setBanner} />
          )}

          {section === 'commission' && commission && (
            <CommissionSection
              commission={commission}
              onCommissionChange={setCommission}
              onBanner={setBanner}
            />
          )}

          {section === 'subscriptions' && (
            <SubscriptionsSection
              subscriptions={subscriptions}
              search={subSearch}
              status={subStatus}
              page={subPage}
              totalPages={Math.max(1, Math.ceil(subTotal / PAGE_SIZE))}
              loading={loading}
              onSearchChange={(next) => {
                setSubSearch(next)
                setSubPage(1)
              }}
              onStatusChange={(next) => {
                setSubStatus(next)
                setSubPage(1)
              }}
              onPageChange={setSubPage}
              onSubscriptionsChange={setSubscriptions}
              onBanner={setBanner}
            />
          )}

          {section === 'transactions' && (
            <TransactionsSection
              transactions={transactions}
              search={txSearch}
              page={txPage}
              totalPages={Math.max(1, Math.ceil(txTotal / PAGE_SIZE))}
              loading={loading}
              onSearchChange={(next) => {
                setTxSearch(next)
                setTxPage(1)
              }}
              onPageChange={setTxPage}
            />
          )}

          {section === 'settlements' && (
            <SettlementsSection
              settlements={settlements}
              status={settleStatus}
              page={settlePage}
              totalPages={Math.max(1, Math.ceil(settleTotal / PAGE_SIZE))}
              loading={loading}
              onStatusChange={(next) => {
                setSettleStatus(next)
                setSettlePage(1)
              }}
              onPageChange={setSettlePage}
              onSettlementsChange={setSettlements}
              onBanner={setBanner}
            />
          )}

          {section === 'reports' && reports && (
            <ReportsSection reports={reports} period={period} onPeriodChange={setPeriod} />
          )}
        </div>
      )}
    </div>
  )
}
