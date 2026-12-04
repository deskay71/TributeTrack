import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { PasswordInput } from '../components/PasswordInput'
import { Alert, Button, Field, Input } from '../components/ui'
import { useAuth } from '../lib/auth'
import { errMsg } from '../lib/supabase'

export default function Register() {
  const { signUp, profile } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ username: '', displayName: '', phone: '', password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  if (profile) return <Navigate to={profile.role === 'admin' ? '/admin' : '/app'} replace />

  const usernameErr = f.username && !/^[a-z0-9_.]{3,30}$/.test(f.username.toLowerCase()) ? 'Use 3 to 30 letters, numbers, dots or underscores. No spaces.' : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (usernameErr) return setError(usernameErr)
    if (f.password.length < 8) return setError('Password must be at least 8 characters.')
    if (f.password !== f.confirm) return setError('Passwords do not match.')
    setBusy(true)
    try {
      await signUp({ username: f.username, password: f.password, displayName: f.displayName, phone: f.phone })
      nav('/app/new', { replace: true })
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Create a family account"
      subtitle="Only a username and password are required. You will add the memorial details next."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-maroon-800 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Username" required error={usernameErr} hint="You will use this to sign in.">
          <Input autoFocus autoComplete="username" autoCapitalize="none" value={f.username} onChange={set('username')} placeholder="e.g. asantefamily" required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Family head name">
            <Input value={f.displayName} onChange={set('displayName')} placeholder="Optional" />
          </Field>
          <Field label="Phone number">
            <Input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="Optional" />
          </Field>
        </div>
        <Field label="Password" required hint="At least 8 characters.">
          <PasswordInput autoComplete="new-password" value={f.password} onChange={set('password')} required />
        </Field>
        <Field label="Confirm password" required>
          <PasswordInput autoComplete="new-password" value={f.confirm} onChange={set('confirm')} required />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
