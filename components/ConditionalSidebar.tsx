'use client'

import { usePathname } from 'next/navigation'
import { Sidebar } from './Sidebar'

const AUTH_PATHS = ['/login', '/auth']

export function ConditionalSidebar() {
  const pathname = usePathname()
  const isAuth = AUTH_PATHS.some(p => pathname.startsWith(p))
  if (isAuth) return null
  return <Sidebar />
}
