import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { PageLoader, ToastProvider } from './components/ui'
import { Preloader } from './components/Preloader'
import { BoothLockGuard } from './components/BoothLockGuard'
import { ErrorBoundary } from './components/ErrorBoundary'
import { SWRegister } from './components/SWRegister'
import { useTableLabels } from './lib/tableLabels'

const Landing = lazy(() => import('./pages/Landing'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Recovery = lazy(() => import('./pages/Recovery'))
const LiveDisplay = lazy(() => import('./pages/LiveDisplay'))
const AnnouncerDisplay = lazy(() => import('./pages/AnnouncerDisplay'))
const FamilyHome = lazy(() => import('./pages/family/FamilyHome'))
const MemorialForm = lazy(() => import('./pages/family/MemorialForm'))
const MemorialLayout = lazy(() => import('./pages/family/MemorialLayout'))
const Overview = lazy(() => import('./pages/family/Overview'))
const Donations = lazy(() => import('./pages/family/Donations'))
const Disbursements = lazy(() => import('./pages/family/Disbursements'))
const Team = lazy(() => import('./pages/family/Team'))
const Reports = lazy(() => import('./pages/family/Reports'))
const Activity = lazy(() => import('./pages/family/Activity'))
const Settings = lazy(() => import('./pages/family/Settings'))
const Booth = lazy(() => import('./pages/family/Booth'))
const BoothBoard = lazy(() => import('./pages/family/BoothBoard'))
const Account = lazy(() => import('./pages/Account'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'))
const AdminMemorials = lazy(() => import('./pages/admin/AdminMemorials'))
const AdminMemorialDetail = lazy(() => import('./pages/admin/AdminMemorialDetail'))
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'))
const AdminActivity = lazy(() => import('./pages/admin/AdminActivity'))

function RequireAuth({ children, role }: { children: ReactNode; role?: 'admin' | 'family' }) {
  const { session, profile, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <PageLoader />
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  if (!profile) return <PageLoader label="Loading your account" />
  if (role === 'admin' && profile.role !== 'admin') return <Navigate to="/app" replace />
  if (role === 'family' && profile.role === 'admin') return <Navigate to="/admin" replace />
  return <>{children}</>
}

function Shell() {
  const { loading } = useAuth()
  useTableLabels()
  const [minDone, setMinDone] = useState(false)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), 5000)
    return () => clearTimeout(t)
  }, [])
  const ready = minDone && !loading
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setGone(true), 550)
    return () => clearTimeout(t)
  }, [ready])

  const loc = useLocation()

  return (
    <>
      {!gone && <Preloader leaving={ready} />}
      {!loading && (
        <ErrorBoundary resetKey={loc.pathname}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/recovery" element={<Recovery />} />
            <Route path="/live/:token" element={<LiveDisplay />} />
            <Route path="/announce/:token" element={<AnnouncerDisplay />} />
            <Route path="/account" element={<RequireAuth><BoothLockGuard><Account /></BoothLockGuard></RequireAuth>} />

            <Route path="/app" element={<RequireAuth role="family"><BoothLockGuard><FamilyHome /></BoothLockGuard></RequireAuth>} />
            <Route path="/app/new" element={<RequireAuth role="family"><BoothLockGuard><MemorialForm /></BoothLockGuard></RequireAuth>} />
            <Route path="/booth/:id" element={<RequireAuth role="family"><Booth /></RequireAuth>} />
            <Route path="/app/m/:id" element={<RequireAuth role="family"><BoothLockGuard><MemorialLayout /></BoothLockGuard></RequireAuth>}>
              <Route index element={<Overview />} />
              <Route path="boothboard" element={<BoothBoard />} />
              <Route path="donations" element={<Donations />} />
              <Route path="disbursements" element={<Disbursements />} />
              <Route path="team" element={<Team />} />
              <Route path="reports" element={<Reports />} />
              <Route path="activity" element={<Activity />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            <Route path="/admin" element={<RequireAuth role="admin"><AdminLayout /></RequireAuth>}>
              <Route index element={<AdminOverview />} />
              <Route path="memorials" element={<AdminMemorials />} />
              <Route path="memorials/:id" element={<AdminMemorialDetail />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="activity" element={<AdminActivity />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
      )}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <SWRegister />
          <Shell />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
