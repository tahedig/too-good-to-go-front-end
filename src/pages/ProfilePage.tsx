import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, Handbag, HelpCircle, LogOut, WalletCards } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { ApiError } from '@/lib/api/client'
import { formatNumber } from '@/lib/format'
import { profileApi } from '@/features/profile/api/profileApi'
import { CustomerProfileShell } from '@/features/profile/components/CustomerProfileShell'
import { ProfileLoading } from '@/features/profile/components/ProfileLoading'
import { setTheme, useTheme } from '@/features/theme/theme'
import { logoutService } from '@/services/authService'
import { catalogueService } from '@/services/catalogueService'
import { orderService } from '@/services/orderService'
import type { CustomerProfile } from '@/features/profile/types'

function SettingRow({ to, label, detail }: { to?: string; label: string; detail?: string }) {
  const content = (
    <>
      <div>
        <span className="text-body-md text-primary">{label}</span>
        {detail && <p className="mt-1 text-caption text-text-secondary">{detail}</p>}
      </div>
      <ChevronLeft className="size-5 text-text-secondary" strokeWidth={1.75} />
    </>
  )

  return to ? (
    <Link
      to={to}
      className="flex min-h-17 items-center justify-between gap-4 border-b border-border-default px-5 last:border-0 hover:bg-surface-secondary"
    >
      {content}
    </Link>
  ) : (
    <button
      type="button"
      className="flex min-h-17 w-full items-center justify-between gap-4 border-b border-border-default px-5 text-start last:border-0 hover:bg-surface-secondary"
    >
      {content}
    </button>
  )
}

function Toggle({
  label,
  defaultChecked = false,
  checked,
  onChange,
  id,
}: {
  label: string
  defaultChecked?: boolean
  checked?: boolean
  onChange?: (checked: boolean) => void
  id?: string
}) {
  const [internalChecked, setInternalChecked] = useState(defaultChecked)
  const isChecked = checked ?? internalChecked

  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
      <span className="text-body-md text-primary">{label}</span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-label={label}
        aria-checked={isChecked}
        checked={isChecked}
        onChange={(event) => {
          const next = event.target.checked
          if (checked === undefined) setInternalChecked(next)
          onChange?.(next)
        }}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full border border-border-input bg-surface-secondary transition-colors after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-primary after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-5 peer-checked:after:bg-surface peer-focus-visible:outline-3 peer-focus-visible:outline-focus peer-focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:after:transition-none"
      />
    </label>
  )
}

