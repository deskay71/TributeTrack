/* PWA helpers: service-worker registration and install-prompt handling */
import { useEffect, useState } from 'react'

/** Register the service worker. Skipped in dev so the Vite dev server is never cached. */
export function registerSW(): void {
  if (!('serviceWorker' in navigator)) return
  if (import.meta.env.DEV) return
  navigator.serviceWorker.register('/sw.js').catch(() => {
    /* registration failure is non-fatal — the app still works online */
  })
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

/** Track the browser's install prompt so UIs can offer an "Install" button. */
export function useInstallPrompt() {
  const [deferred, setDeferred] = useState<InstallEvent | null>(null)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const onBefore = (e: Event) => {
      e.preventDefault()
      setDeferred(e as InstallEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setDeferred(null)
    }
    window.addEventListener('beforeinstallprompt', onBefore)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBefore)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const promptInstall = async () => {
    if (!deferred) return
    deferred.prompt()
    await deferred.userChoice
    setDeferred(null)
  }

  return { canInstall: !!deferred && !installed, promptInstall }
}
