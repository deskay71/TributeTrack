import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const memorialData = {
  memorial: {
    id: 'm1', title_line: 'In Loving Memory', deceased_name: 'Test Person',
    age: 45, location: 'Accra', currency: 'GHS', status: 'approved',
    photo_path: null, burial_start: '2026-12-01', burial_end: '2026-12-03',
    receipt_message: '', review_note: null,
  },
  donations: [
    { id: 'd1', memorial_id: 'm1', donor_name: 'John', amount: 100, method: 'cash', status: 'valid',
      recipient_type: 'family', recipient_name: null, receipt_no: 1, created_at: `${new Date().toISOString().slice(0, 10)}T10:00:00Z`,
      rep_name: 'Recorder A', print_count: 1, void_reason: null, session_id: 's1' },
    { id: 'd2', memorial_id: 'm1', donor_name: 'Jane', amount: 50, method: 'momo', status: 'void',
      recipient_type: 'family', recipient_name: null, receipt_no: 2, created_at: `${new Date().toISOString().slice(0, 10)}T11:00:00Z`,
      rep_name: 'Recorder B', print_count: 0, void_reason: 'Wrong amount', session_id: 's2' },
  ],
  disbursements: [], beneficiaries: [], representatives: [],
  sessions: [{ id: 's1', memorial_id: 'm1', rep_name: 'Recorder A', rep_role: 'recorder',
    device_label: 'device', started_at: `${new Date().toISOString().slice(0, 10)}T09:00:00Z`, last_seen_at: new Date().toISOString(), ended_at: null }],
  activeSession: null, loading: false, error: null, live: true, freshIds: new Set(),
  reload: async () => {}, setMemorial: () => {},
}

vi.mock('./src/pages/family/MemorialLayout', () => ({
  useMemorialCtx: () => memorialData,
}))

import BoothBoard from './src/pages/family/BoothBoard'

describe('BoothBoard', () => {
  it('renders the loaded board without crashing', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/app/m/m1/boothboard']}>
        <Routes>
          <Route path="/app/m/:id/boothboard" element={<BoothBoard />} />
        </Routes>
      </MemoryRouter>
    )
    expect(html.length).toBeGreaterThan(500)
    expect(html).toContain('BOOTH BOARD')
    expect(html).toContain('Test Person')
    expect(html).toContain('John')
  })
})
