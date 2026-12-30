import { SearchField } from '@/components/ui/SearchField'
import { AdminPagination, AdminStatusPill } from '@/features/admin/components/AdminUi'
import {
  getTransactionStatusMeta,
  getTransactionTypeLabel,
} from '@/features/admin/utils/adminLabels'
import type { AdminTransactionItem } from '@/features/admin/api/adminFinanceApi'
import { formatNumber } from '@/lib/format'

export function TransactionsSection({
  transactions,
  search,
  page,
  totalPages,
  loading,
  onSearchChange,
  onPageChange,
}: {
  transactions: AdminTransactionItem[]
  search: string
  page: number
  totalPages: number
  loading: boolean
  onSearchChange: (next: string) => void
  onPageChange: (nextPage: number) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <SearchField
        label="جست‌وجوی تراکنش"
        placeholder="جست‌وجوی تراکنش"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        onClear={() => onSearchChange('')}
        className="bg-surface"
      />
      <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 sm:p-5">
        <h2 className="text-title-md text-primary">تراکنش‌ها</h2>
        {transactions.length === 0 ? (
          <p className="text-body-md text-text-secondary">تراکنشی یافت نشد.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {transactions.map((tx, index) => {
              const statusMeta = getTransactionStatusMeta(tx.status)
              const typeLabel = getTransactionTypeLabel(tx.type)
              const hasCustomer = Boolean(tx.customerName?.trim() && tx.customerName.trim() !== '—')
              return (
                <div
                  key={`${tx.type}-${tx.id}-${tx.reference || index}`}
                  className="flex flex-col gap-2 rounded-lg border border-border-default p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-label-lg text-primary">
                        {tx.storeName} · {typeLabel}
                      </p>
                      <AdminStatusPill
                        label={statusMeta.label}
                        className={statusMeta.className}
                        fullWidth={false}
                      />
                    </div>
                    <p className="text-caption text-text-secondary">
                      {hasCustomer ? `${tx.customerName} · ` : ''}
                      {tx.completedAt}
                    </p>
                    {tx.reference && (
                      <p className="text-caption text-text-secondary">
                        کد پیگیری:{' '}
                        <span dir="ltr" className="select-all font-mono">
                          {tx.reference}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="text-start sm:text-end">
                    <p className="text-label-lg text-primary">
                      {formatNumber(tx.totalAmount)} تومان
                    </p>
                    <p className="text-caption text-text-secondary">
                      کمیسیون: {formatNumber(tx.commissionAmount)} تومان
                      {tx.vendorPayout > 0
                        ? ` · سهم فروشگاه: ${formatNumber(tx.vendorPayout)} تومان`
                        : ''}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        <AdminPagination
          page={page}
          totalPages={totalPages}
          disabled={loading}
          onPageChange={onPageChange}
        />
      </section>
    </div>
  )
}
