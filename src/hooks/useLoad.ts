import { useCallback, useEffect, useState } from 'react'

/** Runs an async loader on mount and exposes { data, loading, error, reload }.
 *  `fn` must be a stable reference (define it at module level, not inside the component). */
export function useLoad<T>(fn: () => Promise<T>, initial: T) {
  const [state, setState] = useState({ data: initial, loading: true, error: '' })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true // ignore the answer if the page changed or a newer load started
    fn()
      .then(data => alive && setState({ data, loading: false, error: '' }))
      .catch(() => alive && setState(s => ({ ...s, loading: false, error: 'Could not load the data. Refresh the page and try again.' })))
    return () => {
      alive = false
    }
  }, [fn, tick])

  const reload = useCallback(() => {
    setState(s => ({ ...s, loading: true, error: '' }))
    setTick(t => t + 1)
  }, [])

  return { data: state.data, loading: state.loading, error: state.error, reload }
}