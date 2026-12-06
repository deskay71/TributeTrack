import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { PasswordInput } from '../components/PasswordInput'
import { Alert, Button, Field } from '../components/ui'
import { supabase, errMsg } from '../lib/supabase'

type Phase = 'verifying' | 'ready' | 'error' | 'done'

export default function Recovery() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  // Support both the token_hash path (one_time_tokens table lookup) and the
  // token + email path (direct recovery_token column comparison).
  const email = params.get('email') || ''
  const token = params.get('token') || ''
  const tokenHash = params.get('token_hash') || ''
  const [phase, setPhase] = useState<Phase>(
    (email && token) || tokenHash ? 'verifying' : 'error'
  )
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Verify the recovery token on mount — this establishes a GoTrue session
  // and clears the stale Redis cache entry for the user.
  useEffect(() => {
    if ((email && token) || tokenHash) {
      let active = true
      const verifyPromise =
        email && token
          ? supabase.auth.verifyOtp({ email, token, type: 'recovery' })
          : supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
      verifyPromise.then(({ error }) => {
        if (!active) return
        if (error) {
          setPhase('error')
          setError(errMsg(error))
        } else {
          setPhase('ready')
        }
      })
      return () => {
        active = false
      }
    } else {
      setPhase('error')
      setError('No recovery token found in the link.')
    }
  }, [email, token, tokenHash])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    try {
      // Go through GoTrue's updateUser so the new hash is written to both
      // Postgres and GoTrue's Redis cache — a direct SQL UPDATE would leave
      // the cache stale and logins would keep failing.
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      setPhase('done')
      setTimeout(() => nav('/login', { replace: true }), 1500)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a new password for your account."
      footer={
        <>
          Remember it?{' '}
          <Link to="/login" className="font-semibold text-maroon-800 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {phase === 'verifying' && <p className="text-sm text-stone-500">Verifying your recovery link…</p>}

      {phase === 'error' && (
        <>
          {error && <Alert tone="error">{error}</Alert>}
          <p className="mt-4 text-sm text-stone-500">
            Request a new recovery link from the administrator, then open it to reset your password.
          </p>
        </>
      )}

      {phase === 'done' && (
        <Alert tone="success">Password updated. Redirecting to sign in…</Alert>
      )}

      {phase === 'ready' && (
        <form onSubmit={submit} className="space-y-5">
          {error && <Alert tone="error">{error}</Alert>}
          <Field label="New password">
            <PasswordInput
              autoFocus
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              required
            />
          </Field>
          <Field label="Confirm new password">
            <PasswordInput
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Re-enter your new password"
              required
            />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Update password
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
