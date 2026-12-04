import type { Worksheet } from 'exceljs'
import type { Disbursement, Donation, Memorial } from './types'
import { CATEGORY_LABEL, DISBURSEMENT_LABEL, METHOD_LABEL, fmtDate, fmtTime, recipientLabel } from './format'
import { supabase } from './supabase'
import { summarize } from './useMemorial'

const MAROON = 'FF5C0F14'
const GOLD = 'FFC9A24A'

function safeName(s: string) {
  return s.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')
}

async function download(wb: import('exceljs').Workbook, filename: string) {
  const buf = await wb.xlsx.writeBuffer()
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function header(ws: Worksheet, memorial: Memorial, title: string, cols: number) {
  ws.mergeCells(1, 1, 1, cols)
  ws.mergeCells(2, 1, 2, cols)
  const t = ws.getCell(1, 1)
  t.value = `The Late ${memorial.deceased_name}`
  t.font = { name: 'Calibri', size: 16, bold: true, color: { argb: MAROON } }
  const s = ws.getCell(2, 1)
  s.value = `${title}  |  Generated ${fmtDate(new Date())} ${fmtTime(new Date().toISOString())} by TributeTrack`
  s.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF57534E' } }
  ws.addRow([])
}

function styleHeaderRow(ws: Worksheet, rowNumber: number) {
  const row = ws.getRow(rowNumber)
  row.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MAROON } }
    c.alignment = { vertical: 'middle' }
    c.border = { bottom: { style: 'thin', color: { argb: GOLD } } }
  })
  row.height = 20
}

function table(ws: Worksheet, columns: { header: string; key: string; width: number; money?: boolean }[], rows: Record<string, unknown>[]) {
  const start = ws.rowCount + 1
  ws.addRow(columns.map((c) => c.header))
  styleHeaderRow(ws, start)
  columns.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.width
    if (c.money) ws.getColumn(i + 1).numFmt = '#,##0.00'
  })
  for (const r of rows) ws.addRow(columns.map((c) => r[c.key] ?? ''))
  ws.views = [{ state: 'frozen', ySplit: start }]
  ws.autoFilter = { from: { row: start, column: 1 }, to: { row: start, column: columns.length } }
  return start
}

function donationRow(d: Donation) {
  return {
    no: d.receipt_no,
    date: fmtDate(d.created_at),
    time: fmtTime(d.created_at),
    donor: d.donor_name,
    phone: d.donor_phone || '',
    type: CATEGORY_LABEL[d.donor_category] || d.donor_category,
    group: d.affiliation || '',
    to: recipientLabel(d),
    amount: Number(d.amount),
    method: METHOD_LABEL[d.method],
    provider: d.provider || '',
    account: d.account_number || '',
    txn: d.transaction_id || '',
    rep: d.rep_name || '',
    status: d.status === 'void' ? `VOID (${d.void_reason || ''})` : 'Valid',
  }
}

const DONATION_COLS = [
  { header: 'Receipt No.', key: 'no', width: 11 },
  { header: 'Date', key: 'date', width: 13 },
  { header: 'Time', key: 'time', width: 8 },
  { header: 'Donor / Group', key: 'donor', width: 32 },
  { header: 'Phone', key: 'phone', width: 16 },
  { header: 'Donor type', key: 'type', width: 16 },
  { header: 'Group / Source', key: 'group', width: 24 },
  { header: 'To', key: 'to', width: 26 },
  { header: 'Amount (GHS)', key: 'amount', width: 14, money: true },
  { header: 'Method', key: 'method', width: 14 },
  { header: 'Network / Bank', key: 'provider', width: 18 },
  { header: 'Sent from', key: 'account', width: 18 },
  { header: 'Transaction ID', key: 'txn', width: 20 },
  { header: 'Recorded by', key: 'rep', width: 18 },
  { header: 'Status', key: 'status', width: 18 },
]

