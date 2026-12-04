import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, ChevronRight, Clock3, Plus, ShieldAlert } from 'lucide-react'
import { AppHeader } from '../../components/AppHeader'
import { Alert, Button, Empty, PageLoader, StatusBadge } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { burialRange, money } from '../../lib/format'
import { errMsg, photoUrl, supabase } from '../../lib/supabase'
import type { Memorial } from '../../lib/types'
import { LogoMark } from '../../components/Logo'

type Row = Memorial & { donations: { amount: number; status: string }[] }

export default function FamilyHome() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('memorials')
      .select('*, donations(amount, status)')
      .eq('owner_id', profile!.id)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(errMsg(error))
        setRows((data as Row[]) || [])
      })
  }, [profile])

  return (
    <div className="min-h-screen bg-ivory">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-stone-500">Welcome{profile?.display_name ? `, ${profile.display_name}` : ''}</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">Your memorials</h1>
          </div>
          <Link to="/app/new">
            <Button icon={<Plus className="h-4 w-4" />}>New memorial</Button>
          </Link>
        </div>

        {error && <Alert tone="error" className="mt-6">{error}</Alert>}

        {!rows ? (
          <PageLoader />
        ) : rows.length === 0 ? (
          <div className="tt-card mt-8">
            <Empty
              icon={<LogoMark size={36} />}
              title="Create your first memorial"
              body="Add the name, age, burial date and a portrait of your loved one. Once approved by our team you can start receiving and receipting donations."
              action={
                <Link to="/app/new">
                  <Button icon={<Plus className="h-4 w-4" />}>Create memorial</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-8 grid gap-4">
            {rows.map((m) => {
              const total = (m.donations || []).filter((d) => d.status === 'valid').reduce((a, b) => a + Number(b.amount), 0)
              const img = photoUrl(m.photo_path)
              return (
                <Link key={m.id} to={`/app/m/${m.id}`} className="tt-card group flex items-center gap-5 p-4 transition hover:border-maroon-200 hover:shadow-lg sm:p-5">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-stone-100 sm:h-24 sm:w-24">
                    {img && <img src={img} alt="" className="h-full w-full object-cover object-top" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={m.status} />
                    </div>
                    <h2 className="mt-1.5 truncate font-serif text-xl text-maroon-900 sm:text-2xl">{m.deceased_name}</h2>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-stone-500">
                      <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{burialRange(m)}</span>
                      {m.age != null && <span>Aged {m.age}</span>}
                    </div>
                    {m.status === 'pending' && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-amber-700"><Clock3 className="h-3.5 w-3.5" />Awaiting administrator approval</p>
                    )}
                    {(m.status === 'rejected' || m.status === 'suspended') && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-red-700"><ShieldAlert className="h-3.5 w-3.5" />{m.review_note || 'Contact the administrator for details.'}</p>
                    )}
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">Collected</p>
                    <p className="font-display text-xl font-bold text-stone-900 tabular-nums">{money(total, m.currency)}</p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-maroon-700" />
                </Link>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
