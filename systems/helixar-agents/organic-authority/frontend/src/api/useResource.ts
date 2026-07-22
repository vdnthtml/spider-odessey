import { useCallback, useEffect, useState } from 'react'

export function useResource<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<Error>()
  const [loading, setLoading] = useState(true)
  const load = useCallback(() => {
    setLoading(true); setError(undefined)
    return loader().then(setData).catch((e: Error) => setError(e)).finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => { void load() }, [load])
  return { data, error, loading, reload: load }
}
