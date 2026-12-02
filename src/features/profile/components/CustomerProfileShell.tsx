import type { ReactNode } from 'react'
import { CustomerHeader } from '@/components/customer/CustomerHeader'

export function CustomerProfileShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-w-0 flex-1 bg-background text-text-primary">
      <CustomerHeader />
      {children}
    </div>
  )
}
