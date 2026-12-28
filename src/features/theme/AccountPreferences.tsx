import { useId } from 'react'
import { PreferenceSwitch } from '@/components/ui/PreferenceSwitch'
import { setTheme, useTheme } from './theme'

export function AccountPreferences({
  role,
  showNotifications = true,
}: {
  role: 'customer' | 'vendor' | 'admin'
  showNotifications?: boolean
}) {
  const theme = useTheme()
  const helpId = useId()

  return (
    <div className="space-y-2">
      {showNotifications && role !== 'admin' && (
        <>
          <PreferenceSwitch
            label={role === 'vendor' ? 'اعلان سفارش جدید' : 'اعلان‌ها'}
            checked={false}
            disabled
            describedBy={helpId}
          />
          <PreferenceSwitch
            label={role === 'vendor' ? 'یادآوری تحویل سفارش' : 'یادآور زمان تحویل'}
            checked={false}
            disabled
            describedBy={helpId}
          />
        </>
      )}
      <PreferenceSwitch
        label="حالت تاریک"
        checked={theme === 'dark'}
        onChange={(enabled) => setTheme(enabled ? 'dark' : 'light')}
      />
      {showNotifications && role !== 'admin' && (
        <p id={helpId} className="text-xs leading-5 text-text-secondary">
          تنظیم اعلان‌ها و یادآوری‌ها به‌زودی در دسترس خواهد بود.
        </p>
      )}
    </div>
  )
}