export function thankYouRows(donations: Donation[]) {
  const map = new Map<string, { name: string; phone: string; group: string; type: string; total: number; count: number; to: Set<string>; last: string }>()
  for (const d of donations.filter((x) => x.status === 'valid')) {
    const key = (d.donor_phone ? d.donor_phone.replace(/\D/g, '') : '') || d.donor_name.trim().toLowerCase()
    const cur = map.get(key) || { name: d.donor_name, phone: d.donor_phone || '', group: d.affiliation || '', type: CATEGORY_LABEL[d.donor_category] || '', total: 0, count: 0, to: new Set<string>(), last: d.created_at }
    cur.total += Number(d.amount)
    cur.count += 1
    cur.to.add(recipientLabel(d))
    if (!cur.phone && d.donor_phone) cur.phone = d.donor_phone
    if (!cur.group && d.affiliation) cur.group = d.affiliation
    map.set(key, cur)
  }
  return Array.from(map.values())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r, i) => ({ sn: i + 1, name: r.name, phone: r.phone, group: r.group, type: r.type, total: r.total, count: r.count, to: Array.from(r.to).join(', '), called: '', notes: '' }))
}

const THANKS_COLS = [
  { header: 'S/N', key: 'sn', width: 6 },
  { header: 'Donor / Group', key: 'name', width: 34 },
  { header: 'Phone number', key: 'phone', width: 18 },
  { header: 'Group / Source', key: 'group', width: 26 },
  { header: 'Donor type', key: 'type', width: 16 },
  { header: 'Total given (GHS)', key: 'total', width: 16, money: true },
  { header: 'Donations', key: 'count', width: 10 },
  { header: 'Given to', key: 'to', width: 30 },
  { header: 'Called (Yes/No)', key: 'called', width: 14 },
  { header: 'Notes', key: 'notes', width: 30 },
]

async function newBook() {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'TributeTrack'
  wb.created = new Date()
  return wb
}

function logExport(memorialId: string, kind: string, rows: number) {
  supabase.rpc('log_event', { p_memorial: memorialId, p_action: 'export_generated', p_details: { kind, rows } }).then(() => {})
}

export async function exportThankYouList(memorial: Memorial, donations: Donation[]) {
  const wb = await newBook()
  const ws = wb.addWorksheet('Thank-you calls')
  header(ws, memorial, 'Donors and phone numbers for thank-you calls', THANKS_COLS.length)
  const rows = thankYouRows(donations)
  table(ws, THANKS_COLS, rows)
  await download(wb, `${safeName(memorial.deceased_name)}_Donor_Thank_You_List.xlsx`)
  logExport(memorial.id, 'thank_you_list', rows.length)
}

export async function exportDonationsXlsx(memorial: Memorial, donations: Donation[]) {
  const wb = await newBook()
  const ws = wb.addWorksheet('Donations')
  header(ws, memorial, 'Donation register', DONATION_COLS.length)
  table(ws, DONATION_COLS, donations.map(donationRow))
  await download(wb, `${safeName(memorial.deceased_name)}_Donations.xlsx`)
  logExport(memorial.id, 'donations', donations.length)
}

