import { Link, Outlet, useLocation } from 'react-router-dom'
import { Compass, Heart, PackageCheck, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { env } from '@/config/env'
import { tokenStorage } from '@/services/tokenStorage'

type UserNavItem = {
  to: string
  label: string
  icon: LucideIcon
  matches: (pathname: string) => boolean
}

function normalizePathname(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : pathname
}

const USER_NAV_ITEMS: UserNavItem[] = [
  {
    to: '/',
    label: 'اکتشاف',
    icon: Compass,
    matches: (pathname) =>
      ['/', '/map', '/search', '/today', '/popular-nearby', '/last-chance'].includes(pathname) ||
      pathname.startsWith('/stores'),
  },
  {
    to: '/favorites',
    label: 'ذخیره‌ها',
    icon: Heart,
    matches: (pathname) => pathname.startsWith('/favorites'),
  },
  {
    to: '/orders',
    label: 'سفارشات',
    icon: PackageCheck,
    matches: (pathname) => pathname.startsWith('/orders'),
  },
  {
    to: '/profile',
    label: 'پروفایل',
    icon: UserRound,
    matches: (pathname) => pathname.startsWith('/profile'),
  },
]

function canOpenProfileDirect(): boolean {
  if (env.profileApiMode === 'mock') return true
  if (tokenStorage.getToken()) return true
  if (typeof sessionStorage === 'undefined') return false
  try {
    return Boolean(sessionStorage.getItem('auth_session'))
  } catch {
    return false
  }
}

function DesktopSidebar() {
  const { pathname } = useLocation()
  const normalizedPathname = normalizePathname(pathname)
  const profileDirect = canOpenProfileDirect()

  return (
    <aside className="sticky top-0 hidden h-dvh w-65 shrink-0 border-e border-border-default bg-surface lg:block">
      <div className="flex h-full flex-col gap-1 p-4">
        <div className="flex h-[53px] shrink-0 items-center gap-3 border-b border-border-default px-3">
          <UserRound className="size-6 shrink-0 text-text-primary" strokeWidth={1.75} />
          <span className="flex-1 text-[18px] font-semibold leading-[29px] text-text-primary">
            ته‌دیگ
          </span>
        </div>
        <nav aria-label="ناوبری مشتری" className="flex flex-col gap-1">
          {USER_NAV_ITEMS.map(({ to, label, icon: Icon, matches }) => {
            const active = matches(normalizedPathname)
            const destination = to === '/profile' && !profileDirect ? '/login' : to
            return (
              <Link
                key={to}
                to={destination}
                aria-current={active ? 'page' : undefined}
                className={`flex h-12 items-center gap-3 rounded-[12px] px-3 text-label-md font-semibold text-text-primary transition-colors ${
                  active ? 'bg-surface-sage' : 'hover:bg-surface-secondary'
                }`}
              >
                <Icon className="size-6 shrink-0" strokeWidth={1.75} />
                <span className="flex-1 text-start">{label}</span>
              </Link>
            )
          })}
        </nav>
      </div>
    </aside>
  )
}

function MobileNavigation() {
  const { pathname } = useLocation()
  const normalizedPathname = normalizePathname(pathname)
  const profileDirect = canOpenProfileDirect()

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
      <nav
        aria-label="ناوبری مشتری"
        className="grid h-[72px] w-full grid-cols-4 border-t border-border-default bg-surface p-1"
      >
        {USER_NAV_ITEMS.map(({ to, label, icon: Icon, matches }) => {
          const active = matches(normalizedPathname)
          const destination = to === '/profile' && !profileDirect ? '/login' : to
          return (
            <Link
              key={to}
              to={destination}
              aria-current={active ? 'page' : undefined}
              className={`flex h-16 min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-md px-1 text-[11px] leading-4 text-text-primary transition-colors min-[360px]:px-2 min-[360px]:text-caption ${
                active
                  ? 'bg-primary-subtle font-semibold'
                  : 'font-medium hover:bg-surface-secondary'
              }`}
            >
              <Icon className="size-5 shrink-0 min-[360px]:size-6" strokeWidth={1.75} />
              <span className="max-w-full truncate whitespace-nowrap">{label}</span>
            </Link>
          )
        })}
      </nav>
      {/* <div aria-hidden="true" className="flex h-6 items-center justify-center bg-surface"> */}
        {/* <span className="h-[5px] w-[134px] rounded-full bg-primary" /> */}
      {/* </div> */}
    </div>
  )
}

export default function UserLayout() {
  return (
    <div dir="rtl" className="flex min-h-dvh bg-background text-text-primary">
      <DesktopSidebar />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        <Outlet />
      </div>
      <MobileNavigation />
    </div>
  )
}
