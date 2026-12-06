/* Registers the service worker and toasts when a new version is waiting. */
import { useEffect } from 'react'
import { useToast } from './ui'
import { registerSW } from '../lib/pwa'

export function SWRegister() {
  const toast = useToast()

  useEffect(() => {
    registerSW()
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === 'SW_UPDATED') {
        toast('A new version is available — reload to update.', 'info')
      }
    }
    navigator.serviceWorker?.addEventListener('message', onMessage)
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage)
  }, [toast])

  return null
}
