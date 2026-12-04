import { useEffect, useState } from 'react'
import { Card } from '../../components/ui'
import { ActivityList } from '../../components/ActivityList'
import { supabase } from '../../lib/supabase'

export default function AdminActivity() {
  const [names, setNames] = useState<Record<string, string>>({})
  useEffect(() => {
    supabase.from('memorials').select('id, deceased_name').then(({ data }) => setNames(Object.fromEntries((data || []).map((m) => [m.id, m.deceased_name]))))
  }, [])
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Platform activity</h1>
        <p className="mt-1 text-sm text-stone-500">Audit trail across every memorial and account.</p>
      </div>
      <Card bodyClass="p-0">
        <ActivityList showMemorial memorialNames={names} />
      </Card>
    </div>
  )
}
