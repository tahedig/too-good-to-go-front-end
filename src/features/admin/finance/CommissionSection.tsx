import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Input } from '@/components/ui/Input'
import { DetailRow } from '@/features/admin/components/AdminUi'
import { adminFinanceApi, type AdminCommissionSettings } from '@/features/admin/api/adminFinanceApi'
import { describeError } from '@/features/vendor-approval/errors'
import { toPersianDigits } from '@/lib/digits'

export function CommissionSection({
  commission,
  onCommissionChange,
  onBanner,
}: {
  commission: AdminCommissionSettings
  onCommissionChange: (next: AdminCommissionSettings) => void
  onBanner: (banner: { tone: 'success' | 'error'; message: string }) => void
}) {
  const [defaultCommissionInput, setDefaultCommissionInput] = useState(
    String(commission.defaultPercent),
  )
  const [editingCommission, setEditingCommission] = useState(false)
  const [savingCommission, setSavingCommission] = useState(false)
  const [formError, setFormError] = useState('')

  async function handleSaveCommission(event: FormEvent) {
    event.preventDefault()
    const nextPercent = Number(defaultCommissionInput)
    if (Number.isNaN(nextPercent) || nextPercent < 0 || nextPercent > 50) {
      setFormError('نرخ کمیسیون باید بین ۰ تا ۵۰ درصد باشد.')
      return
    }
    setSavingCommission(true)
    setFormError('')
    try {
      const updated = await adminFinanceApi.updateCommission({
        default_percent: nextPercent,
      })
      onCommissionChange(updated)
      setDefaultCommissionInput(String(updated.defaultPercent))
      setEditingCommission(false)
      onBanner({ tone: 'success', message: 'نرخ کمیسیون پیش‌فرض به‌روزرسانی شد.' })
    } catch (caught) {
      setFormError(describeError(caught, 'به‌روزرسانی کمیسیون انجام نشد.').message)
    } finally {
      setSavingCommission(false)
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-title-md text-primary">مدیریت کمیسیون</h2>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setFormError('')
            setDefaultCommissionInput(String(commission.defaultPercent))
            setEditingCommission((v) => !v)
          }}
        >
          {editingCommission ? 'لغو' : 'ویرایش نرخ پایه'}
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
          className="flex flex-col gap-3 border-t border-border-default pt-4"
          onSubmit={handleSaveCommission}
        >
          {formError && <InlineAlert tone="error">{formError}</InlineAlert>}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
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
          </div>
        </form>
      )}
    </section>
  )
}
