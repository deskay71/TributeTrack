import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '../../components/AppHeader'
import { MemorialEditor } from '../../components/MemorialEditor'
import { useToast } from '../../components/ui'

export default function MemorialForm() {
  const nav = useNavigate()
  const toast = useToast()
  return (
    <div className="min-h-screen bg-ivory">
      <AppHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Link to="/app" className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-maroon-800">
          <ArrowLeft className="h-4 w-4" /> Back to memorials
        </Link>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">Create a memorial</h1>
        <p className="mt-1.5 max-w-2xl text-[15px] text-stone-500">These details personalise the donation receipts. The administrator will review and approve the memorial before donations can be recorded.</p>
        <div className="mt-8">
          <MemorialEditor
            onSaved={(m) => {
              toast('Memorial submitted for approval.')
              nav(`/app/m/${m.id}`, { replace: true })
            }}
          />
        </div>
      </main>
    </div>
  )
}
