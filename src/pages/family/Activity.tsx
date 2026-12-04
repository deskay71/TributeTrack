import { useMemorialCtx } from './MemorialLayout'
import { Card } from '../../components/ui'
import { ActivityList } from '../../components/ActivityList'

export default function Activity() {
  const { memorial } = useMemorialCtx()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Activity log</h1>
        <p className="mt-1 text-sm text-stone-500">A permanent record of every sign-in, donation, print, void and change. Entries cannot be edited or deleted.</p>
      </div>
      <Card bodyClass="p-0">
        <ActivityList memorialId={memorial!.id} />
      </Card>
    </div>
  )
}
