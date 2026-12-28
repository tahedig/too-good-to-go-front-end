import { useEffect, useRef, useState } from 'react'
import { PreferenceSwitch } from '@/components/ui/PreferenceSwitch'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { getCurrentAuth } from '@/features/auth/session'
import {
  accountPreferencesService,
  type AccountPreferencesDto,
} from '@/services/accountPreferencesService'
import { ApiError } from '@/lib/api/client'
import { setTheme, useTheme } from './theme'

function NotificationPreferences({ role }: { role: 'customer' | 'vendor' }) {
  const [preferences, setPreferences] = useState<AccountPreferencesDto>()
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const controllerRef = useRef<AbortController | null>(null)
  const savingRef = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    controllerRef.current = controller
    void accountPreferencesService
      .get(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setPreferences(result)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(error instanceof ApiError ? error.message : 'دریافت تنظیمات ناموفق بود.')
        }
      })
    return () => controller.abort()
  }, [attempt])

  async function update(patch: Partial<AccountPreferencesDto>) {
    const signal = controllerRef.current?.signal
    if (!preferences || savingRef.current || !signal || signal.aborted) return
    savingRef.current = true
    setSaving(true)
    setSaved(false)
    setSaveError('')
    try {
      const result = await accountPreferencesService.update(patch, signal)
      if (signal.aborted) return
      setPreferences(result)
      setSaved(true)
    } catch (error) {
      if (!signal.aborted) {
        setSaveError(
          error instanceof ApiError
            ? error.message
            : 'ذخیرهٔ تنظیمات ناموفق بود. دوباره تلاش کنید.',
        )
      }
    } finally {
      savingRef.current = false
      if (!signal.aborted) setSaving(false)
    }
  }

  const notificationField =
    role === 'vendor' ? 'new_order_notifications_enabled' : 'notifications_enabled'

  return (
    <div aria-busy={saving || undefined}>
      <PreferenceSwitch
        label={role === 'vendor' ? 'اعلان سفارش جدید' : 'اعلان‌ها'}
        checked={preferences?.[notificationField] ?? false}
        disabled={!preferences || saving}
        onChange={(value) => void update({ [notificationField]: value })}
      />
      <PreferenceSwitch
        label={role === 'vendor' ? 'یادآوری تحویل سفارش' : 'یادآور زمان تحویل'}
        checked={preferences?.pickup_reminders_enabled ?? false}
        disabled={!preferences || saving}
        onChange={(value) => void update({ pickup_reminders_enabled: value })}
      />
      {loadError ? (
        <InlineAlert tone="error">
          <p>{loadError}</p>
          <Button
            size="sm"
            variant="tertiary"
            onClick={() => {
              setLoadError('')
              setAttempt((value) => value + 1)
            }}
          >
            تلاش دوباره
          </Button>
        </InlineAlert>
      ) : !preferences ? (
        <p role="status" className="text-xs text-text-secondary">در حال دریافت تنظیمات…</p>
      ) : null}
      {saveError && <InlineAlert tone="error">{saveError}</InlineAlert>}
      {saved && <p role="status" className="text-xs text-success">تنظیمات ذخیره شد.</p>}
    </div>
  )
}

export function AccountPreferences({
  role,
  showNotifications = true,
}: {
  role: 'customer' | 'vendor' | 'admin'
  showNotifications?: boolean
}) {
  const theme = useTheme()
  const userId = getCurrentAuth()?.userId

  return (
    <div className="space-y-2">
      {showNotifications && role !== 'admin' && (
        <NotificationPreferences key={`${role}-${userId}`} role={role} />
      )}
      <PreferenceSwitch
        label="حالت تاریک"
        checked={theme === 'dark'}
        onChange={(enabled) => setTheme(enabled ? 'dark' : 'light')}
      />
    </div>
  )
}
