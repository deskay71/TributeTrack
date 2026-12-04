import { Receipt } from '../components/Receipt'
import { printPages } from './print'
import { supabase } from './supabase'
import type { Donation, Memorial } from './types'
import { getPrintPrefs } from './booth'

export async function printDonationReceipts(memorial: Memorial, donations: Donation[], actor?: string) {
  const prefs = getPrintPrefs()
  await printPages(
    donations.map((d) => <Receipt key={d.id} memorial={memorial} donation={d} mono={prefs.mono} />),
    prefs.orientation,
  )
  for (const d of donations) {
    supabase.rpc('mark_receipt_printed', { p_donation: d.id, p_actor: actor ?? null }).then(() => {})
  }
}
