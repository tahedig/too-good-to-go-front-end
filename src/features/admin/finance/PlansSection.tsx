import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { TextArea } from '@/components/ui/TextArea'
import { AdminStatusPill, DetailRow } from '@/features/admin/components/AdminUi'
import { adminFinanceApi, type AdminPlanItem } from '@/features/admin/api/adminFinanceApi'
import { describeError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'

export function PlansSection({
  plans,
  onPlansChange,
  onBanner,
}: {
  plans: AdminPlanItem[]
  onPlansChange: (updater: (prev: AdminPlanItem[]) => AdminPlanItem[]) => void
  onBanner: (banner: { tone: 'success' | 'error'; message: string }) => void
}) {
  const [planModal, setPlanModal] = useState<{ open: boolean; editing: AdminPlanItem | null }>({
    open: false,
    editing: null,
  })
  const [planName, setPlanName] = useState('')
  const [planPrice, setPlanPrice] = useState('')
  const [planCommission, setPlanCommission] = useState('')
  const [planMaxProducts, setPlanMaxProducts] = useState('')
  const [planDesc, setPlanDesc] = useState('')
  const [planIsActive, setPlanIsActive] = useState(true)
  const [savingPlan, setSavingPlan] = useState(false)
  const [modalError, setModalError] = useState('')

  const [pendingToggle, setPendingToggle] = useState<AdminPlanItem | null>(null)
  const [toggling, setToggling] = useState(false)
  const [toggleError, setToggleError] = useState('')

  function openPlanModal(editing: AdminPlanItem | null) {
    setPlanName(editing?.name ?? '')
    setPlanPrice(editing ? String(editing.monthlyPrice) : '')
    setPlanCommission(editing ? String(editing.commissionPercent) : '')
    setPlanMaxProducts(editing ? String(editing.maxProducts) : '')
    setPlanDesc(editing?.description ?? '')
    setPlanIsActive(editing ? editing.isActive : true)
    setModalError('')
    setPlanModal({ open: true, editing })
  }

  async function handleSavePlan(event: FormEvent) {
    event.preventDefault()
    const monthlyPrice = Number(planPrice)
    const commissionPercent = Number(planCommission)
    const maxProducts = Number(planMaxProducts)

    if (monthlyPrice < 0 || Number.isNaN(monthlyPrice)) {
      setModalError('قیمت ماهانه نمی‌تواند منفی باشد.')
      return
    }
    if (commissionPercent < 0 || commissionPercent > 100 || Number.isNaN(commissionPercent)) {
      setModalError('درصد کمیسیون باید بین ۰ تا ۱۰۰ باشد.')
      return
    }
    if (maxProducts < 1 || Number.isNaN(maxProducts)) {
      setModalError('حداکثر تعداد محصول باید حداقل ۱ باشد.')
      return
    }

    setSavingPlan(true)
    setModalError('')
    try {
      const payload = {
        name: planName.trim(),
        monthly_price: monthlyPrice,
        commission_percent: commissionPercent,
        max_products: maxProducts,
        description: planDesc.trim(),
        is_active: planIsActive,
      }
      const saved = planModal.editing
        ? await adminFinanceApi.updatePlan(planModal.editing.id, payload)
        : await adminFinanceApi.createPlan(payload)
      onPlansChange((prev) =>
        planModal.editing
          ? prev.map((p) => (p.id === saved.id ? saved : p))
          : [...prev, saved],
      )
      setPlanModal({ open: false, editing: null })
      onBanner({
        tone: 'success',
        message: planModal.editing ? 'طرح اشتراک ویرایش شد.' : 'طرح اشتراک جدید ایجاد شد.',
      })
    } catch (caught) {
      setModalError(describeError(caught, 'ذخیره طرح انجام نشد.').message)
    } finally {
      setSavingPlan(false)
    }
  }

  async function handleConfirmToggle() {
    if (!pendingToggle) return
    const nextActive = !pendingToggle.isActive
    setToggling(true)
    setToggleError('')
    try {
      const updated = await adminFinanceApi.updatePlan(pendingToggle.id, { is_active: nextActive })
      onPlansChange((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      setPendingToggle(null)
      onBanner({
        tone: 'success',
        message: nextActive
          ? `طرح «${updated.name}» فعال شد.`
          : `طرح «${updated.name}» غیرفعال شد.`,
      })
    } catch (caught) {
      setToggleError(describeError(caught, 'تغییر وضعیت طرح انجام نشد.').message)
    } finally {
      setToggling(false)
    }
  }

  return (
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
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-title-md text-primary">{plan.name}</h3>
                <AdminStatusPill
                  label={plan.isActive ? 'فعال' : 'غیرفعال'}
                  className={
                    plan.isActive ? 'bg-surface-sage text-success' : 'bg-error-subtle text-error'
                  }
                  fullWidth={false}
                />
              </div>
              <p className="text-title-xl text-primary">
                {plan.monthlyPrice === 0
                  ? 'رایگان'
                  : `${formatNumber(plan.monthlyPrice)} تومان`}
              </p>
              {plan.description && (
                <p className="text-body-md text-text-secondary">{plan.description}</p>
              )}
              <dl className="flex flex-col gap-2">
                <DetailRow label="کمیسیون">{toPersianDigits(plan.commissionPercent)}٪</DetailRow>
                <DetailRow label="سقف محصول">{formatNumber(plan.maxProducts)}</DetailRow>
              </dl>
              <div className="mt-auto grid grid-cols-2 gap-3">
                <Button variant="secondary" size="md" onClick={() => openPlanModal(plan)}>
                  ویرایش
                </Button>
                <Button
                  variant={plan.isActive ? 'destructive' : 'primary'}
                  size="md"
                  onClick={() => {
                    setToggleError('')
                    setPendingToggle(plan)
                  }}
                >
                  {plan.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={planModal.open}
        onClose={() => !savingPlan && setPlanModal({ open: false, editing: null })}
        title={planModal.editing ? 'ویرایش طرح' : 'ساخت طرح جدید'}
        preventClose={savingPlan}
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
        {modalError && <InlineAlert tone="error">{modalError}</InlineAlert>}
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
            min={0}
            required
            value={planPrice}
            onChange={(e) => setPlanPrice(e.target.value)}
          />
          <Input
            label="درصد کمیسیون"
            type="number"
            min={0}
            max={100}
            required
            value={planCommission}
            onChange={(e) => setPlanCommission(e.target.value)}
          />
          <Input
            label="حداکثر تعداد محصول"
            type="number"
            min={1}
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
          <label className="flex items-center justify-between gap-3 rounded-md border border-border-default p-3 text-label-md text-primary">
            <span>طرح فعال باشد</span>
            <input
              type="checkbox"
              checked={planIsActive}
              onChange={(e) => setPlanIsActive(e.target.checked)}
              className="size-5 accent-primary"
            />
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        onClose={() => !toggling && setPendingToggle(null)}
        onConfirm={handleConfirmToggle}
        title={pendingToggle?.isActive ? 'طرح غیرفعال شود؟' : 'طرح فعال شود؟'}
        description={
          pendingToggle ? (
            <>
              {pendingToggle.name}
              <br />
              {pendingToggle.isActive
                ? 'با غیرفعال‌سازی، امکان انتخاب این طرح برای اشتراک‌های جدید متوقف می‌شود و اشتراک‌های فعلی تحت تأثیر قرار نمی‌گیرند.'
                : 'پس از فعال‌سازی، این طرح دوباره قابل انتخاب خواهد بود.'}
            </>
          ) : (
            ''
          )
        }
        cancelLabel="لغو"
        confirmLabel={pendingToggle?.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        tone={pendingToggle?.isActive ? 'destructive' : 'default'}
        isLoading={toggling}
        error={toggleError}
      />
    </div>
  )
}
