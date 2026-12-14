import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { TextArea } from '@/components/ui/TextArea'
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
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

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

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-caption text-text-secondary">{label}</dt>
      <dd className="text-end text-label-md text-primary">{children}</dd>
    </div>
  )
}

export default function AdminFinancePage({ section }: { section: AdminFinanceSection }) {
  const location = useLocation()
  const loginReturnTo = encodeURIComponent(location.pathname + location.search)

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
  const [transactions, setTransactions] = useState<AdminTransactionItem[]>([])
  const [settlements, setSettlements] = useState<AdminSettlementItem[]>([])

  // Filters
  const [subSearch, setSubSearch] = useState('')
  const [subStatus, setSubStatus] = useState('all')
  const [txSearch, setTxSearch] = useState('')
  const [settleStatus, setSettleStatus] = useState('all')

  // Plan modal
  const [planModal, setPlanModal] = useState<{ open: boolean; editing: AdminPlanItem | null }>({
    open: false,
    editing: null,
  })
  const [planName, setPlanName] = useState('')
  const [planPrice, setPlanPrice] = useState('')
  const [planCommission, setPlanCommission] = useState('')
  const [planMaxProducts, setPlanMaxProducts] = useState('')
  const [planDesc, setPlanDesc] = useState('')
  const [savingPlan, setSavingPlan] = useState(false)

  // Commission edit
  const [defaultCommissionInput, setDefaultCommissionInput] = useState('')
  const [editingCommission, setEditingCommission] = useState(false)
  const [savingCommission, setSavingCommission] = useState(false)

  // Settlement dialogs
  const [approveTarget, setApproveTarget] = useState<AdminSettlementItem | null>(null)
  const [rejectTarget, setRejectTarget] = useState<AdminSettlementItem | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [completeTarget, setCompleteTarget] = useState<AdminSettlementItem | null>(null)
  const [referenceCode, setReferenceCode] = useState('')
  const [actingSettlement, setActingSettlement] = useState(false)

  useEffect(() => {
    const label = FINANCE_TABS.find(([key]) => key === section)?.[1] ?? 'مالی'
    const previousTitle = document.title
    document.title = `مالی · ${label} | ته‌دیگ`
    return () => {
      document.title = previousTitle
    }
  }, [section])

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
          if (!active) return
          setCommission(data)
          setDefaultCommissionInput(String(data.defaultPercent))
        })
      } else if (section === 'subscriptions') {
        request = adminFinanceApi
          .listSubscriptions({ search: subSearch, status: subStatus })
          .then((res) => {
            if (active) setSubscriptions(res.items)
          })
      } else if (section === 'transactions') {
        request = adminFinanceApi.listTransactions({ search: txSearch }).then((res) => {
          if (active) setTransactions(res.items)
        })
      } else if (section === 'settlements') {
        request = adminFinanceApi.listSettlements({ status: settleStatus }).then((res) => {
          if (active) setSettlements(res.items)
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
  }, [section, period, subSearch, subStatus, txSearch, settleStatus, reloadCount])

  function openPlanModal(editing: AdminPlanItem | null) {
    setPlanName(editing?.name ?? '')
    setPlanPrice(editing ? String(editing.monthlyPrice) : '')
    setPlanCommission(editing ? String(editing.commissionPercent) : '')
    setPlanMaxProducts(editing ? String(editing.maxProducts) : '')
    setPlanDesc(editing?.description ?? '')
    setPlanModal({ open: true, editing })
  }

  async function handleSavePlan(event: FormEvent) {
    event.preventDefault()
    setSavingPlan(true)
    try {
      const payload = {
        name: planName.trim(),
        monthly_price: Number(planPrice) || 0,
        commission_percent: Number(planCommission) || 0,
        max_products: Number(planMaxProducts) || 1,
        description: planDesc.trim(),
      }
      const saved = planModal.editing
        ? await adminFinanceApi.updatePlan(planModal.editing.id, payload)
        : await adminFinanceApi.createPlan(payload)
      setPlans((prev) =>
        planModal.editing
          ? prev.map((p) => (p.id === saved.id ? saved : p))
          : [...prev, saved],
      )
      setPlanModal({ open: false, editing: null })
      setBanner({
        tone: 'success',
        message: planModal.editing ? 'طرح اشتراک ویرایش شد.' : 'طرح اشتراک جدید ایجاد شد.',
      })
    } catch (caught) {
      setBanner({
        tone: 'error',
        message: describeError(caught, 'ذخیره طرح انجام نشد.').message,
      })
    } finally {
      setSavingPlan(false)
    }
  }

  async function handleSaveCommission(event: FormEvent) {
    event.preventDefault()
    setSavingCommission(true)
    try {
      const updated = await adminFinanceApi.updateCommission({
        default_percent: Number(defaultCommissionInput) || 0,
      })
      setCommission(updated)
      setDefaultCommissionInput(String(updated.defaultPercent))
      setEditingCommission(false)
      setBanner({ tone: 'success', message: 'نرخ کمیسیون پیش‌فرض به‌روزرسانی شد.' })
    } catch (caught) {
      setBanner({
        tone: 'error',
        message: describeError(caught, 'به‌روزرسانی کمیسیون انجام نشد.').message,
      })
    } finally {
      setSavingCommission(false)
    }
  }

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
                isActive ? 'bg-surface-sage text-primary' : 'text-text-secondary hover:bg-surface-secondary'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>

      {banner && <InlineAlert tone={banner.tone}>{banner.message}</InlineAlert>}

      {loadError ? (
        <StateCard
          tone="error"
          title="اطلاعات مالی بارگذاری نشد"
          action={
            loadError.unauthorized || loadError.forbidden ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  to={`/admin/login?returnTo=${loginReturnTo}`}
                  className={linkButtonClass('primary', 'w-full')}
                >
                  ورود به پنل مدیریت
                </Link>
                <Button
                  variant="secondary"
                  fullWidth
                  size="md"
                  onClick={() => setReloadCount((c) => c + 1)}
                >
                  تلاش دوباره
                </Button>
              </div>
            ) : (
              <Button fullWidth size="md" onClick={() => setReloadCount((c) => c + 1)}>
                تلاش دوباره
              </Button>
            )
          }
        >
          {loadError.message}
        </StateCard>
      ) : loading ? (
        <div role="status" aria-label="در حال بارگذاری" className="flex flex-col gap-4">
          <div className="h-32 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
          <div className="h-64 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
        </div>
      ) : (
        <>
          {section === 'overview' && overview && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-title-md text-primary">مرور کلی مالی</h2>
                <div className="w-48">
                  <Select
                    label="بازه زمانی"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value as FinancePeriod)}
                    options={[
                      { value: 'week', label: '۷ روز گذشته' },
                      { value: 'month', label: 'ماه جاری' },
                      { value: 'quarter', label: 'فصل جاری' },
                    ]}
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
          )}

          {section === 'plans' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-title-md text-primary">مدیریت طرح‌ها</h2>
                <Button size="md" onClick={() => openPlanModal(null)}>
                  ساخت طرح جدید
                </Button>
              </div>
              {plans.length === 0 ? (
                <StateCard tone="empty" title="طرحی ثبت نشده است" />
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  {plans.map((plan) => (
                    <article
                      key={plan.id}
                      className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5"
                    >
                      <h3 className="text-title-md text-primary">{plan.name}</h3>
                      <p className="text-title-xl text-primary">
                        {plan.monthlyPrice === 0
                          ? 'رایگان'
                          : `${formatNumber(plan.monthlyPrice)} تومان`}
                      </p>
                      <p className="text-body-md text-text-secondary">{plan.description}</p>
                      <dl className="flex flex-col gap-2">
                        <DetailRow label="کمیسیون">{toPersianDigits(plan.commissionPercent)}٪</DetailRow>
                        <DetailRow label="سقف محصول">{formatNumber(plan.maxProducts)}</DetailRow>
                        <DetailRow label="وضعیت">{plan.isActive ? 'فعال' : 'غیرفعال'}</DetailRow>
                      </dl>
                      <Button variant="secondary" fullWidth onClick={() => openPlanModal(plan)}>
                        ویرایش طرح
                      </Button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'commission' && commission && (
            <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-title-md text-primary">مدیریت کمیسیون</h2>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditingCommission((v) => !v)}
                >
                  {editingCommission ? 'انصراف' : 'ویرایش نرخ پایه'}
                </Button>
              </div>
              <dl className="flex flex-col gap-3">
                <DetailRow label="نرخ کمیسیون پیش‌فرض">
                  {toPersianDigits(commission.defaultPercent)}٪
                </DetailRow>
                {commission.categoryOverrides.map((ov) => (
                  <DetailRow key={ov.categoryId} label={ov.categoryName}>
                    {toPersianDigits(ov.percent)}٪
                  </DetailRow>
                ))}
              </dl>
              {editingCommission && (
                <form
                  className="flex flex-col gap-3 border-t border-border-default pt-4 sm:flex-row sm:items-end"
                  onSubmit={handleSaveCommission}
                >
                  <div className="flex-1">
                    <Input
                      label="نرخ کمیسیون پیش‌فرض (درصد)"
                      type="number"
                      min={0}
                      max={50}
                      value={defaultCommissionInput}
                      onChange={(e) => setDefaultCommissionInput(e.target.value)}
                    />
                  </div>
                  <Button type="submit" size="md" isLoading={savingCommission}>
                    ذخیره نرخ
                  </Button>
                </form>
              )}
            </section>
          )}

          {section === 'subscriptions' && (
            <div className="flex flex-col gap-4">
              <SearchField
                label="جست‌وجوی اشتراک فروشنده"
                placeholder="جست‌وجوی اشتراک فروشنده"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                onClear={() => setSubSearch('')}
                className="bg-surface"
              />
              <Select
                label="وضعیت اشتراک"
                value={subStatus}
                onChange={(e) => setSubStatus(e.target.value)}
                options={[
                  { value: 'all', label: 'همه' },
                  { value: 'active', label: 'فعال' },
                  { value: 'pending_upgrade', label: 'در انتظار ارتقا' },
                  { value: 'expired', label: 'منقضی‌شده' },
                ]}
              />
              {subscriptions.length === 0 ? (
                <StateCard tone="empty" title="اشتراکی پیدا نشد" />
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {subscriptions.map((sub) => (
                    <article
                      key={sub.id}
                      className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-title-md text-primary">{sub.vendorName}</h3>
                        <span
                          className={`rounded-sm px-2.5 py-1 text-caption ${
                            sub.status === 'pending_upgrade' || sub.status === 'pending'
                              ? 'bg-warning-subtle text-warning'
                              : 'bg-surface-sage text-success'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <dl className="flex flex-col gap-2">
                        <DetailRow label="پلن">{sub.planName}</DetailRow>
                        <DetailRow label="مبلغ پرداختی">{formatNumber(sub.pricePaid)} تومان</DetailRow>
                        <DetailRow label="شروع">{sub.startsAt}</DetailRow>
                        <DetailRow label="پایان">{sub.endsAt}</DetailRow>
                      </dl>
                      {(sub.status === 'pending_upgrade' || sub.status === 'pending') && (
                        <Button
                          size="md"
                          fullWidth
                          onClick={async () => {
                            try {
                              const updated = await adminFinanceApi.approveSubscriptionUpgrade(
                                sub.id,
                              )
                              setSubscriptions((prev) =>
                                prev.map((item) => (item.id === updated.id ? updated : item)),
                              )
                              setBanner({
                                tone: 'success',
                                message: `ارتقای اشتراک ${sub.vendorName} تأیید شد.`,
                              })
                            } catch (caught) {
                              setBanner({
                                tone: 'error',
                                message: describeError(caught, 'تأیید ارتقا انجام نشد.').message,
                              })
                            }
                          }}
                        >
                          تأیید ارتقا
                        </Button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'transactions' && (
            <div className="flex flex-col gap-4">
              <SearchField
                label="جست‌وجوی تراکنش"
                placeholder="جست‌وجوی تراکنش"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                onClear={() => setTxSearch('')}
                className="bg-surface"
              />
              <section className="rounded-lg border border-border-default bg-surface p-4 sm:p-5">
                <h2 className="mb-4 text-title-md text-primary">تراکنش‌ها</h2>
                {transactions.length === 0 ? (
                  <p className="text-body-md text-text-secondary">تراکنشی یافت نشد.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex flex-col gap-2 rounded-lg border border-border-default p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-label-lg text-primary">
                            {tx.storeName} · {tx.type}
                          </p>
                          <p className="text-caption text-text-secondary">
                            {tx.completedAt} · {tx.status}
                          </p>
                        </div>
                        <div className="text-end">
                          <p className="text-label-lg text-primary">
                            {formatNumber(tx.totalAmount)} تومان
                          </p>
                          <p className="text-caption text-text-secondary">
                            کمیسیون: {formatNumber(tx.commissionAmount)} تومان
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {section === 'settlements' && (
            <div className="flex flex-col gap-4">
              <Select
                label="وضعیت تسویه"
                value={settleStatus}
                onChange={(e) => setSettleStatus(e.target.value)}
                options={[
                  { value: 'all', label: 'همه' },
                  { value: 'pending', label: 'در انتظار' },
                  { value: 'approved', label: 'تأییدشده' },
                  { value: 'completed', label: 'تکمیل‌شده' },
                  { value: 'rejected', label: 'ردشده' },
                ]}
              />
              {settlements.length === 0 ? (
                <StateCard tone="empty" title="درخواست تسویه‌ای پیدا نشد" />
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {settlements.map((item) => (
                    <article
                      key={item.id}
                      className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5"
                    >
                      <h3 className="text-title-md text-primary">{item.storeName}</h3>
                      <dl className="flex flex-col gap-2">
                        <DetailRow label="مالک">{item.vendorName}</DetailRow>
                        <DetailRow label="مبلغ">{formatNumber(item.amount)} تومان</DetailRow>
                        <DetailRow label="شبا">
                          <span dir="ltr">{item.iban}</span>
                        </DetailRow>
                        <DetailRow label="تاریخ درخواست">{item.createdAt}</DetailRow>
                        <DetailRow label="وضعیت">{item.status}</DetailRow>
                      </dl>
                      {item.status === 'pending' && (
                        <div className="grid grid-cols-2 gap-3">
                          <Button
                            variant="destructive"
                            onClick={() => {
                              setRejectReason('')
                              setRejectTarget(item)
                            }}
                          >
                            رد تسویه
                          </Button>
                          <Button onClick={() => setApproveTarget(item)}>تأیید تسویه</Button>
                        </div>
                      )}
                      {item.status === 'approved' && (
                        <Button
                          fullWidth
                          onClick={() => {
                            setReferenceCode('')
                            setCompleteTarget(item)
                          }}
                        >
                          ثبت تکمیل تسویه
                        </Button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'reports' && reports && (
            <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-title-md text-primary">گزارش مالی</h2>
                <div className="w-40">
                  <Select
                    label="بازه"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value as FinancePeriod)}
                    options={[
                      { value: 'week', label: 'هفته' },
                      { value: 'month', label: 'ماه' },
                      { value: 'quarter', label: 'فصل' },
                    ]}
                  />
                </div>
              </div>
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatCard label="فروش ناخالص" value={`${formatNumber(reports.grossSales)} تومان`} />
                <StatCard
                  label="کمیسیون پلتفرم"
                  value={`${formatNumber(reports.platformCommission)} تومان`}
                />
                <StatCard label="تسویه‌شده" value={`${formatNumber(reports.payoutsPaid)} تومان`} />
              </dl>
            </section>
          )}
        </>
      )}

      <Modal
        open={planModal.open}
        onClose={() => !savingPlan && setPlanModal({ open: false, editing: null })}
        title={planModal.editing ? 'ویرایش طرح' : 'ساخت طرح جدید'}
        footer={
          <>
            <Button type="submit" form="admin-plan-form" fullWidth isLoading={savingPlan}>
              ذخیره
            </Button>
            <Button
              variant="secondary"
              fullWidth
              disabled={savingPlan}
              onClick={() => setPlanModal({ open: false, editing: null })}
            >
              لغو
            </Button>
          </>
        }
      >
        <form id="admin-plan-form" onSubmit={handleSavePlan} className="flex flex-col gap-4">
          <Input
            label="نام طرح"
            required
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
          />
          <Input
            label="قیمت ماهانه (تومان)"
            type="number"
            required
            value={planPrice}
            onChange={(e) => setPlanPrice(e.target.value)}
          />
          <Input
            label="درصد کمیسیون"
            type="number"
            required
            value={planCommission}
            onChange={(e) => setPlanCommission(e.target.value)}
          />
          <Input
            label="حداکثر تعداد محصول"
            type="number"
            required
            value={planMaxProducts}
            onChange={(e) => setPlanMaxProducts(e.target.value)}
          />
          <TextArea
            label="توضیحات"
            rows={3}
            value={planDesc}
            onChange={(e) => setPlanDesc(e.target.value)}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(approveTarget)}
        onClose={() => !actingSettlement && setApproveTarget(null)}
        onConfirm={async () => {
          if (!approveTarget) return
          setActingSettlement(true)
          try {
            const updated = await adminFinanceApi.approveSettlement(approveTarget.id)
            setSettlements((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
            setBanner({
              tone: 'success',
              message: `درخواست تسویه ${approveTarget.storeName} تأیید شد.`,
            })
            setApproveTarget(null)
          } catch (caught) {
            setBanner({
              tone: 'error',
              message: describeError(caught, 'تأیید تسویه انجام نشد.').message,
            })
          } finally {
            setActingSettlement(false)
          }
        }}
        title="تأیید تسویه"
        description={
          approveTarget
            ? `${approveTarget.storeName} · ${formatNumber(approveTarget.amount)} تومان`
            : ''
        }
        cancelLabel="لغو"
        confirmLabel="تأیید"
        isLoading={actingSettlement}
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => !actingSettlement && setRejectTarget(null)}
        title="رد تسویه"
        footer={
          <>
            <Button
              variant="destructive"
              fullWidth
              isLoading={actingSettlement}
              disabled={rejectReason.trim().length < 5}
              onClick={async () => {
                if (!rejectTarget) return
                setActingSettlement(true)
                try {
                  const updated = await adminFinanceApi.rejectSettlement(
                    rejectTarget.id,
                    rejectReason.trim(),
                  )
                  setSettlements((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
                  setBanner({
                    tone: 'success',
                    message: `درخواست تسویه ${rejectTarget.storeName} رد شد.`,
                  })
                  setRejectTarget(null)
                } catch (caught) {
                  setBanner({
                    tone: 'error',
                    message: describeError(caught, 'رد تسویه انجام نشد.').message,
                  })
                } finally {
                  setActingSettlement(false)
                }
              }}
            >
              رد تسویه
            </Button>
            <Button
              variant="secondary"
              fullWidth
              disabled={actingSettlement}
              onClick={() => setRejectTarget(null)}
            >
              لغو
            </Button>
          </>
        }
      >
        <TextArea
          label="دلیل رد تسویه"
          required
          rows={3}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="دلیل رد درخواست تسویه را بنویسید."
        />
      </Modal>

      <Modal
        open={Boolean(completeTarget)}
        onClose={() => !actingSettlement && setCompleteTarget(null)}
        title="ثبت تکمیل تسویه"
        footer={
          <>
            <Button
              fullWidth
              isLoading={actingSettlement}
              disabled={!referenceCode.trim()}
              onClick={async () => {
                if (!completeTarget) return
                setActingSettlement(true)
                try {
                  const updated = await adminFinanceApi.completeSettlement(
                    completeTarget.id,
                    referenceCode.trim(),
                  )
                  setSettlements((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
                  setBanner({
                    tone: 'success',
                    message: `تسویه ${completeTarget.storeName} تکمیل شد.`,
                  })
                  setCompleteTarget(null)
                } catch (caught) {
                  setBanner({
                    tone: 'error',
                    message: describeError(caught, 'ثبت تکمیل تسویه انجام نشد.').message,
                  })
                } finally {
                  setActingSettlement(false)
                }
              }}
            >
              ثبت تکمیل
            </Button>
            <Button
              variant="secondary"
              fullWidth
              disabled={actingSettlement}
              onClick={() => setCompleteTarget(null)}
            >
              لغو
            </Button>
          </>
        }
      >
        <Input
          label="کد پیگیری بانکی"
          required
          dir="ltr"
          value={referenceCode}
          onChange={(e) => setReferenceCode(e.target.value)}
          placeholder="REF-1405-001"
        />
      </Modal>
    </div>
  )
}
