import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { TextArea } from '@/components/ui/TextArea'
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

type PlanItem = {
  id: string
  name: string
  monthlyPrice: number
  commissionPercent: number
  maxProducts: number
  activeVendors: number
  description: string
}

type SubscriptionItem = {
  id: string
  storeName: string
  ownerName: string
  planName: string
  commissionPercent: number
  periodLabel: string
  remainingDays: number
  status: 'active' | 'pending_upgrade' | 'expired'
  upgradeTarget?: string
}

type SettlementItem = {
  id: string
  storeName: string
  ownerName: string
  amount: number
  iban: string
  requestedAt: string
  status: 'pending' | 'approved' | 'completed' | 'rejected'
  referenceCode?: string
  rejectReason?: string
}

const INITIAL_PLANS: PlanItem[] = [
  {
    id: 'plan-basic',
    name: 'پایه',
    monthlyPrice: 0,
    commissionPercent: 15,
    maxProducts: 5,
    activeVendors: 18,
    description: 'مناسب فروشگاه‌های تازه‌وارد با کارمزد استاندارد.',
  },
  {
    id: 'plan-pro',
    name: 'حرفه‌ای',
    monthlyPrice: 490000,
    commissionPercent: 10,
    maxProducts: 25,
    activeVendors: 9,
    description: 'کاهش کارمزد و نمایش اولویت‌دار در جست‌وجو.',
  },
  {
    id: 'plan-enterprise',
    name: 'ویژه',
    monthlyPrice: 990000,
    commissionPercent: 7,
    maxProducts: 100,
    activeVendors: 3,
    description: 'پشتیبانی اختصاصی و کمترین نرخ کمیسیون.',
  },
]

const INITIAL_SUBSCRIPTIONS: SubscriptionItem[] = [
  {
    id: 'sub-1',
    storeName: 'نان صبحگاهی',
    ownerName: 'آیدا کریمی',
    planName: 'پایه',
    commissionPercent: 15,
    periodLabel: '۱ مهر تا ۳۰ مهر ۱۴۰۵',
    remainingDays: 3,
    status: 'pending_upgrade',
    upgradeTarget: 'حرفه‌ای',
  },
  {
    id: 'sub-2',
    storeName: 'قنادی بهار',
    ownerName: 'سمیرا محمدی',
    planName: 'حرفه‌ای',
    commissionPercent: 10,
    periodLabel: '۱۰ مهر تا ۱۰ آبان ۱۴۰۵',
    remainingDays: 14,
    status: 'active',
  },
]

const INITIAL_SETTLEMENTS: SettlementItem[] = [
  {
    id: 'set-1',
    storeName: 'نان صبحگاهی',
    ownerName: 'آیدا کریمی',
    amount: 2450000,
    iban: 'IR120170000000123456789012',
    requestedAt: '۲۷ مهر ۱۴۰۵',
    status: 'pending',
  },
  {
    id: 'set-2',
    storeName: 'خواربار کاسپین',
    ownerName: 'رضا حسینی',
    amount: 1820000,
    iban: 'IR550120000000987654321098',
    requestedAt: '۲۵ مهر ۱۴۰۵',
    status: 'approved',
  },
]

