import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Input } from '@/components/ui/Input'
import { AccountPreferences } from '@/features/theme/AccountPreferences'
import { adminAuthApi } from '@/features/auth/api/adminAuthApi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { ApiError } from '@/lib/api/client'
import { adminProfileApi, type AdminProfile } from './api/adminProfileApi'

export function AdminAccountCard() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<AdminProfile>()
  const [name, setName] = useState('')
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const controllerRef = useRef<AbortController | null>(null)
  const savingRef = useRef(false)
  const trimmedName = name.trim()
  const invalidName = [...trimmedName].length > 100 || trimmedName.includes('\0')

  useEffect(() => {
    const controller = new AbortController()
    controllerRef.current = controller
    void adminProfileApi
      .get(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setProfile(result)
        setName(result.display_name)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(error instanceof ApiError ? error.message : 'دریافت مشخصات حساب ناموفق بود.')
        }
      })
    return () => controller.abort()
  }, [attempt])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const signal = controllerRef.current?.signal
    if (!profile || !trimmedName || invalidName || savingRef.current || !signal || signal.aborted) {
      return
    }
    savingRef.current = true
    setSaving(true)
    setSaveError('')
    setSaved(false)
    try {
      const result = await adminProfileApi.update(trimmedName, signal)
      if (signal.aborted) return
      setProfile(result)
      setName(result.display_name)
      setSaved(true)
    } catch (error) {
      if (!signal.aborted) {
        setSaveError(error instanceof ApiError ? error.message : 'ذخیرهٔ نام مدیر ناموفق بود.')
      }
    } finally {
      savingRef.current = false
      if (!signal.aborted) setSaving(false)
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-5">
      <h2 className="text-title-md text-primary">اطلاعات حساب مدیر</h2>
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
      ) : !profile ? (
        <p role="status" className="text-sm text-text-secondary">در حال دریافت مشخصات حساب…</p>
      ) : (
        <form onSubmit={save} className="flex flex-col gap-4">
          <Input
            label="نام مدیر"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setSaved(false)
            }}
            readOnly={saving}
            required
            aria-invalid={invalidName || undefined}
          />
          {invalidName && (
            <p className="text-xs text-error">نام مدیر باید حداکثر ۱۰۰ نویسهٔ معتبر داشته باشد.</p>
          )}
          <Input label="شماره تماس" value={toPersianDigits(profile.phone)} dir="ltr" readOnly />
          <p className="flex justify-between gap-4 text-sm">
            <span className="text-text-secondary">نقش</span>
            <span>{profile.role === 'admin' ? 'مدیر سیستم' : profile.role}</span>
          </p>
          {saveError && <InlineAlert tone="error">{saveError}</InlineAlert>}
          {saved && <InlineAlert tone="success">مشخصات حساب ذخیره شد.</InlineAlert>}
          <Button
            type="submit"
            fullWidth
            disabled={!trimmedName || invalidName || trimmedName === profile.display_name}
            isLoading={saving}
          >
            ذخیرهٔ مشخصات حساب
          </Button>
        </form>
      )}
      <div className="space-y-3 border-t border-border-default pt-4">
        <h3 className="text-title-sm text-text-primary">ظاهر برنامه</h3>
        <AccountPreferences role="admin" />
      </div>
      <Link to="/admin/support#comment-reports" className={linkButtonClass('outline', 'w-full')}>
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
  )
}
