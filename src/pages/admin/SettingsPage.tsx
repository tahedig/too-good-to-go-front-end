import { useEffect, useState } from 'react'
import { SearchField } from '@/components/ui/SearchField'
import { AdminAccountCard } from '@/features/admin/AdminAccountCard'
import { AdminErrorCard, AdminPagination } from '@/features/admin/components/AdminUi'
import { useDocumentTitle } from '@/features/admin/utils/useDocumentTitle'
import {
  getActivityActionLabel,
  getActivityEntityLabel,
} from '@/features/admin/utils/adminLabels'
import {
  adminSupportSettingsApi,
  type AdminActivityLogItem,
} from '@/features/admin/api/adminSupportSettingsApi'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { toPersianDigits } from '@/lib/digits'

type SettingsTab = 'account' | 'activity'

const PAGE_SIZE = 20

export default function AdminSettingsPage() {
  useDocumentTitle('تنظیمات')

  const [tab, setTab] = useState<SettingsTab>('account')
  const [reloadCount, setReloadCount] = useState(0)
  const [activitySearch, setActivitySearch] = useState('')
  const [activityPage, setActivityPage] = useState(1)
  const [activityTotal, setActivityTotal] = useState(0)
  const [activityItems, setActivityItems] = useState<AdminActivityLogItem[]>([])
  const [loadingActivity, setLoadingActivity] = useState(false)
  const [activityError, setActivityError] = useState<DescribedError | null>(null)

  useEffect(() => {
    if (tab !== 'activity') return
    let active = true
    const timer = setTimeout(() => {
      setLoadingActivity(true)
      setActivityError(null)
      adminSupportSettingsApi
        .listActivity({ search: activitySearch, page: activityPage, limit: PAGE_SIZE })
        .then((res) => {
          if (!active) return
          setActivityItems(res.items)
          setActivityTotal(res.total)
        })
        .catch((caught) => {
          if (active) setActivityError(describeError(caught, 'بارگذاری فعالیت‌ها انجام نشد.'))
        })
        .finally(() => {
          if (active) setLoadingActivity(false)
        })
    }, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [tab, activitySearch, activityPage, reloadCount])

  const totalPages = Math.max(1, Math.ceil(activityTotal / PAGE_SIZE))

  return (
    <div className="mx-auto flex w-full max-w-260 flex-col gap-4">
      <h1 className="sr-only">تنظیمات</h1>

      <div
        role="tablist"
        aria-label="بخش‌های تنظیمات"
        className="grid grid-cols-2 gap-2 rounded-lg border border-border-default bg-surface p-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'account'}
          onClick={() => setTab('account')}
          className={`h-10 rounded-md text-label-md font-semibold transition-colors ${
            tab === 'account'
              ? 'bg-surface-sage text-primary'
              : 'text-text-secondary hover:bg-surface-secondary'
          }`}
        >
          حساب مدیر
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'activity'}
          onClick={() => setTab('activity')}
          className={`h-10 rounded-md text-label-md font-semibold transition-colors ${
            tab === 'activity'
              ? 'bg-surface-sage text-primary'
              : 'text-text-secondary hover:bg-surface-secondary'
          }`}
        >
          فعالیت مدیریت
        </button>
      </div>

      {tab === 'account' && (
        <div className="mx-auto w-full max-w-160">
          <AdminAccountCard />
        </div>
      )}

      {tab === 'activity' && (
        <div className="flex flex-col gap-4">
          <SearchField
            label="جست‌وجو در فعالیت‌ها"
            placeholder="جست‌وجو در فعالیت‌ها"
            value={activitySearch}
            onChange={(e) => {
              setActivitySearch(e.target.value)
              setActivityPage(1)
            }}
            onClear={() => {
              setActivitySearch('')
              setActivityPage(1)
            }}
            className="bg-surface"
          />

          {activityError ? (
            <AdminErrorCard
              title="فعالیت‌ها بارگذاری نشد"
              error={activityError}
              onRetry={() => setReloadCount((c) => c + 1)}
            />
          ) : loadingActivity && activityItems.length === 0 ? (
            <div className="h-48 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
          ) : (
            <section className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-5">
              <h2 className="text-title-md text-primary">گزارش فعالیت مدیریت</h2>
              {activityItems.length === 0 ? (
                <p className="text-body-md text-text-secondary">فعالیتی ثبت نشده است.</p>
              ) : (
                activityItems.map((item) => {
                  const actionLabel = getActivityActionLabel(item.action)
                  const entityLabel = getActivityEntityLabel(item.entityType)
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-1.5 rounded-lg border border-border-default p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex flex-col gap-1">
                        <p className="text-label-lg text-primary">
                          {actionLabel}
                          {entityLabel ? ` · ${entityLabel}` : ''}
                        </p>
                        <p className="text-caption text-text-secondary">
                          {item.adminName}
                          {item.ip ? ` · ${toPersianDigits(item.ip)}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-caption text-text-secondary">
                        {item.createdAt}
                      </span>
                    </div>
                  )
                })
              )}
              <AdminPagination
                page={activityPage}
                totalPages={totalPages}
                disabled={loadingActivity}
                onPageChange={setActivityPage}
              />
            </section>
          )}
        </div>
      )}
    </div>
  )
}
