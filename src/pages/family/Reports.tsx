import { useMemo, useState } from 'react'
import { FileSpreadsheet, LockKeyhole, PhoneCall, Printer, ReceiptText } from 'lucide-react'
import { useMemorialCtx } from './MemorialLayout'
import { Alert, Button, Card, Modal, Select, useToast } from '../../components/ui'
import { CashUpReport } from '../../components/CashUpReport'
import { FinalReport } from '../../components/FinalReport'
import { exportDonationsXlsx, exportFullReport, exportThankYouList, thankYouRows } from '../../lib/excel'
import { printPages } from '../../lib/print'
import { errMsg, supabase } from '../../lib/supabase'
import { burialDays, money } from '../../lib/format'

export default function Reports() {
  const { memorial, donations, disbursements, reload } = useMemorialCtx()
  const m = memorial!
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const [closeOpen, setCloseOpen] = useState(false)
  const [withRegister, setWithRegister] = useState(true)
  const [cashDay, setCashDay] = useState('')
  const cashDays = useMemo(() => {
    const set = new Set([...burialDays(m), ...donations.map((d) => d.created_at.slice(0, 10))])
    return Array.from(set).sort().reverse()
  }, [donations, m])
  const cashDayValue = cashDay || cashDays[0] || ''
  const thanks = useMemo(() => thankYouRows(donations), [donations])
  const withPhone = thanks.filter((t) => t.phone).length

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key)
    try {
      await fn()
      toast('Download started.')
    } catch (e) {
      toast(errMsg(e), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function closeCollections() {
    const { error } = await supabase.rpc('close_memorial', { p_memorial: m.id })
    if (error) return toast(errMsg(error), 'error')
    setCloseOpen(false)
    toast('Collections closed.')
    reload()
  }

  const exports = [
    { key: 'thanks', icon: PhoneCall, title: 'Donor thank-you list', body: `${thanks.length} donors, ${withPhone} with phone numbers. Includes a Called column for the family to tick off.`, action: () => exportThankYouList(m, donations) },
    { key: 'full', icon: FileSpreadsheet, title: 'Complete financial workbook', body: 'Summary, donation register, recipients, groups, disbursements and thank-you list in one Excel file.', action: () => exportFullReport(m, donations, disbursements) },
    { key: 'register', icon: ReceiptText, title: 'Donation register', body: `All ${donations.length} entries including voided records, with transaction IDs and recorders.`, action: () => exportDonationsXlsx(m, donations) },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Reports and exports</h1>
          <p className="mt-1 text-sm text-stone-500">Generate the final financial report after the funeral and download the donor list for thank-you calls.</p>
        </div>
        {m.status === 'approved' && (
          <Button variant="secondary" icon={<LockKeyhole className="h-4 w-4" />} onClick={() => setCloseOpen(true)}>Close collections</Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {exports.map((e) => (
          <div key={e.key} className="tt-card flex flex-col p-5">
            <span className="inline-flex w-fit rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><e.icon className="h-5 w-5" /></span>
            <h3 className="mt-4 font-display text-[15px] font-bold text-stone-900">{e.title}</h3>
            <p className="mt-1.5 flex-1 text-[13px] text-stone-500">{e.body}</p>
            <Button className="mt-4" variant="secondary" loading={busy === e.key} onClick={() => run(e.key, e.action)} icon={<FileSpreadsheet className="h-4 w-4" />}>Download Excel</Button>
          </div>
        ))}
      </div>

      <Card
        title="Booth cash-up"
        subtitle="End-of-day reconciliation for the donation booth: totals by payment method, voided entries with reasons, per-recorder breakdown and the day's register."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <Select value={cashDayValue} onChange={(e) => setCashDay(e.target.value)} className="h-10 w-auto">
              {cashDays.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
            <Button icon={<Printer className="h-4 w-4" />} onClick={() => {
              printPages([<CashUpReport key="c" memorial={m} day={cashDayValue} donations={donations} />], 'A4')
              supabase.rpc('log_event', { p_memorial: m.id, p_action: 'cashup_printed', p_details: { day: cashDayValue } }).then(() => {})
            }}>Print / Save PDF</Button>
          </div>
        }
      >
        <div className="max-h-[900px] overflow-auto rounded-xl border border-stone-200 bg-stone-50 p-4 sm:p-8">
          <div className="mx-auto rounded-lg bg-white p-6 shadow-sm sm:p-10" style={{ maxWidth: 860 }}>
            <CashUpReport memorial={m} day={cashDayValue} donations={donations} />
          </div>
        </div>
      </Card>

      <Card
        title="Final financial report"
        subtitle={`Total collected ${money(donations.filter((d) => d.status === 'valid').reduce((a, b) => a + b.amount, 0), m.currency)}. Print on A4 or save as PDF from the print dialog.`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-stone-600">
              <input type="checkbox" className="h-4 w-4 accent-maroon-800" checked={withRegister} onChange={(e) => setWithRegister(e.target.checked)} />
              Include full register
            </label>
            <Button icon={<Printer className="h-4 w-4" />} onClick={() => {
              printPages([<FinalReport key="r" memorial={m} donations={donations} disbursements={disbursements} includeRegister={withRegister} />], 'A4')
              supabase.rpc('log_event', { p_memorial: m.id, p_action: 'report_printed', p_details: {} }).then(() => {})
            }}>Print / Save PDF</Button>
          </div>
        }
      >
        <div className="max-h-[900px] overflow-auto rounded-xl border border-stone-200 bg-stone-50 p-4 sm:p-8">
          <div className="mx-auto rounded-lg bg-white p-6 shadow-sm sm:p-10" style={{ maxWidth: 860 }}>
            <FinalReport memorial={m} donations={donations} disbursements={disbursements} includeRegister={withRegister} />
          </div>
        </div>
      </Card>

      <Modal open={closeOpen} onClose={() => setCloseOpen(false)} size="sm" title="Close collections" footer={<><Button variant="secondary" onClick={() => setCloseOpen(false)}>Cancel</Button><Button onClick={closeCollections}>Close collections</Button></>}>
        <Alert tone="warn">Closing ends any active booth session and stops new donations. Reports, exports and disbursements remain available. Contact the administrator to reopen.</Alert>
      </Modal>
    </div>
  )
}
