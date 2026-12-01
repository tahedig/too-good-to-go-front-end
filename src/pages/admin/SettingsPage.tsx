import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Input } from '@/components/ui/Input'
import { SearchField } from '@/components/ui/SearchField'
import { adminAuthApi } from '@/features/auth/api/adminAuthApi'
import { toPersianDigits } from '@/lib/digits'

type SettingsTab = 'account' | 'activity'

const PREVIEW_ACTIVITY_LOG = [
  {
    id: 'log-1',
    actor: 'مدیر سیستم',
    action: 'تأیید فروشگاه',
    target: 'نان صبحگاهی',
    timestamp: '۲۷ مهر ۱۴۰۵ · ۱۴:۲۰',
  },
  {
    id: 'log-2',
    actor: 'مدیر سیستم',
    action: 'به‌روزرسانی کمیسیون',
    target: 'نرخ پایه ۱۵٪',
    timestamp: '۲۶ مهر ۱۴۰۵ · ۱۱:۰۵',
  },
  {
    id: 'log-3',
    actor: 'مدیر سیستم',
    action: 'غیرفعال‌سازی محصول',
    target: 'بستهٔ شیرینی و کیک روز',
    timestamp: '۲۵ مهر ۱۴۰۵ · ۱۸:۴۰',
  },
]

export default function AdminSettingsPage() {
  const navigate = useNavigate()
  const session = adminAuthApi.getStoredSession()

  const [tab, setTab] = useState<SettingsTab>('account')
  const [supportPhone, setSupportPhone] = useState('02188001122')
  const [cancelWindowHours, setCancelWindowHours] = useState('2')
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)
  const [activitySearch, setActivitySearch] = useState('')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'تنظیمات | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  function handleSaveSettings(event: FormEvent) {
    event.preventDefault()
    setBanner('تنظیمات پلتفرم ذخیره شد.')
  }

  const filteredActivity = PREVIEW_ACTIVITY_LOG.filter((item) => {
    if (!activitySearch.trim()) return true
    const q = activitySearch.trim().toLowerCase()
    return (
      item.action.toLowerCase().includes(q) ||
      item.target.toLowerCase().includes(q) ||
      item.actor.toLowerCase().includes(q)
    )
  })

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
            tab === 'account' ? 'bg-surface-sage text-primary' : 'text-text-secondary hover:bg-surface-secondary'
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
            tab === 'activity' ? 'bg-surface-sage text-primary' : 'text-text-secondary hover:bg-surface-secondary'
          }`}
        >
          فعالیت مدیریت
        </button>
      </div>

      {banner && <InlineAlert tone="success">{banner}</InlineAlert>}

      {tab === 'account' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
            <h2 className="text-title-md text-primary">اطلاعات حساب مدیر</h2>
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
              <Button type="submit" fullWidth>
                ذخیره تنظیمات
              </Button>
            </form>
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

          <section className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-5">
            <h2 className="text-title-md text-primary">گزارش فعالیت مدیریت</h2>
            {filteredActivity.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-1 rounded-lg border border-border-default p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-label-lg text-primary">
                    {item.action} · {item.target}
                  </p>
                  <p className="text-caption text-text-secondary">{item.actor}</p>
                </div>
                <span className="text-caption text-text-secondary">{item.timestamp}</span>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  )
}
