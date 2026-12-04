import { supabase } from '../../lib/supabase'
import type { Memorial } from '../../lib/types'

export type AdminMemorial = Memorial & { owner: { username: string; display_name: string | null; phone: string | null } | null }

export interface PlatformStats {
  memorials_by_status: Record<string, number>
  users: number
  totals: { total: number; count: number; cash: number; momo: number; bank: number; today: number; today_count: number }
  voided: number
  disbursed: number
  daily: { day: string; total: number; count: number }[]
  per_memorial: { memorial_id: string; total: number | null; count: number; last_at: string }[]
  active_sessions: { memorial_id: string; rep_name: string; started_at: string; last_seen_at: string; device_label: string | null; deceased_name: string }[]
  signups_30d: number
}

export async function loadAdminMemorials() {
  const { data, error } = await supabase
    .from('memorials')
    .select('*, owner:profiles!memorials_owner_id_fkey(username, display_name, phone)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data as AdminMemorial[]
}

export async function loadStats() {
  const { data, error } = await supabase.rpc('admin_platform_stats')
  if (error) throw error
  return data as PlatformStats
}
