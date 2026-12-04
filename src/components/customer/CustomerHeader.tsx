import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, UserRound } from 'lucide-react'
import { catalogueService } from '@/services/catalogueService'

function LocationLink({ compact = false }: { compact?: boolean }) {
  const [label, setLabel] = useState(() => catalogueService.getLocationLabel())

  useEffect(() => {
    const refresh = () => setLabel(catalogueService.getLocationLabel())
    const unsubscribe = catalogueService.onLocationChange(refresh)
    void catalogueService.syncLocationFromAccount().then(refresh).catch(() => undefined)
    return unsubscribe
  }, [])

  const text = label || 'انتخاب محدوده'

  return (
    <Link
      to="/map"
      className={`inline-flex min-w-0 items-center gap-2 rounded-md text-primary hover:bg-surface-secondary ${
        compact
          ? 'min-h-11 max-w-[120px] px-2 text-caption min-[380px]:max-w-[170px]'
          : 'min-h-11 max-w-[260px] px-2 text-body-md'
      }`}
      aria-label={label ? `موقعیت انتخاب‌شده: ${label}` : 'انتخاب محدوده'}
    >
      <MapPin className="size-5 shrink-0 sm:size-6" strokeWidth={1.75} />
      <span className="truncate">{text}</span>
    </Link>
  )
}

export function CustomerHeader() {
  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="flex items-center justify-between gap-4 px-4 pb-4 pt-4 sm:hidden">
        <Link to="/" className="text-title-lg font-bold text-primary">
          ته‌دیگ
        </Link>

        <div className="flex items-center gap-3">
          <Link
            to="/profile"
            aria-label="پروفایل"
            className="grid size-11 place-items-center rounded-md border border-border-default bg-surface text-primary hover:bg-surface-secondary"
          >
            <UserRound strokeWidth={1.75} />
          </Link>
          <LocationLink compact />
        </div>
      </div>

      <header className="hidden h-20 items-center justify-between border-b border-border-default px-8 sm:flex">
        <Link to="/" className="text-title-xl font-bold text-primary">
          ته‌دیگ
        </Link>

        <div className="flex items-center gap-3">
          <Link
            to="/profile"
            aria-label="پروفایل"
            className="grid size-11 place-items-center rounded-md border border-border-default bg-surface text-primary hover:bg-surface-secondary"
          >
            <UserRound strokeWidth={1.75} />
          </Link>
          <LocationLink />
        </div>
      </header>
    </div>
  )
}
