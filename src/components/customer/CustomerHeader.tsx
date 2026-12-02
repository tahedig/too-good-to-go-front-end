import { Link } from 'react-router-dom'
import { MapPin, UserRound } from 'lucide-react'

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
          <Link
            to="/map"
            className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-label-md text-primary hover:bg-surface-secondary"
            aria-label="انتخاب محدوده"
          >
            <MapPin className="size-6" strokeWidth={1.75} />
            انتخاب محدوده
          </Link>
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
          <Link
            to="/map"
            className="flex min-h-11 items-center gap-2 px-2 text-body-md text-primary"
          >
            <MapPin className="size-6" strokeWidth={1.75} />
            انتخاب محدوده
          </Link>
        </div>
      </header>
    </div>
  )
}