export default function ProfilePage() {
  const theme = useTheme()
  const [profile, setProfile] = useState<CustomerProfile | null>(null)
  const [completedPackages, setCompletedPackages] = useState<number | null>(null)
  const [completedSpend, setCompletedSpend] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const hasSavedLocation =
    typeof localStorage !== 'undefined' && Boolean(catalogueService.getLocation())

  useEffect(() => {
    let active = true
    profileApi
      .getCurrent()
      .then((data) => {
        if (!active) return
        setProfile(data)
        return (async () => {
          setCompletedPackages(null)
          setCompletedSpend(null)

          let packages = 0
          let totalAmount = 0
          let cursor: string | undefined

          const visitedCursors = new Set<string>()
          const visitedOrders = new Set<string>()

          do {
            const response = await orderService.listMyOrders({
              group: 'past',
              limit: 50,
              cursor,
            })

            if (!active) return

            for (const order of response.orders) {
              if (visitedOrders.has(order.id)) continue
              visitedOrders.add(order.id)

              if (order.status !== 'completed') continue

              packages += order.items.reduce((sum, item) => sum + item.quantity, 0)

              totalAmount += order.total_amount
            }

            cursor = response.next_cursor || undefined

            if (cursor) {
              if (visitedCursors.has(cursor)) {
                throw new Error('Repeated pagination cursor')
              }

              visitedCursors.add(cursor)
            }
          } while (cursor && active)

          if (!active) return

          setCompletedPackages(packages)
          setCompletedSpend(totalAmount)
        })().catch(() => {
          if (!active) return
          setCompletedPackages(null)
          setCompletedSpend(null)
        })
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setError(
          requestError instanceof ApiError ? requestError.message : 'اطلاعات پروفایل بارگذاری نشد.',
        )
      })
    return () => {
      active = false
    }
  }, [retryKey])

  return (
    <CustomerProfileShell>
      <main className="mx-auto w-full max-w-[1180px] px-4 pb-8 pt-0 sm:px-6 sm:pb-12 sm:pt-4 lg:px-20 lg:pt-12">
        {!profile && !error ? <ProfileLoading /> : null}
        {error ? (
          <div className="mx-auto max-w-xl space-y-4 pt-8">
            <InlineAlert tone="error">{error}</InlineAlert>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink to="/login" fullWidth>
                ورود به حساب کاربری
              </ButtonLink>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setError('')
                  setRetryKey((value) => value + 1)
                }}
              >
                تلاش دوباره
              </Button>
            </div>
          </div>
        ) : null}

        {profile ? (
          <h1 className="mb-6 text-title-lg text-primary sm:text-title-xl">پروفایل</h1>
        ) : null}

        <div
          className={
            profile
              ? 'grid gap-4 lg:grid-cols-[minmax(300px,0.75fr)_minmax(0,1.25fr)] lg:gap-x-6'
              : 'mx-auto mt-4 max-w-xl'
          }
        >
          {profile ? (
            <>
              <section
                className="rounded-lg bg-primary-subtle p-5 lg:col-start-1 lg:row-start-1"
                aria-label="خوشامدگویی"
              >
                <p className="text-title-md text-primary">خوش آمدی، {profile.displayName}</p>
              </section>

              <div className="grid grid-cols-2 gap-3 lg:col-start-1 lg:row-start-2">
                <section className="rounded-lg bg-primary-subtle p-5">
                  <Handbag className="size-6 text-primary" strokeWidth={1.75} />
                  <p className="mt-4 text-price-lg text-primary">
                    {completedPackages === null ? '—' : formatNumber(completedPackages)}
                  </p>
                  <p className="mt-2 text-caption text-text-secondary">نجات غذای تکمیل‌شده</p>
                </section>
                <section className="rounded-lg bg-primary p-5 text-on-primary">
                  <WalletCards className="size-6" strokeWidth={1.75} />
                  <p className="mt-4 text-price-lg">
                    {completedSpend === null ? '—' : formatNumber(completedSpend)}
                  </p>
                  <p className="mt-2 text-caption text-on-primary/75">تومان سفارش تکمیل‌شده</p>
                </section>
              </div>

              <section
                className="overflow-hidden rounded-lg bg-surface lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:self-start"
                aria-label="تنظیمات پروفایل"
              >
                <SettingRow to="/profile/personal" label="اطلاعات شخصی" />
                <SettingRow
                  to="/map"
                  label="مکان ترجیحی"
                  detail={
                    hasSavedLocation ? 'موقعیت روی نقشه ثبت شده است' : 'انتخاب موقعیت روی نقشه'
                  }
                />
                <SettingRow to="/profile/support" label="راهنمایی و پشتیبانی" />
              </section>
            </>
          ) : null}

          <section
            className={`rounded-lg bg-surface p-5 ${profile ? 'lg:col-start-1 lg:row-start-3' : ''}`}
            aria-labelledby={profile ? 'notifications-title' : 'appearance-title'}
          >
            <h2
              id={profile ? 'notifications-title' : 'appearance-title'}
              className="mb-3 text-title-md text-primary"
            >
              {profile ? 'اعلان‌ها' : 'ظاهر'}
            </h2>
            {profile ? (
              <>
                <Toggle label="یادآوری تحویل" defaultChecked />
                <Toggle label="اعلان موجودی" />
              </>
            ) : null}
            <div className={profile ? 'mt-2 border-t border-border-default pt-2' : undefined}>
              <Toggle
                id="dark-mode-toggle"
                label="حالت تاریک"
                checked={theme === 'dark'}
                onChange={(enabled) => setTheme(enabled ? 'dark' : 'light')}
              />
            </div>
          </section>

          {profile ? (
            <Button
              variant="destructive"
              fullWidth
              icon={<LogOut strokeWidth={1.75} />}
              className="lg:col-start-1 lg:row-start-4"
              onClick={() => {
                logoutService()
                window.location.assign('/')
              }}
            >
              خروج از حساب
            </Button>
          ) : null}
        </div>

        {profile ? (
          <footer className="mt-12 hidden items-center justify-between border-t border-border-default pt-5 text-caption text-text-secondary sm:flex">
            <span>ته‌دیگ</span>
            <Link
              to="/profile/support"
              className="inline-flex items-center gap-2 hover:text-primary"
            >
              <HelpCircle className="size-5" />
              راهنمایی و پشتیبانی
            </Link>
          </footer>
        ) : null}
      </main>
    </CustomerProfileShell>
  )
}
