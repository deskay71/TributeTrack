import type { BoothSessionToken } from './types'

const sessKey = (memorialId: string) => `tt-booth-session-${memorialId}`
const lockKey = 'tt-booth-lock'
const prefsKey = 'tt-print-prefs'

export function getBoothSession(memorialId: string): BoothSessionToken | null {
  try {
    const raw = localStorage.getItem(sessKey(memorialId))
    return raw ? (JSON.parse(raw) as BoothSessionToken) : null
  } catch {
    return null
  }
}
export function saveBoothSession(s: BoothSessionToken) {
  localStorage.setItem(sessKey(s.memorial_id), JSON.stringify(s))
}
export function clearBoothSession(memorialId: string) {
  localStorage.removeItem(sessKey(memorialId))
}

/** Booth lock keeps a shared device inside booth mode until the account password is entered. */
export function getBoothLock(): string | null {
  return localStorage.getItem(lockKey)
}
export function setBoothLock(memorialId: string) {
  localStorage.setItem(lockKey, memorialId)
}
export function clearBoothLock() {
  localStorage.removeItem(lockKey)
}

/** Idle lock: set when the booth portal is inactive for over 5 minutes. The
 *  session itself stays live — the PIN screen just asks the recorder to
 *  confirm before recording continues. Cleared once the PIN is entered. */
const idleKey = (memorialId: string) => `tt-booth-idle-lock-${memorialId}`
export function getBoothIdleLock(memorialId: string): boolean {
  try {
    return localStorage.getItem(idleKey(memorialId)) != null
  } catch {
    return false
  }
}
export function setBoothIdleLock(memorialId: string) {
  localStorage.setItem(idleKey(memorialId), new Date().toISOString())
}
export function clearBoothIdleLock(memorialId: string) {
  localStorage.removeItem(idleKey(memorialId))
}

/** Break / handover mode: the recorder pauses recording and locks the booth
 *  until the PIN is entered again to resume. */
const breakKey = (memorialId: string) => `tt-booth-break-${memorialId}`
export function getBoothBreak(memorialId: string): boolean {
  try {
    return localStorage.getItem(breakKey(memorialId)) != null
  } catch {
    return false
  }
}
export function setBoothBreak(memorialId: string) {
  localStorage.setItem(breakKey(memorialId), new Date().toISOString())
}
export function clearBoothBreak(memorialId: string) {
  localStorage.removeItem(breakKey(memorialId))
}

export interface PrintPrefs {
  orientation: 'A7-landscape' | 'A7-portrait'
  mono: boolean
  autoPrint: boolean
}
export function getPrintPrefs(): PrintPrefs {
  try {
    return { orientation: 'A7-landscape', mono: false, autoPrint: true, ...JSON.parse(localStorage.getItem(prefsKey) || '{}') }
  } catch {
    return { orientation: 'A7-landscape', mono: false, autoPrint: true }
  }
}
export function savePrintPrefs(p: PrintPrefs) {
  localStorage.setItem(prefsKey, JSON.stringify(p))
}
