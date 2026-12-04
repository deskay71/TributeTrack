import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getBoothLock } from '../lib/booth'

/** Redirects a device that is locked into booth mode back to the booth. */
export function BoothLockGuard({ children }: { children: ReactNode }) {
  const lock = getBoothLock()
  const loc = useLocation()
  if (lock && !loc.pathname.startsWith(`/booth/${lock}`)) return <Navigate to={`/booth/${lock}`} replace />
  return <>{children}</>
}
