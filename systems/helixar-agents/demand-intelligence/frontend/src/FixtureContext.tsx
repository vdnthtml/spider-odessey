import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError } from './api'
import type { RunRecord } from './types'

type FixtureContextValue = {
  run: RunRecord | null
  loading: boolean
  error: ApiError | null
  replaying: boolean
  replayUnchanged: boolean | null
  retry: () => void
  replay: () => Promise<void>
}

const FixtureContext = createContext<FixtureContextValue | null>(null)
const BOOTSTRAP_KEY = 'operator-ui-fx-all-v1'

export function FixtureProvider({ children }: { children: ReactNode }) {
  const [run, setRun] = useState<RunRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<ApiError | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [replaying, setReplaying] = useState(false)
  const [replayUnchanged, setReplayUnchanged] = useState<boolean | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    api.startRun(BOOTSTRAP_KEY).then(value => { if (active) setRun(value) }).catch(value => { if (active) setError(value as ApiError) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [attempt])

  const replay = useCallback(async () => {
    if (!run) return
    setReplaying(true)
    setReplayUnchanged(null)
    try {
      const result = await api.startRun(BOOTSTRAP_KEY)
      setReplayUnchanged(result.input_hash === run.input_hash && result.output_hash === run.output_hash && result.run_id === run.run_id)
      setRun(result)
    } finally { setReplaying(false) }
  }, [run])

  const value = useMemo(() => ({ run, loading, error, replaying, replayUnchanged, retry: () => setAttempt(v => v + 1), replay }), [run, loading, error, replaying, replayUnchanged, replay])
  return <FixtureContext.Provider value={value}>{children}</FixtureContext.Provider>
}

export function useFixture() {
  const value = useContext(FixtureContext)
  if (!value) throw new Error('useFixture must be inside FixtureProvider')
  return value
}
