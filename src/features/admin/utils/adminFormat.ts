import { toPersianDigits } from '@/lib/digits'

const TEHRAN_TZ = 'Asia/Tehran'

const persianDateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TEHRAN_TZ,
})

const persianDateTimeFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: TEHRAN_TZ,
})

const persianTimeFormatter = new Intl.DateTimeFormat('fa-IR', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: TEHRAN_TZ,
})

const PLAIN_TIME_RE = /^\d{1,2}:\d{2}(?::\d{2})?$/
const PLAIN_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function parseDateSafe(value: string | null | undefined): Date | null {
  if (!value || typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const normalized = PLAIN_DATE_RE.test(trimmed) ? `${trimmed}T12:00:00+03:30` : trimmed
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatAdminDate(value: string | null | undefined, fallback = '—'): string {
  const date = parseDateSafe(value)
  if (!date) return fallback
  return persianDateFormatter.format(date)
}

export function formatAdminDateTime(value: string | null | undefined, fallback = '—'): string {
  const date = parseDateSafe(value)
  if (!date) {
    if (typeof value === 'string' && value.trim() && PLAIN_TIME_RE.test(value.trim())) {
      return toPersianDigits(value.trim().slice(0, 5))
    }
    return fallback
  }
  return persianDateTimeFormatter.format(date)
}

export function formatAdminTime(value: string | null | undefined, fallback = '—'): string {
  if (!value || typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (!trimmed) return fallback
  if (PLAIN_TIME_RE.test(trimmed)) {
    return toPersianDigits(trimmed.slice(0, 5))
  }
  const date = parseDateSafe(trimmed)
  if (!date) return fallback
  return persianTimeFormatter.format(date)
}

export function formatPickupWindow(
  pickupStart: string | null | undefined,
  pickupEnd: string | null | undefined,
  fallbackWindow?: string | null,
): string {
  if (pickupStart && pickupEnd) {
    const start = formatAdminTime(pickupStart, '')
    const end = formatAdminTime(pickupEnd, '')
    if (start && end) return `${start} تا ${end}`
  }
  if (fallbackWindow && fallbackWindow.trim()) {
    const parts = fallbackWindow.split(/[–—-]/).map((p) => p.trim())
    if (parts.length === 2 && parts[0] && parts[1]) {
      return `${formatAdminTime(parts[0], parts[0])} تا ${formatAdminTime(parts[1], parts[1])}`
    }
    return toPersianDigits(fallbackWindow.trim())
  }
  return '—'
}

export function formatAdminDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
  fallback = '—',
): string {
  const startLabel = formatAdminDate(start, '')
  const endLabel = formatAdminDate(end, '')
  if (startLabel && endLabel) return `${startLabel} تا ${endLabel}`
  if (startLabel) return `از ${startLabel}`
  if (endLabel) return `تا ${endLabel}`
  return fallback
}

export function formatTodayTehranPersian(): string {
  return persianDateFormatter.format(new Date())
}

export function buildAdminQuery(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    const str = String(value).trim()
    if (str !== '') sp.set(key, str)
  })
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}
