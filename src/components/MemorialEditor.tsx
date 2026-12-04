import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ImagePlus, Info, Trash2 } from 'lucide-react'
import { Alert, Button, Field, Input, Segmented } from './ui'
import { ReceiptPreview } from './Receipt'
import { useAuth } from '../lib/auth'
import { uploadMemorialPhoto } from '../lib/photo'
import { errMsg, photoUrl, supabase } from '../lib/supabase'
import type { Memorial } from '../lib/types'
import { fmtDate } from '../lib/format'

function addDays(iso: string, n: number) {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
function diffDays(a: string, b: string) {
  return Math.round((new Date(b + 'T12:00:00Z').getTime() - new Date(a + 'T12:00:00Z').getTime()) / 86400000)
}

function PhotoPicker({ label, hint, value, file, onFile, onClear, round }: { label: string; hint: string; value: string | null; file: File | null; onFile: (f: File) => void; onClear: () => void; round?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : photoUrl(value)), [file, value])
  return (
    <div>
      <p className="tt-label">{label}</p>
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => ref.current?.click()} className={`group relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden border-2 border-dashed border-stone-300 bg-stone-50 transition hover:border-maroon-400 ${round ? 'h-20 w-20 rounded-full' : 'h-28 w-24 rounded-xl'}`}>
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover object-top" /> : <ImagePlus className="h-6 w-6 text-stone-400 group-hover:text-maroon-600" />}
        </button>
        <div className="min-w-0 text-[13px] text-stone-500">
          <p>{hint}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => ref.current?.click()}>
              {preview ? 'Change photo' : 'Upload photo'}
            </Button>
            {preview && (
              <Button type="button" size="sm" variant="ghost" onClick={onClear} icon={<Trash2 className="h-3.5 w-3.5" />}>
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}

export function MemorialEditor({ initial, onSaved, submitLabel = 'Submit for approval' }: { initial?: Memorial | null; onSaved: (m: Memorial) => void; submitLabel?: string }) {
  const { profile } = useAuth()
  const today = new Date().toISOString().slice(0, 10)
  const [f, setF] = useState({
    deceased_name: initial?.deceased_name || '',
    title_line: initial?.title_line || 'The Entire Family Of The Late',
    age: initial?.age != null ? String(initial.age) : '',
    date_of_birth: initial?.date_of_birth || '',
    date_of_death: initial?.date_of_death || '',
    burial_start: initial?.burial_start || today,
    location: initial?.location || '',
    family_contact_name: initial?.family_contact_name || profile?.display_name || '',
    family_contact_phone: initial?.family_contact_phone || profile?.phone || '',
    receipt_message: initial?.receipt_message || 'May God Bless You For Your Kind Contributions',
  })
  const [days, setDays] = useState<'1' | '2' | '3'>(initial ? (String(Math.min(3, diffDays(initial.burial_start, initial.burial_end) + 1)) as '1' | '2' | '3') : '1')
  const [photo, setPhoto] = useState<string | null>(initial?.photo_path || null)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photo2, setPhoto2] = useState<string | null>(initial?.secondary_photo_path || null)
  const [photo2File, setPhoto2File] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previewW, setPreviewW] = useState(400)
  const previewBox = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = previewBox.current
    if (!el) return
    const ro = new ResizeObserver(() => setPreviewW(Math.min(560, el.clientWidth)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  const burialEnd = addDays(f.burial_start, Number(days) - 1)

  const photoPreview = useMemo(() => (photoFile ? URL.createObjectURL(photoFile) : photo), [photoFile, photo])
  const photo2Preview = useMemo(() => (photo2File ? URL.createObjectURL(photo2File) : photo2), [photo2File, photo2])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!f.deceased_name.trim()) return setError('Enter the name of the deceased.')
    if (!photo && !photoFile) return setError('Upload a portrait of the deceased. It appears on every receipt.')
    const age = f.age ? Number(f.age) : null
    if (age != null && (isNaN(age) || age < 0 || age > 130)) return setError('Enter a valid age.')
    setBusy(true)
    try {
      let photo_path = photo
      let secondary_photo_path = photo2
      if (photoFile) photo_path = await uploadMemorialPhoto(profile!.id, photoFile, 'portrait')
      if (photo2File) secondary_photo_path = await uploadMemorialPhoto(profile!.id, photo2File, 'secondary')
      const payload = {
        deceased_name: f.deceased_name.trim().replace(/\s+/g, ' '),
        title_line: f.title_line.trim() || 'The Entire Family Of The Late',
        age,
        date_of_birth: f.date_of_birth || null,
        date_of_death: f.date_of_death || null,
        burial_start: f.burial_start,
        burial_end: burialEnd,
        location: f.location.trim() || null,
        family_contact_name: f.family_contact_name.trim() || null,
        family_contact_phone: f.family_contact_phone.trim() || null,
        receipt_message: f.receipt_message.trim() || 'May God Bless You For Your Kind Contributions',
        photo_path,
        secondary_photo_path,
      }
      const q = initial
        ? supabase.from('memorials').update(payload).eq('id', initial.id).select('*').single()
        : supabase.from('memorials').insert(payload).select('*').single()
      const { data, error } = await q
      if (error) throw error
      onSaved(data as Memorial)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_minmax(0,520px)]">
      <div className="space-y-6">
        {error && <Alert tone="error">{error}</Alert>}
        <section className="tt-card space-y-5 p-5 sm:p-6">
          <h3 className="font-display text-[15px] font-bold text-stone-900">The deceased</h3>
          <Field label="Full name of the deceased" required hint="Printed in large letters on every receipt.">
            <Input value={f.deceased_name} onChange={set('deceased_name')} placeholder="e.g. Peter Atitso Ocloo" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Age" hint="Shown in the receipt badge.">
              <Input type="number" inputMode="numeric" min={0} max={130} value={f.age} onChange={set('age')} placeholder="e.g. 62" />
            </Field>
            <Field label="Date of birth">
              <Input type="date" value={f.date_of_birth} onChange={set('date_of_birth')} />
            </Field>
            <Field label="Date of death">
              <Input type="date" value={f.date_of_death} onChange={set('date_of_death')} />
            </Field>
          </div>
          <PhotoPicker label="Portrait (required)" hint="A clear head-and-shoulders photo. It appears on the right side of every receipt." value={photo} file={photoFile} onFile={setPhotoFile} onClear={() => { setPhoto(null); setPhotoFile(null) }} />
          <PhotoPicker round label="Small round photo (optional)" hint="Often a younger photo. Shown in the circle beside the blessing. The portrait is used if left empty." value={photo2} file={photo2File} onFile={setPhoto2File} onClear={() => { setPhoto2(null); setPhoto2File(null) }} />
        </section>

        <section className="tt-card space-y-5 p-5 sm:p-6">
          <h3 className="font-display text-[15px] font-bold text-stone-900">Burial and donation days</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Burial date" required hint="The day donations are received.">
              <Input type="date" value={f.burial_start} onChange={set('burial_start')} required />
            </Field>
            <Field label="Number of days" hint="Some funerals run over two or three days.">
              <Segmented value={days} onChange={setDays} className="flex w-full" options={[{ value: '1', label: '1 day' }, { value: '2', label: '2 days' }, { value: '3', label: '3 days' }]} />
            </Field>
          </div>
          {days !== '1' && (
            <p className="flex items-center gap-2 rounded-lg bg-parchment px-3 py-2 text-[13px] text-stone-600">
              <Info className="h-4 w-4 text-gold-700" /> Donations will be tracked from {fmtDate(f.burial_start, { weekday: 'short', day: 'numeric', month: 'short' })} to {fmtDate(burialEnd, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}.
            </p>
          )}
          <Field label="Venue / location">
            <Input value={f.location} onChange={set('location')} placeholder="e.g. Family House, Ho" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Family contact person">
              <Input value={f.family_contact_name} onChange={set('family_contact_name')} />
            </Field>
            <Field label="Contact phone" hint="Used by the administrator for verification.">
              <Input type="tel" value={f.family_contact_phone} onChange={set('family_contact_phone')} />
            </Field>
          </div>
        </section>

        <section className="tt-card space-y-5 p-5 sm:p-6">
          <h3 className="font-display text-[15px] font-bold text-stone-900">Receipt wording</h3>
          <Field label="Opening line">
            <Input value={f.title_line} onChange={set('title_line')} maxLength={48} />
          </Field>
          <Field label="Blessing message" hint="Keep it short so it fits the bottom banner.">
            <Input value={f.receipt_message} onChange={set('receipt_message')} maxLength={52} />
          </Field>
        </section>

        <div className="flex justify-end">
          <Button type="submit" size="lg" loading={busy}>
            {submitLabel}
          </Button>
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div ref={previewBox}>
          <p className="tt-label">Receipt preview</p>
          <ReceiptPreview
            width={previewW}
            memorial={{
              deceased_name: f.deceased_name || 'Name Of The Deceased',
              title_line: f.title_line,
              age: f.age ? Number(f.age) : null,
              photo_path: photoPreview,
              secondary_photo_path: photo2Preview,
              receipt_message: f.receipt_message,
              currency: 'GHS',
            }}
            donation={null}
          />
          <p className="mt-3 text-xs text-stone-500">Printed true-size at 105 mm x 74 mm (A7). Donor, amount and date are filled in automatically at the booth.</p>
        </div>
      </aside>
    </form>
  )
}
