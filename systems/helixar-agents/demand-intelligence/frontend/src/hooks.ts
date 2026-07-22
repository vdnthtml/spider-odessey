import { useCallback, useEffect, useState } from 'react'
import { ApiError } from './api'

export function useResource<T>(load: () => Promise<T>, enabled = true, dependencies: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState<ApiError | null>(null)
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(v => v + 1), [])

  useEffect(() => {
    if (!enabled) { setLoading(false); return }
    let active = true
    setLoading(true)
    setError(null)
    load().then(value => { if (active) setData(value) }).catch(value => { if (active) setError(value as ApiError) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
    // load functions are deliberately supplied inline; listed dependencies define reload behavior.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, attempt, ...dependencies])

  // When a parent bootstrap flips `enabled`, keep the loading state visible
  // through the effect boundary instead of briefly flashing an empty state.
  return { data, loading: loading || (enabled && data === null && error === null), error, retry }
}
