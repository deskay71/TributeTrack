import { Receipt } from '../components/Receipt'
import { printPages } from './print'
import { supabase } from './supabase'
import type { Donation, Memorial } from './types'
import { getPrintPrefs } from './booth'

/** Sanitize a string for use in a filename: strip characters that are
 * invalid across operating systems and collapse whitespace. */
function sanitizeForFile(s: string) {
  return s
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

/** Auto filename for a donation receipt PDF: donor name under the deceased
 * name, e.g. "Bonsu Ama_Kwaku Isaac_TT". */
export function receiptFilename(donation: Donation, memorial: Memorial) {
  const donor = sanitizeForFile(donation.donor_name || 'Donor')
  const deceased = sanitizeForFile(memorial.deceased_name || 'Memorial')
  return `${donor}_${deceased}_TT`
}

export async function printDonationReceipts(memorial: Memorial, donations: Donation[], actor?: string) {
  const prefs = getPrintPrefs()
  // When printing several receipts at once, name the file after the first one.
  const first = donations[0]
  const filename = first ? receiptFilename(first, memorial) : undefined
  await printPages(
    donations.map((d) => <Receipt key={d.id} memorial={memorial} donation={d} mono={prefs.mono} />),
    prefs.orientation,
    filename,
  )
  for (const d of donations) {
    supabase.rpc('mark_receipt_printed', { p_donation: d.id, p_actor: actor ?? null }).then(() => {})
  }
}
