import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { TextArea } from '@/components/ui/TextArea'
import { AdminPagination, AdminStatusPill, DetailRow } from '@/features/admin/components/AdminUi'
import { getSettlementStatusMeta } from '@/features/admin/utils/adminLabels'
import { adminFinanceApi, type AdminSettlementItem } from '@/features/admin/api/adminFinanceApi'
import { describeError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { formatNumber } from '@/lib/format'

export function SettlementsSection({
  settlements,
  status,
  page,
  totalPages,
  loading,
  onStatusChange,
  onPageChange,
  onSettlementsChange,
  onBanner,
}: {
  settlements: AdminSettlementItem[]
  status: string
  page: number
  totalPages: number
  loading: boolean
  onStatusChange: (next: string) => void
  onPageChange: (nextPage: number) => void
  onSettlementsChange: (updater: (prev: AdminSettlementItem[]) => AdminSettlementItem[]) => void
  onBanner: (banner: { tone: 'success' | 'error'; message: string }) => void
}) {
  const [approveTarget, setApproveTarget] = useState<AdminSettlementItem | null>(null)
  const [rejectTarget, setRejectTarget] = useState<AdminSettlementItem | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [completeTarget, setCompleteTarget] = useState<AdminSettlementItem | null>(null)
  const [referenceCode, setReferenceCode] = useState('')
  const [actingSettlement, setActingSettlement] = useState(false)
  const [dialogError, setDialogError] = useState('')

  return (
    <div className="flex flex-col gap-4">
      <Select
        variant="filter"
        label="وضعیت تسویه"
        value={status}
        onValueChange={(value) => onStatusChange(value)}
        options={[
          { value: 'all', label: 'همه' },
          { value: 'pending', label: 'در انتظار بررسی' },
          { value: 'approved', label: 'تأییدشده' },
          { value: 'paid', label: 'پرداخت‌شده' },
          { value: 'rejected', label: 'ردشده' },
        ]}
      />
      {settlements.length === 0 ? (
        <StateCard tone="empty" title="درخواست تسویه‌ای پیدا نشد" />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {settlements.map((item) => {
              const statusMeta = getSettlementStatusMeta(item.status)
              return (
                <article
                  key={item.id}
                  className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-title-md text-primary">{item.storeName}</h3>
                    <AdminStatusPill
                      label={statusMeta.label}
                      className={statusMeta.className}
                      fullWidth={false}
                    />
                  </div>
                  <dl className="flex flex-col gap-2">
                    <DetailRow label="مالک">{item.vendorName}</DetailRow>
                    <DetailRow label="مبلغ">{formatNumber(item.amount)} تومان</DetailRow>
                    <DetailRow label="شبا">
                      <span dir="ltr" className="select-all font-mono text-xs">
                        {item.iban}
                      </span>
                    </DetailRow>
                    <DetailRow label="تاریخ درخواست">{item.createdAt}</DetailRow>
                    {item.bankReference && (
                      <DetailRow label="کد پیگیری بانکی">
                        <span dir="ltr" className="select-all font-mono text-xs">
                          {item.bankReference}
                        </span>
                      </DetailRow>
                    )}
                    {item.rejectionReason && (
                      <DetailRow label="دلیل رد">{item.rejectionReason}</DetailRow>
                    )}
                  </dl>
                  {item.status === 'pending' && (
                    <div className="grid grid-cols-2 gap-3">
                      <Button
                        variant="destructive"
                        onClick={() => {
                          setDialogError('')
                          setRejectReason('')
                          setRejectTarget(item)
                        }}
                      >
                        رد تسویه
                      </Button>
                      <Button
                        onClick={() => {
                          setDialogError('')
                          setApproveTarget(item)
                        }}
                      >
                        تأیید تسویه
                      </Button>
                    </div>
                  )}
                  {item.status === 'approved' && (
                    <Button
                      fullWidth
                      onClick={() => {
                        setDialogError('')
                        setReferenceCode('')
                        setCompleteTarget(item)
                      }}
                    >
                      ثبت تکمیل تسویه
                    </Button>
                  )}
                </article>
              )
            })}
          </div>
          <AdminPagination
            page={page}
            totalPages={totalPages}
            disabled={loading}
            onPageChange={onPageChange}
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(approveTarget)}
        onClose={() => !actingSettlement && setApproveTarget(null)}
        onConfirm={async () => {
          if (!approveTarget) return
          setActingSettlement(true)
          setDialogError('')
          try {
            const updated = await adminFinanceApi.approveSettlement(approveTarget.id)
            onSettlementsChange((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
            onBanner({
              tone: 'success',
              message: `درخواست تسویه ${approveTarget.storeName} تأیید شد.`,
            })
            setApproveTarget(null)
          } catch (caught) {
            setDialogError(describeError(caught, 'تأیید تسویه انجام نشد.').message)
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
        error={dialogError}
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => !actingSettlement && setRejectTarget(null)}
        title="رد تسویه"
        preventClose={actingSettlement}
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
                setDialogError('')
                try {
                  const updated = await adminFinanceApi.rejectSettlement(
                    rejectTarget.id,
                    rejectReason.trim(),
                  )
                  onSettlementsChange((prev) =>
                    prev.map((s) => (s.id === updated.id ? updated : s)),
                  )
                  onBanner({
                    tone: 'success',
                    message: `درخواست تسویه ${rejectTarget.storeName} رد شد.`,
                  })
                  setRejectTarget(null)
                } catch (caught) {
                  setDialogError(describeError(caught, 'رد تسویه انجام نشد.').message)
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
        {dialogError && <InlineAlert tone="error">{dialogError}</InlineAlert>}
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
        preventClose={actingSettlement}
        footer={
          <>
            <Button
              fullWidth
              isLoading={actingSettlement}
              disabled={!referenceCode.trim()}
              onClick={async () => {
                if (!completeTarget) return
                setActingSettlement(true)
                setDialogError('')
                try {
                  const updated = await adminFinanceApi.completeSettlement(
                    completeTarget.id,
                    referenceCode.trim(),
                  )
                  onSettlementsChange((prev) =>
                    prev.map((s) => (s.id === updated.id ? updated : s)),
                  )
                  onBanner({
                    tone: 'success',
                    message: `تسویه ${completeTarget.storeName} تکمیل شد.`,
                  })
                  setCompleteTarget(null)
                } catch (caught) {
                  setDialogError(describeError(caught, 'ثبت تکمیل تسویه انجام نشد.').message)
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
        {dialogError && <InlineAlert tone="error">{dialogError}</InlineAlert>}
        <Input
          label="کد پیگیری بانکی"
          required
          dir="ltr"
          value={referenceCode}
          onChange={(e) => setReferenceCode(e.target.value)}
          placeholder="مثال: ۱۲۳۴۵۶۷۸۹۰"
        />
      </Modal>
    </div>
  )
}
