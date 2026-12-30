import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { env } from '@/config/env'
import { getCurrentAuth } from '../session'

const HOME_BY_ROLE: Record<string, string> = {
  admin: '/admin',
  vendor: '/vendor',
}

export default function RequireRole({
  role,
  children,
}: {
  role: string
  children: ReactNode
}) {
  const location = useLocation()
  const [auth, setAuth] = useState(() => getCurrentAuth())

  useEffect(() => {
    const sync = () => setAuth(getCurrentAuth())
    window.addEventListener('auth-session-changed', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('auth-session-changed', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  if (import.meta.env.DEV && env.useMockApi) {
    return children
  }

  const currentAuth = auth

  if (!currentAuth || currentAuth.expired) {
    const loginPath = role === 'admin' ? '/admin/login' : '/login'
    const isIndexRoute = location.pathname === '/admin' || location.pathname === '/vendor'
    const target = isIndexRoute
      ? loginPath
      : `${loginPath}?returnTo=${encodeURIComponent(location.pathname + location.search)}`

    return <Navigate to={target} replace />
  }

  if (currentAuth.role !== role) {
    return (
      <Navigate
        to={HOME_BY_ROLE[currentAuth.role ?? ''] ?? '/'}
        replace
      />
    )
  }

  return children
}