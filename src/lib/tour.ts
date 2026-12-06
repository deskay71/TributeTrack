/** First-run onboarding tour for the family head. Each step either shows a
 * centered card (no target) or highlights a specific element on the page and
 * explains what it does. Steps with a `path` navigate to that route first. */

export type TourStep = {
  id: string
  /** Route (relative to the memorial) to navigate to before highlighting. */
  path?: string
  /** data-tour attribute of the element to spotlight. */
  target?: string
  title: string
  body: string
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to TributeTrack',
    body: 'This quick tour walks you through every part of your memorial. Tap Next to move through the features, or Skip to explore on your own — you can replay the tour anytime from Memorial settings.',
  },
  {
    id: 'overview',
    path: '',
    target: 'nav-overview',
    title: 'Live overview',
    body: 'Your home base. It shows today’s collections, method breakdowns and booth status, updating live as donations are recorded.',
  },
  {
    id: 'boothboard',
    path: 'boothboard',
    target: 'nav-boothboard',
    title: 'Booth board',
    body: 'A live board of every donation recorded at the booth today — perfect for a screen at the donation point. Amounts can be hidden with the eye button.',
  },
  {
    id: 'donations',
    path: 'donations',
    target: 'nav-donations',
    title: 'Donations',
    body: 'Every contribution with its receipt number. Reprint receipts, void mistaken entries and search the full record here.',
  },
  {
    id: 'disbursements',
    path: 'disbursements',
    target: 'nav-disbursements',
    title: 'Disbursements',
    body: 'Record money paid out to recipients. This keeps collections accountable and shows exactly how much has been disbursed versus collected.',
  },
  {
    id: 'team',
    path: 'team',
    target: 'nav-team',
    title: 'Team and recipients',
    body: 'Add your booth recorders and supervisors, and the beneficiaries who receive the funds. Each recorder gets a PIN to start a session.',
  },
  {
    id: 'reports',
    path: 'reports',
    target: 'nav-reports',
    title: 'Reports and exports',
    body: 'Print the booth cash-up report and export your donation and disbursement records whenever you need a record for the family.',
  },
  {
    id: 'activity',
    path: 'activity',
    target: 'nav-activity',
    title: 'Activity log',
    body: 'A complete audit trail of every change — who recorded, voided or disbursed what, and when.',
  },
  {
    id: 'settings',
    path: 'settings',
    target: 'nav-settings',
    title: 'Memorial settings',
    body: 'Edit the memorial details and manage your live display and announcer links. You can also replay this tour from here.',
  },
  {
    id: 'booth',
    target: 'open-booth',
    title: 'Open the donation booth',
    body: 'This opens the recording booth where donations are entered, receipts printed and sessions managed. It unlocks once your memorial is approved.',
  },
  {
    id: 'done',
    title: 'You’re all set',
    body: 'That’s the tour. Everything you need to run collections for your loved one is right here in the sidebar. Replay the tour anytime from Memorial settings.',
  },
]

const KEY = 'tt-tour-done'

/** Whether the family head has already completed (or skipped) the tour. */
export function isTourDone() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function markTourDone() {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    /* storage unavailable */
  }
}

export function clearTourDone() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* storage unavailable */
  }
}
