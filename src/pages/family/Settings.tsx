import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, ExternalLink, Megaphone, MonitorPlay, RefreshCw, Trash2 } from 'lucide-react'
import { useMemorialCtx } from './MemorialLayout'
import { Alert, Button, Card, Input, useToast } from '../../components/ui'
import { MemorialEditor } from '../../components/MemorialEditor'
import { useTour } from '../../components/Tour'
import { errMsg, supabase } from '../../lib/supabase'

export default function Settings() {
  const { memorial, setMemorial, reload } = useMemorialCtx()
  const m = memorial!
  const toast = useToast()
  const { openTour } = useTour()
  const nav = useNavigate()
  const link = `${window.location.origin}/live/${m.display_token}`
  const announcerLink = `${window.location.origin}/announce/${m.display_token}`
  const [busy, setBusy] = useState<string | null>(null)

  async function regenerate() {
    if (!confirm('Generate a new live display link? Screens using the old link will stop updating.')) return
    setBusy('regen')
    const { error } = await supabase.rpc('regenerate_display_token', { p_memorial: m.id })
    setBusy(null)
    if (error) return toast(errMsg(error), 'error')
    toast('New link generated.')
    reload()
  }
  async function toggleNames(v: boolean) {
    const { data, error } = await supabase.from('memorials').update({ display_show_names: v }).eq('id', m.id).select('*').single()
    if (error) return toast(errMsg(error), 'error')
    setMemorial(data)
  }
  async function remove() {
    if (!confirm('Delete this memorial permanently? This cannot be undone.')) return
    const { error } = await supabase.from('memorials').delete().eq('id', m.id)
    if (error) return toast(errMsg(error), 'error')
    toast('Memorial deleted.')
    nav('/app')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Memorial settings</h1>
        <p className="mt-1 text-sm text-stone-500">Update the details printed on receipts and manage the live display link.</p>
      </div>

      <Card title="Live display (mirror screen)" subtitle="Open this private link on a TV, laptop or phone so other family members can watch collections live. No login required, so share it only with family.">
        {m.status === 'approved' || m.status === 'closed' ? (
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input readOnly value={link} className="font-mono text-[16px]" onFocus={(e) => e.target.select()} />
              <div className="flex gap-2">
                <Button variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={() => { navigator.clipboard?.writeText(link); toast('Link copied.') }}>Copy</Button>
                <a href={link} target="_blank" rel="noreferrer"><Button icon={<ExternalLink className="h-4 w-4" />}>Open</Button></a>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-3 text-sm text-stone-700">
                <input type="checkbox" className="h-4 w-4 accent-maroon-800" checked={m.display_show_names} onChange={(e) => toggleNames(e.target.checked)} />
                Show donor names on the live display
              </label>
              <Button variant="ghost" size="sm" loading={busy === 'regen'} icon={<RefreshCw className="h-4 w-4" />} onClick={regenerate}>Generate new link</Button>
            </div>
          </div>
        ) : (
          <Alert tone="info" title="Available after approval"><span className="inline-flex items-center gap-1.5"><MonitorPlay className="h-4 w-4" /> The live display link is activated when the memorial is approved.</span></Alert>
        )}
      </Card>

      <Card title="Announcer display (donation caller)" subtitle="Open this private link on the announcer's screen. Donations are listed largest first with the supporter's note, and can be checked off once announced. No login required, so share it only with the announcer.">
        {m.status === 'approved' || m.status === 'closed' ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input readOnly value={announcerLink} className="font-mono text-[16px]" onFocus={(e) => e.target.select()} />
            <div className="flex gap-2">
              <Button variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={() => { navigator.clipboard?.writeText(announcerLink); toast('Link copied.') }}>Copy</Button>
              <a href={announcerLink} target="_blank" rel="noreferrer"><Button icon={<Megaphone className="h-4 w-4" />}>Open</Button></a>
            </div>
          </div>
        ) : (
          <Alert tone="info" title="Available after approval"><span className="inline-flex items-center gap-1.5"><Megaphone className="h-4 w-4" /> The announcer display link is activated when the memorial is approved.</span></Alert>
        )}
      </Card>

      <MemorialEditor
        initial={m}
        submitLabel="Save changes"
        onSaved={(updated) => {
          setMemorial(updated)
          toast('Memorial updated.')
        }}
      />

      <Card title="Onboarding tour" subtitle="Replay the guided tour of the memorial dashboard.">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-stone-500">A step-by-step walkthrough of every tab and button, with the option to skip.</p>
          <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} onClick={openTour}>Replay tour</Button>
        </div>
      </Card>

      {(m.status === 'pending' || m.status === 'rejected') && (
        <Card title="Delete memorial">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-500">Memorials can be deleted while pending or rejected.</p>
            <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={remove}>Delete memorial</Button>
          </div>
        </Card>
      )}
    </div>
  )
}