export async function exportFullReport(memorial: Memorial, donations: Donation[], disbursements: Disbursement[]) {
  const wb = await newBook()
  const s = summarize(donations, disbursements)

  const sum = wb.addWorksheet('Summary')
  header(sum, memorial, 'Final financial summary', 2)
  sum.getColumn(1).width = 36
  sum.getColumn(2).width = 22
  const lines: [string, string | number][] = [
    ['Burial date(s)', memorial.burial_start === memorial.burial_end ? fmtDate(memorial.burial_start) : `${fmtDate(memorial.burial_start)} to ${fmtDate(memorial.burial_end)}`],
    ['Venue', memorial.location || ''],
    ['', ''],
    ['Total collected (GHS)', s.total],
    ['  Cash', s.byMethod.cash],
    ['  Mobile Money', s.byMethod.momo],
    ['  Bank', s.byMethod.bank],
    ['Total disbursed (GHS)', s.disbursed],
    ['Balance (GHS)', s.balance],
    ['Cash on hand (cash received less cash paid)', s.cashOnHand],
    ['', ''],
    ['Number of valid donations', s.count],
    ['Number of unique donors', s.donors],
    ['Voided entries', s.voidCount],
    ['Average donation (GHS)', Math.round(s.average * 100) / 100],
  ]
  for (const [k, v] of lines) {
    const r = sum.addRow([k, v])
    if (typeof v === 'number' && k.includes('GHS')) r.getCell(2).numFmt = '#,##0.00'
    if (['Total collected (GHS)', 'Total disbursed (GHS)', 'Balance (GHS)'].includes(k)) r.font = { bold: true }
  }

  const ws = wb.addWorksheet('Donations')
  header(ws, memorial, 'Donation register', DONATION_COLS.length)
  table(ws, DONATION_COLS, donations.map(donationRow))

  const rec = wb.addWorksheet('By recipient')
  header(rec, memorial, 'Totals by recipient', 3)
  const byRec = new Map<string, { total: number; count: number }>()
  for (const d of s.valid) {
    const k = recipientLabel(d)
    const c = byRec.get(k) || { total: 0, count: 0 }
    byRec.set(k, { total: c.total + Number(d.amount), count: c.count + 1 })
  }
  table(rec, [{ header: 'Recipient', key: 'k', width: 36 }, { header: 'Donations', key: 'c', width: 12 }, { header: 'Total (GHS)', key: 't', width: 16, money: true }], Array.from(byRec.entries()).sort((a, b) => b[1].total - a[1].total).map(([k, v]) => ({ k, c: v.count, t: v.total })))

  const grp = wb.addWorksheet('By group or source')
  header(grp, memorial, 'Totals by group, donor type and source', 3)
  const byGrp = new Map<string, { total: number; count: number }>()
  for (const d of s.valid) {
    const k = d.affiliation || `(${CATEGORY_LABEL[d.donor_category] || 'Individual'}, no group)`
    const c = byGrp.get(k) || { total: 0, count: 0 }
    byGrp.set(k, { total: c.total + Number(d.amount), count: c.count + 1 })
  }
  table(grp, [{ header: 'Group / Source', key: 'k', width: 40 }, { header: 'Donations', key: 'c', width: 12 }, { header: 'Total (GHS)', key: 't', width: 16, money: true }], Array.from(byGrp.entries()).sort((a, b) => b[1].total - a[1].total).map(([k, v]) => ({ k, c: v.count, t: v.total })))

  const dis = wb.addWorksheet('Disbursements')
  header(dis, memorial, 'Disbursements', 7)
  table(
    dis,
    [
      { header: 'Date', key: 'date', width: 13 },
      { header: 'Description', key: 'desc', width: 36 },
      { header: 'Category', key: 'cat', width: 20 },
      { header: 'Paid to', key: 'payee', width: 24 },
      { header: 'Method', key: 'method', width: 12 },
      { header: 'Reference', key: 'ref', width: 18 },
      { header: 'Amount (GHS)', key: 'amount', width: 14, money: true },
    ],
    disbursements.map((d) => ({ date: fmtDate(d.spent_on), desc: d.description, cat: DISBURSEMENT_LABEL[d.category] || d.category, payee: d.payee || '', method: METHOD_LABEL[d.method] || d.method, ref: d.reference || '', amount: Number(d.amount) })),
  )

  const thanks = wb.addWorksheet('Thank-you calls')
  header(thanks, memorial, 'Donors and phone numbers for thank-you calls', THANKS_COLS.length)
  table(thanks, THANKS_COLS, thankYouRows(donations))

  await download(wb, `${safeName(memorial.deceased_name)}_Final_Report.xlsx`)
  logExport(memorial.id, 'final_report', donations.length)
}
