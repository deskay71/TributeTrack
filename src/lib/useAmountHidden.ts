import { useCallback, useState } from 'react'

const KEY = 'tt-amount-hidden'

/** Shared reveal/hide state for money amounts. Persisted in localStorage so
 * a single toggle covers every amount on the booth board and the user's
 * booth page — handy when bystanders should not see the figures. */
export function useAmountHidden() {
  const [hidden, setHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem(KEY) === '1'
    } catch {
      return false
    }
  })
  const toggle = useCallback(() => {
    setHidden((prev) => {
      const next = !prev
      try {
        if (next) localStorage.setItem(KEY, '1')
        else localStorage.removeItem(KEY)
      } catch {
        /* storage unavailable — keep in-memory state only */
      }
      return next
    })
  }, [])
  return { hidden, toggle }
}