const PREVIEW_TRANSACTIONS = [
  {
    id: 'tx-101',
    storeName: 'نان صبحگاهی',
    type: 'فروش بسته',
    gross: 80000,
    commission: 12000,
    net: 68000,
    date: '۲۷ مهر ۱۴۰۵',
    status: 'موفق',
  },
  {
    id: 'tx-102',
    storeName: 'قنادی بهار',
    type: 'تمدید اشتراک',
    gross: 490000,
    commission: 490000,
    net: 0,
    date: '۲۶ مهر ۱۴۰۵',
    status: 'موفق',
  },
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
  const [banner, setBanner] = useState<string | null>(null)
  const [period, setPeriod] = useState('month')

  // Plans state
  const [plans, setPlans] = useState<PlanItem[]>(INITIAL_PLANS)
  const [planModal, setPlanModal] = useState<{ open: boolean; editing: PlanItem | null }>({
    open: false,
    editing: null,
  })
  const [planName, setPlanName] = useState('')
  const [planPrice, setPlanPrice] = useState('')
  const [planCommission, setPlanCommission] = useState('')
  const [planMaxProducts, setPlanMaxProducts] = useState('')
  const [planDesc, setPlanDesc] = useState('')

  // Commission state
  const [defaultCommission, setDefaultCommission] = useState('15')
  const [editingCommission, setEditingCommission] = useState(false)

  // Subscriptions state
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>(INITIAL_SUBSCRIPTIONS)
  const [subSearch, setSubSearch] = useState('')
  const [subStatus, setSubStatus] = useState('all')

  // Transactions state
  const [txSearch, setTxSearch] = useState('')

  // Settlements state
  const [settlements, setSettlements] = useState<SettlementItem[]>(INITIAL_SETTLEMENTS)
  const [settleStatus, setSettleStatus] = useState('all')
  const [approveTarget, setApproveTarget] = useState<SettlementItem | null>(null)
  const [rejectTarget, setRejectTarget] = useState<SettlementItem | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [completeTarget, setCompleteTarget] = useState<SettlementItem | null>(null)
  const [referenceCode, setReferenceCode] = useState('')

  useEffect(() => {
    const label = FINANCE_TABS.find(([key]) => key === section)?.[1] ?? 'مالی'
    const previousTitle = document.title
    document.title = `مالی · ${label} | ته‌دیگ`
    return () => {
      document.title = previousTitle
    }
  }, [section])

  function openPlanModal(editing: PlanItem | null) {
    setPlanName(editing?.name ?? '')
    setPlanPrice(editing ? String(editing.monthlyPrice) : '')
    setPlanCommission(editing ? String(editing.commissionPercent) : '')
    setPlanMaxProducts(editing ? String(editing.maxProducts) : '')
    setPlanDesc(editing?.description ?? '')
    setPlanModal({ open: true, editing })
  }

  function handleSavePlan(event: FormEvent) {
    event.preventDefault()
    const payload: PlanItem = {
      id: planModal.editing?.id ?? `plan-${Date.now()}`,
      name: planName.trim() || 'طرح جدید',
      monthlyPrice: Number(planPrice) || 0,
      commissionPercent: Number(planCommission) || 0,
      maxProducts: Number(planMaxProducts) || 1,
      activeVendors: planModal.editing?.activeVendors ?? 0,
      description: planDesc.trim(),
    }
    setPlans((prev) =>
      planModal.editing
        ? prev.map((p) => (p.id === payload.id ? payload : p))
        : [...prev, payload],
    )
    setPlanModal({ open: false, editing: null })
    setBanner(planModal.editing ? 'طرح اشتراک ویرایش شد.' : 'طرح اشتراک جدید ایجاد شد.')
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

      {banner && <InlineAlert tone="success">{banner}</InlineAlert>}

      {section === 'overview' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-title-md text-primary">مرور کلی مالی</h2>
            <div className="w-48">
              <Select
                label="بازه زمانی"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                options={[
                  { value: 'week', label: '۷ روز گذشته' },
                  { value: 'month', label: 'مهر ۱۴۰۵' },
                  { value: 'quarter', label: 'فصل پاییز' },
                ]}
              />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="فروش ناخالص" value={`${formatNumber(18450000)} تومان`} />
            <StatCard label="کمیسیون پلتفرم" value={`${formatNumber(2150000)} تومان`} />
            <StatCard label="تسویه‌های معلق" value={`${formatNumber(4270000)} تومان`} />
            <StatCard label="اشتراک‌های فعال" value={formatNumber(30)} />
          </dl>

          <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
            <h3 className="text-title-md text-primary">روند درآمد دوره‌ای</h3>
            <div className="grid grid-cols-5 items-end gap-3 pt-4">
              {[
                { label: '۲۳ مهر', height: 'h-20', value: '۲.۱M' },
                { label: '۲۴ مهر', height: 'h-28', value: '۳.۴M' },
                { label: '۲۵ مهر', height: 'h-24', value: '۲.۸M' },
                { label: '۲۶ مهر', height: 'h-36', value: '۴.۶M' },
                { label: '۲۷ مهر', height: 'h-32', value: '۴.۱M' },
              ].map((bar) => (
                <div key={bar.label} className="flex flex-col items-center gap-2">
                  <span className="text-caption text-text-secondary">{toPersianDigits(bar.value)}</span>
                  <div className={`w-full max-w-12 rounded-t-md bg-primary/80 ${bar.height}`} />
                  <span className="text-caption text-text-secondary">{bar.label}</span>
                </div>
              ))}
            </div>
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
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {plans.map((plan) => (
              <article
                key={plan.id}
                className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5"
              >
                <h3 className="text-title-md text-primary">{plan.name}</h3>
                <p className="text-title-xl text-primary">
                  {plan.monthlyPrice === 0 ? 'رایگان' : `${formatNumber(plan.monthlyPrice)} تومان`}
                </p>
                <p className="text-body-md text-text-secondary">{plan.description}</p>
                <dl className="flex flex-col gap-2">
                  <DetailRow label="کمیسیون">{toPersianDigits(plan.commissionPercent)}٪</DetailRow>
                  <DetailRow label="سقف محصول">{formatNumber(plan.maxProducts)}</DetailRow>
                  <DetailRow label="فروشندگان فعال">{formatNumber(plan.activeVendors)}</DetailRow>
                </dl>
                <Button variant="secondary" fullWidth onClick={() => openPlanModal(plan)}>
                  ویرایش طرح
                </Button>
              </article>
            ))}
          </div>
        </div>
      )}

      {section === 'commission' && (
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
            <DetailRow label="نرخ کمیسیون پیش‌فرض">{toPersianDigits(defaultCommission)}٪</DetailRow>
            <DetailRow label="کمیسیون نانوایی و قنادی">۱۰٪</DetailRow>
            <DetailRow label="کمیسیون رستوران و غذای آماده">۱۵٪</DetailRow>
          </dl>
          {editingCommission && (
            <form
              className="flex flex-col gap-3 border-t border-border-default pt-4 sm:flex-row sm:items-end"
              onSubmit={(e) => {
                e.preventDefault()
                setEditingCommission(false)
                setBanner('نرخ کمیسیون پیش‌فرض به‌روزرسانی شد.')
              }}
            >
              <div className="flex-1">
                <Input
                  label="نرخ کمیسیون پیش‌فرض (درصد)"
                  type="number"
                  min={0}
                  max={50}
                  value={defaultCommission}
                  onChange={(e) => setDefaultCommission(e.target.value)}
                />
              </div>
              <Button type="submit" size="md">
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
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {subscriptions
              .filter((s) => (subStatus === 'all' ? true : s.status === subStatus))
              .filter((s) =>
                subSearch.trim()
                  ? s.storeName.includes(subSearch.trim()) || s.ownerName.includes(subSearch.trim())
                  : true,
              )
              .map((sub) => (
                <article
                  key={sub.id}
                  className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-title-md text-primary">{sub.storeName}</h3>
                    <span
                      className={`rounded-sm px-2.5 py-1 text-caption ${
                        sub.status === 'pending_upgrade'
                          ? 'bg-accent-subtle text-warning'
                          : 'bg-surface-sage text-success'
                      }`}
                    >
                      {sub.status === 'pending_upgrade' ? 'در انتظار ارتقا' : 'فعال'}
                    </span>
                  </div>
                  <dl className="flex flex-col gap-2">
                    <DetailRow label="مالک">{sub.ownerName}</DetailRow>
                    <DetailRow label="پلن فعلی">{sub.planName}</DetailRow>
                    <DetailRow label="کمیسیون">{toPersianDigits(sub.commissionPercent)}٪</DetailRow>
                    <DetailRow label="دوره">{sub.periodLabel}</DetailRow>
                    <DetailRow label="باقی‌مانده">{formatNumber(sub.remainingDays)} روز</DetailRow>
                    {sub.upgradeTarget && (
                      <DetailRow label="درخواست ارتقا">{sub.upgradeTarget}</DetailRow>
                    )}
                  </dl>
                  {sub.status === 'pending_upgrade' && (
                    <Button
                      size="md"
                      fullWidth
                      onClick={() => {
                        setSubscriptions((prev) =>
                          prev.map((item) =>
                            item.id === sub.id
                              ? {
                                  ...item,
                                  planName: sub.upgradeTarget ?? item.planName,
                                  status: 'active',
                                  upgradeTarget: undefined,
                                }
                              : item,
                          ),
                        )
                        setBanner(`ارتقای اشتراک ${sub.storeName} تأیید شد.`)
                      }}
                    >
                      تأیید ارتقا
                    </Button>
                  )}
                </article>
              ))}
          </div>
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
            <div className="flex flex-col gap-3">
              {PREVIEW_TRANSACTIONS.filter((t) =>
                txSearch.trim() ? t.storeName.includes(txSearch.trim()) : true,
              ).map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col gap-2 rounded-lg border border-border-default p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-label-lg text-primary">
                      {tx.storeName} · {tx.type}
                    </p>
                    <p className="text-caption text-text-secondary">
                      {tx.date} · {tx.status}
                    </p>
                  </div>
                  <div className="text-end">
                    <p className="text-label-lg text-primary">{formatNumber(tx.gross)} تومان</p>
                    <p className="text-caption text-text-secondary">
                      کمیسیون: {formatNumber(tx.commission)} تومان
                    </p>
                  </div>
                </div>
              ))}
            </div>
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
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {settlements
              .filter((s) => (settleStatus === 'all' ? true : s.status === settleStatus))
              .map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5"
                >
                  <h3 className="text-title-md text-primary">{item.storeName}</h3>
                  <dl className="flex flex-col gap-2">
                    <DetailRow label="مالک">{item.ownerName}</DetailRow>
                    <DetailRow label="مبلغ">{formatNumber(item.amount)} تومان</DetailRow>
                    <DetailRow label="شبا">
                      <span dir="ltr">{item.iban}</span>
                    </DetailRow>
                    <DetailRow label="تاریخ درخواست">{item.requestedAt}</DetailRow>
                    <DetailRow label="وضعیت">
                      {item.status === 'pending'
                        ? 'در انتظار بررسی'
                        : item.status === 'approved'
                          ? 'تأییدشده'
                          : item.status === 'completed'
                            ? 'تکمیل‌شده'
                            : 'ردشده'}
                    </DetailRow>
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
        </div>
      )}

      {section === 'reports' && (
        <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-title-md text-primary">گزارش مالی</h2>
            <Button variant="secondary" size="sm" onClick={() => setBanner('گزارش مالی آماده شد.')}>
              خروجی گزارش
            </Button>
          </div>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="کل درآمد پلتفرم" value={`${formatNumber(2150000)} تومان`} />
            <StatCard label="کل تسویه‌شده" value={`${formatNumber(9800000)} تومان`} />
            <StatCard label="تراکنش‌های موفق" value={formatNumber(142)} />
          </dl>
        </section>
      )}

      <Modal
        open={planModal.open}
        onClose={() => setPlanModal({ open: false, editing: null })}
        title={planModal.editing ? 'ویرایش طرح' : 'ساخت طرح جدید'}
        footer={
          <>
            <Button type="submit" form="admin-plan-form" fullWidth>
              ذخیره
            </Button>
            <Button
              variant="secondary"
              fullWidth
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
        onClose={() => setApproveTarget(null)}
        onConfirm={() => {
          if (!approveTarget) return
          setSettlements((prev) =>
            prev.map((s) => (s.id === approveTarget.id ? { ...s, status: 'approved' } : s)),
          )
          setBanner(`درخواست تسویه ${approveTarget.storeName} تأیید شد.`)
          setApproveTarget(null)
        }}
        title="تأیید تسویه"
        description={
          approveTarget
            ? `${approveTarget.storeName} · ${formatNumber(approveTarget.amount)} تومان`
            : ''
        }
        cancelLabel="لغو"
        confirmLabel="تأیید"
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="رد تسویه"
        footer={
          <>
            <Button
              variant="destructive"
              fullWidth
              disabled={rejectReason.trim().length < 5}
              onClick={() => {
                if (!rejectTarget) return
                setSettlements((prev) =>
                  prev.map((s) =>
                    s.id === rejectTarget.id
                      ? { ...s, status: 'rejected', rejectReason: rejectReason.trim() }
                      : s,
                  ),
                )
                setBanner(`درخواست تسویه ${rejectTarget.storeName} رد شد.`)
                setRejectTarget(null)
              }}
            >
              رد تسویه
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setRejectTarget(null)}>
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
        onClose={() => setCompleteTarget(null)}
        title="ثبت تکمیل تسویه"
        footer={
          <>
            <Button
              fullWidth
              disabled={!referenceCode.trim()}
              onClick={() => {
                if (!completeTarget) return
                setSettlements((prev) =>
                  prev.map((s) =>
                    s.id === completeTarget.id
                      ? { ...s, status: 'completed', referenceCode: referenceCode.trim() }
                      : s,
                  ),
                )
                setBanner(`تسویه ${completeTarget.storeName} تکمیل شد.`)
                setCompleteTarget(null)
              }}
            >
              ثبت تکمیل
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setCompleteTarget(null)}>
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
