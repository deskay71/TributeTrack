export type Role = 'admin' | 'family'
export type MemorialStatus = 'pending' | 'approved' | 'rejected' | 'suspended' | 'closed'
export type Method = 'cash' | 'momo' | 'bank'

export interface Profile {
  id: string
  username: string
  display_name: string | null
  phone: string | null
  role: Role
  created_at: string
}

export interface Memorial {
  id: string
  owner_id: string
  deceased_name: string
  title_line: string
  age: number | null
  date_of_birth: string | null
  date_of_death: string | null
  burial_start: string
  burial_end: string
  location: string | null
  family_contact_name: string | null
  family_contact_phone: string | null
  photo_path: string | null
  secondary_photo_path: string | null
  receipt_message: string
  currency: string
  status: MemorialStatus
  review_note: string | null
  reviewed_at: string | null
  display_token: string
  display_show_names: boolean
  receipt_seq: number
  created_at: string
  updated_at: string
}

export interface Beneficiary {
  id: string
  memorial_id: string
  name: string
  relationship: string
  created_at: string
}

export interface Representative {
  id: string
  memorial_id: string
  full_name: string
  phone: string | null
  relationship: string | null
  role: 'recorder' | 'supervisor'
  active: boolean
  created_at: string
}

export interface BoothSession {
  id: string
  memorial_id: string
  representative_id: string
  rep_name: string
  rep_role: string
  device_label: string | null
  started_at: string
  last_seen_at: string
  ended_at: string | null
  end_reason: string | null
}

export interface Donation {
  id: string
  memorial_id: string
  receipt_no: number
  donor_name: string
  donor_phone: string | null
  donor_category: string
  affiliation: string | null
  recipient_type: string
  recipient_name: string | null
  amount: number
  method: Method
  provider: string | null
  account_number: string | null
  transaction_id: string | null
  note: string | null
  representative_id: string | null
  rep_name: string | null
  session_id: string | null
  status: 'valid' | 'void'
  void_reason: string | null
  voided_at: string | null
  voided_by_name: string | null
  print_count: number
  created_at: string
}

export interface Disbursement {
  id: string
  memorial_id: string
  description: string
  category: string
  payee: string | null
  amount: number
  method: string
  reference: string | null
  spent_on: string
  created_at: string
}

export interface ActivityLog {
  id: number
  memorial_id: string | null
  actor_user: string | null
  actor_name: string | null
  session_id: string | null
  action: string
  details: Record<string, unknown>
  created_at: string
}

export interface BoothSessionToken {
  session_id: string
  token: string
  rep_id: string
  rep_name: string
  rep_role: 'recorder' | 'supervisor'
  memorial_id: string
}
