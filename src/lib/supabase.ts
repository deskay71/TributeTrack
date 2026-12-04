import { createClient } from '@supabase/supabase-js'

// Public, browser-safe values. Every table is protected by Row Level Security.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://usrqoktfgizoyqklzjbr.supabase.co'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_2lPc5pgQEbtNMJLr8tdGfg_Q9jFng6O'

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tributetrack-auth' },
  realtime: { params: { eventsPerSecond: 10 } },
})

export const USERNAME_DOMAIN = 'users.tributetrack.app'
export const usernameToEmail = (u: string) => `${u.trim().toLowerCase()}@${USERNAME_DOMAIN}`

export const PHOTO_BUCKET = 'memorial-photos'
export function photoUrl(path?: string | null) {
  if (!path) return null
  if (path.startsWith('http') || path.startsWith('data:') || path.startsWith('blob:') || path.startsWith('/')) return path
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl
}

export function errMsg(e: unknown): string {
  if (!e) return 'Something went wrong.'
  if (typeof e === 'string') return e
  const m = (e as { message?: string }).message || String(e)
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Network unavailable. Check your internet connection and try again.'
  if (/Invalid login credentials/i.test(m)) return 'Incorrect username or password.'
  if (/User already registered/i.test(m)) return 'That username is already taken.'
  return m.replace(/^SESSION_ENDED:\s*/, '')
}
