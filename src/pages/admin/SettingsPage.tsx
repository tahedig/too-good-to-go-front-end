import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Input } from '@/components/ui/Input'
import { SearchField } from '@/components/ui/SearchField'
import { adminAuthApi } from '@/features/auth/api/adminAuthApi'
import {
  adminSupportSettingsApi,
  type AdminActivityLogItem,
} from '@/features/admin/api/adminSupportSettingsApi'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { AccountPreferences } from '@/features/theme/AccountPreferences'

type SettingsTab = 'account' | 'activity'

export default function AdminSettingsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const loginReturnTo = encodeURIComponent(location.pathname + location.search)
  const session = adminAuthApi.getStoredSession()

  const [tab, setTab] = useState<SettingsTab>('account')
  const [reloadCount, setReloadCount] = useState(0)
  const [supportPhone, setSupportPhone] = useState('')
  const [cancelWindowHours, setCancelWindowHours] = useState('2')
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [loadingSettings, setLoadingSettings] = useState(true)
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsError, setSettingsError] = useState<DescribedError | null>(null)

  const [activitySearch, setActivitySearch] = useState('')
  const [activityItems, setActivityItems] = useState<AdminActivityLogItem[]>([])
  const [loadingActivity, setLoadingActivity] = useState(false)
  const [activityError, setActivityError] = useState<DescribedError | null>(null)
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'تنظیمات | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    if (tab !== 'account') return
    let active = true
    adminSupportSettingsApi
      .getSettings()
      .then((dto) => {
        if (!active) return
        setSettingsError(null)
        setSupportPhone(dto.supportPhone)
        setCancelWindowHours(String(dto.cancelWindowHours))
        setMaintenanceMode(dto.maintenanceMode)
      })
      .catch((caught) => {
        if (active) setSettingsError(describeError(caught, 'بارگذاری تنظیمات انجام نشد.'))
      })
      .finally(() => {
        if (active) setLoadingSettings(false)
      })
    return () => {
      active = false
    }
  }, [tab, reloadCount])

  useEffect(() => {
    if (tab !== 'activity') return
    let active = true
    const timer = setTimeout(() => {
      setLoadingActivity(true)
      setActivityError(null)
      adminSupportSettingsApi
        .listActivity({ search: activitySearch })
        .then((res) => {
          if (active) setActivityItems(res.items)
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
  }, [tab, activitySearch, reloadCount])

  async function handleSaveSettings(event: FormEvent) {
    event.preventDefault()
    setSavingSettings(true)
    try {
      const updated = await adminSupportSettingsApi.updateSettings({
        support_phone: supportPhone.trim(),
        cancel_window_hours: Number(cancelWindowHours) || 0,
        maintenance_mode: maintenanceMode,
      })
      setSupportPhone(updated.supportPhone)
      setCancelWindowHours(String(updated.cancelWindowHours))
      setMaintenanceMode(updated.maintenanceMode)
      setBanner({ tone: 'success', message: 'تنظیمات پلتفرم ذخیره شد.' })
    } catch (caught) {
      setBanner({
        tone: 'error',
        message: describeError(caught, 'ذخیره تنظیمات انجام نشد.').message,
      })
    } finally {
      setSavingSettings(false)
    }
  }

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

      {banner && <InlineAlert tone={banner.tone}>{banner.message}</InlineAlert>}

      {tab === 'account' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
            <h2 className="text-title-md text-primary">اطلاعات حساب مدیر</h2>
            <Input label="نام مدیر" placeholder="نام مدیر در دسترس نیست" value="" disabled />
            <dl className="flex flex-col gap-3">
              <div className="flex justify-between gap-4">
                <dt className="text-caption text-text-secondary">نقش</dt>
                <dd className="text-label-md text-primary">مدیر سیستم</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-caption text-text-secondary">شماره تماس</dt>
                <dd dir="ltr" className="text-label-md text-primary">
                  {session?.user.phone ? toPersianDigits(session.user.phone) : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-caption text-text-secondary">وضعیت نشست</dt>
                <dd className="text-label-md text-success">
                  {session?.accessToken ? 'متصل' : 'غیرفعال'}
                </dd>
              </div>
            </dl>
            <Button disabled fullWidth>
              ذخیرهٔ مشخصات حساب
            </Button>
            <p className="text-xs leading-5 text-text-secondary">
              ویرایش مشخصات حساب به‌زودی در دسترس خواهد بود.
            </p>
            <div className="space-y-3 border-t border-border-default pt-4">
              <h3 className="text-title-sm text-text-primary">ظاهر برنامه</h3>
              <AccountPreferences role="admin" />
            </div>
            <Link
              to="/admin/support#comment-reports"
              className={linkButtonClass('outline', 'w-full')}
            >
              مدیریت دیدگاه‌ها و گزارش‌ها
            </Link>
            <Button
              variant="destructive"
              fullWidth
              onClick={() => {
                adminAuthApi.logout()
                void navigate('/admin/login', { replace: true })
              }}
            >
              خروج از حساب
            </Button>
          </section>

          <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
            <h2 className="text-title-md text-primary">تنظیمات پلتفرم</h2>
            {settingsError ? (
              <StateCard
                tone="error"
                title="تنظیمات بارگذاری نشد"
                action={
                  settingsError.unauthorized || settingsError.forbidden ? (
                    <Link
                      to={`/admin/login?returnTo=${loginReturnTo}`}
                      className={linkButtonClass('primary', 'w-full')}
                    >
                      ورود به پنل مدیریت
                    </Link>
                  ) : (
                    <Button fullWidth onClick={() => setReloadCount((c) => c + 1)}>
                      تلاش دوباره
                    </Button>
                  )
                }
              >
                {settingsError.message}
              </StateCard>
            ) : loadingSettings ? (
              <div className="h-48 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
            ) : (
              <form onSubmit={handleSaveSettings} className="flex flex-col gap-4">
                <Input
                  label="شماره تماس پشتیبانی"
                  dir="ltr"
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                />
                <Input
                  label="مهلت لغو پیش‌فرض (ساعت قبل از تحویل)"
                  type="number"
                  min={0}
                  max={24}
                  value={cancelWindowHours}
                  onChange={(e) => setCancelWindowHours(e.target.value)}
                />
                <label className="flex items-center justify-between gap-3 rounded-md border border-border-default p-3 text-label-md text-primary">
                  <span>حالت نگهداری سامانه</span>
                  <input
                    type="checkbox"
                    checked={maintenanceMode}
                    onChange={(e) => setMaintenanceMode(e.target.checked)}
                    className="size-5 accent-primary"
                  />
                </label>
                <Button type="submit" fullWidth isLoading={savingSettings}>
                  ذخیره تنظیمات
                </Button>
              </form>
            )}
          </section>
        </div>
      )}

      {tab === 'activity' && (
        <div className="flex flex-col gap-4">
          <SearchField
            label="جست‌وجو در فعالیت‌ها"
            placeholder="جست‌وجو در فعالیت‌ها"
            value={activitySearch}
            onChange={(e) => setActivitySearch(e.target.value)}
            onClear={() => setActivitySearch('')}
            className="bg-surface"
          />

          {activityError ? (
            <StateCard
              tone="error"
              title="فعالیت‌ها بارگذاری نشد"
              action={
                activityError.unauthorized || activityError.forbidden ? (
                  <Link
                    to={`/admin/login?returnTo=${loginReturnTo}`}
                    className={linkButtonClass('primary', 'w-full')}
                  >
                    ورود به پنل مدیریت
                  </Link>
                ) : (
                  <Button fullWidth onClick={() => setReloadCount((c) => c + 1)}>
                    تلاش دوباره
                  </Button>
                )
              }
            >
              {activityError.message}
            </StateCard>
          ) : loadingActivity ? (
            <div className="h-48 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
          ) : (
            <section className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-5">
              <h2 className="text-title-md text-primary">گزارش فعالیت مدیریت</h2>
              {activityItems.length === 0 ? (
                <p className="text-body-md text-text-secondary">فعالیتی ثبت نشده است.</p>
              ) : (
                activityItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-1 rounded-lg border border-border-default p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-label-lg text-primary">
                        {item.action} · {item.entityType} {item.entityId}
                      </p>
                      <p className="text-caption text-text-secondary">{item.adminName}</p>
                    </div>
                    <span className="text-caption text-text-secondary">{item.createdAt}</span>
                  </div>
                ))
              )}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
