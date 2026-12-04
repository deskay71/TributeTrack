import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, usernameToEmail } from './supabase'
import type { Profile } from './types'

interface AuthState {
  session: Session | null
  profile: Profile | null
  loading: boolean
  signIn: (username: string, password: string) => Promise<Profile>
  signUp: (input: { username: string; password: string; displayName: string; phone: string }) => Promise<void>
  signOut: () => Promise<void>
  verifyPassword: (password: string) => Promise<boolean>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

async function loadProfile(userId: string) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data as Profile | null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session) {
        try {
          setProfile(await loadProfile(data.session.user.id))
        } catch {
          /* offline - keep session */
        }
      }
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_OUT') setProfile(null)
      if (s && (event === 'SIGNED_IN' || event === 'USER_UPDATED')) {
        // defer to avoid dead-locking the auth client
        setTimeout(() => {
          loadProfile(s.user.id).then(setProfile).catch(() => {})
        }, 0)
      }
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (username: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password })
    if (error) throw error
    const p = await loadProfile(data.user.id)
    if (!p) throw new Error('Account profile not found.')
    setProfile(p)
    supabase.rpc('log_event', { p_memorial: null, p_action: 'signed_in', p_details: { username: p.username } }).then(() => {})
    return p
  }, [])

  const signUp = useCallback(async ({ username, password, displayName, phone }: { username: string; password: string; displayName: string; phone: string }) => {
    const u = username.trim().toLowerCase()
    const { data: available, error: e1 } = await supabase.rpc('username_available', { p_username: u })
    if (e1) throw e1
    if (!available) throw new Error('That username is already taken. Please choose another.')
    const { data, error } = await supabase.auth.signUp({
      email: usernameToEmail(u),
      password,
      options: { data: { username: u, display_name: displayName.trim(), phone: phone.trim() } },
    })
    if (error) throw error
    if (!data.session) {
      const { error: e2 } = await supabase.auth.signInWithPassword({ email: usernameToEmail(u), password })
      if (e2) throw e2
    }
    const { data: s } = await supabase.auth.getSession()
    if (s.session) setProfile(await loadProfile(s.session.user.id))
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setProfile(null)
    setSession(null)
  }, [])

  const verifyPassword = useCallback(
    async (password: string) => {
      if (!profile) return false
      const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(profile.username), password })
      return !error
    },
    [profile],
  )

  const refreshProfile = useCallback(async () => {
    if (session) setProfile(await loadProfile(session.user.id))
  }, [session])

  const value = useMemo(
    () => ({ session, profile, loading, signIn, signUp, signOut, verifyPassword, refreshProfile }),
    [session, profile, loading, signIn, signUp, signOut, verifyPassword, refreshProfile],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
