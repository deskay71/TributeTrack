import { useEffect } from 'react'

/**
 * On phones, `.tt-table` rows are restyled as stacked cards (see index.css).
 * This copies each column heading onto its cells as `data-label` so the
 * card can show "Label  value" pairs. Runs once per frame at most, and only
 * reacts to DOM insertions, so it stays cheap on low-power devices.
 */
export function useTableLabels() {
  useEffect(() => {
    let raf = 0
    const run = () => {
      raf = 0
      document.querySelectorAll<HTMLTableElement>('table.tt-table').forEach((table) => {
        const heads = Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent?.trim() || '')
        table.querySelectorAll('tbody tr').forEach((tr) => {
          Array.from(tr.children).forEach((cell, i) => {
            const label = heads[i] ?? ''
            if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label)
          })
        })
      })
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(run)
    }
    const mo = new MutationObserver(schedule)
    mo.observe(document.body, { childList: true, subtree: true })
    schedule()
    return () => {
      mo.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [])
}
