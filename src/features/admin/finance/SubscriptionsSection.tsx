import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import { Select } from '@/components/ui/Select'
import { AdminPagination, AdminStatusPill, DetailRow } from '@/features/admin/components/AdminUi'
import { getSubscriptionStatusMeta } from '@/features/admin/utils/adminLabels'
import { adminFinanceApi, type AdminSubscriptionItem } from '@/features/admin/api/adminFinanceApi'
import { describeError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { formatNumber } from '@/lib/format'

export function SubscriptionsSection({
  subscriptions,
  search,
  status,
  page,
  totalPages,
  loading,
  onSearchChange,
  onStatusChange,
  onPageChange,
  onSubscriptionsChange,
  onBanner,
}: {
  subscriptions: AdminSubscriptionItem[]
  search: string
  status: string
  page: number
  totalPages: number
  loading: boolean
  onSearchChange: (next: string) => void
  onStatusChange: (next: string) => void
  onPageChange: (nextPage: number) => void
  onSubscriptionsChange: (
    updater: (prev: AdminSubscriptionItem[]) => AdminSubscriptionItem[],
  ) => void
  onBanner: (banner: { tone: 'success' | 'error'; message: string }) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <SearchField
        label="جست‌وجوی اشتراک فروشنده"
        placeholder="جست‌وجوی اشتراک فروشنده"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        onClear={() => onSearchChange('')}
        className="bg-surface"
      />
      <Select
        variant="filter"
        label="وضعیت اشتراک"
        value={status}
        onValueChange={(value) => onStatusChange(value)}
        options={[
          { value: 'all', label: 'همه' },
          { value: 'active', label: 'فعال' },
          { value: 'pending_review', label: 'در انتظار بررسی' },
          { value: 'expired', label: 'منقضی‌شده' },
          { value: 'rejected', label: 'ردشده' },
          { value: 'cancelled', label: 'لغوشده' },
        ]}
      />
      {subscriptions.length === 0 ? (
        <StateCard tone="empty" title="اشتراکی پیدا نشد" />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {subscriptions.map((sub) => {
              const statusMeta = getSubscriptionStatusMeta(sub.status)
              return (
                <article
                  key={sub.id}
                  className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-title-md text-primary">{sub.vendorName}</h3>
                    <AdminStatusPill
                      label={statusMeta.label}
                      className={statusMeta.className}
                      fullWidth={false}
                    />
                  </div>
                  <dl className="flex flex-col gap-2">
                    <DetailRow label="طرح">{sub.planName}</DetailRow>
                    <DetailRow label="مبلغ پرداختی">{formatNumber(sub.pricePaid)} تومان</DetailRow>
                    <DetailRow label="شروع">{sub.startsAt}</DetailRow>
                    <DetailRow label="پایان">{sub.endsAt}</DetailRow>
                  </dl>
                  {(sub.status === 'pending_review' ||
                    sub.status === 'pending_upgrade' ||
                    sub.status === 'pending') && (
                    <Button
                      size="md"
                      fullWidth
                      onClick={async () => {
                        try {
                          const updated = await adminFinanceApi.approveSubscriptionUpgrade(sub.id)
                          onSubscriptionsChange((prev) =>
                            prev.map((item) => (item.id === updated.id ? updated : item)),
                          )
                          onBanner({
                            tone: 'success',
                            message: `ارتقای اشتراک ${sub.vendorName} تأیید شد.`,
                          })
                        } catch (caught) {
                          onBanner({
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
    </div>
  )
}
