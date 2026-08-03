import { createContext, type Dispatch, type ReactNode, type SetStateAction, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createDemoState } from '../domain/seed'
import { loadState, saveState } from '../domain/persistence'
import { isDailySyncDue, measurementFromPostSnapshot, nextDailySync, postsDueForAnalytics, syncLinkedInPost, syncLinkedInProfile, upsertPostMeasurement, upsertProfileSnapshot } from '../domain/linkedinTracking'
import type { AppState } from '../domain/types'
import { assertEnvironmentReferences, assertImmutableEnvironment, mergeEnvironmentProjection, normalizeEnvironmentState, projectEnvironment, replaceDemoPartition } from '../domain/environment'

interface AppStateContextValue {
  state: AppState
  setState: Dispatch<SetStateAction<AppState>>
  resetDemo: () => void
}

const AppStateContext = createContext<AppStateContextValue | null>(null)

export function AppStateProvider({ children, initialState }: { children: ReactNode; initialState?: AppState }) {
  const [state, setStoredState] = useState<AppState>(() => normalizeEnvironmentState(initialState ?? loadState()))
  const syncingLinkedIn = useRef(false)
  const setState = useCallback<Dispatch<SetStateAction<AppState>>>((action) => {
    setStoredState((current) => {
      const currentProjection = projectEnvironment(current)
      const requested = typeof action === 'function' ? action(currentProjection) : action
      const normalized = normalizeEnvironmentState(requested, currentProjection)
      assertImmutableEnvironment(currentProjection, normalized)
      assertEnvironmentReferences(normalized)
      return { ...mergeEnvironmentProjection(current, normalized), workspaceMode: normalized.workspaceMode, updatedAt: new Date().toISOString() }
    })
  }, [])

  useEffect(() => {
    saveState(state)
  }, [state])

  useEffect(() => {
    const activeState = projectEnvironment(state)
    if (syncingLinkedIn.current || !isDailySyncDue(activeState)) return
    syncingLinkedIn.current = true
    const now = new Date()
    const duePosts = postsDueForAnalytics(activeState, now)
    const sync = async () => {
      const profileTask = syncLinkedInProfile(activeState.goal.startDate, activeState.goal.deadline).then((snapshot) => {
        const nextSyncAt = nextDailySync(snapshot.capturedAt)
        setStoredState((current) => ({
          ...current,
          profileAnalytics: upsertProfileSnapshot(current.profileAnalytics, { ...snapshot, environmentClass: activeState.workspaceMode }),
          goal: snapshot.followerCount === null ? current.goal : { ...current.goal, currentFollowerCount: snapshot.followerCount },
          linkedinConnection: { ...current.linkedinConnection, lastSyncedAt: snapshot.capturedAt, nextSyncAt, message: `Date-bound member analytics synced from LinkedIn${snapshot.followerCount === null ? '; follower count remains unavailable.' : ' with the current follower count.'}` },
          updatedAt: new Date().toISOString(),
        }))
      }).catch((error) => {
        setStoredState((current) => ({ ...current, linkedinConnection: { ...current.linkedinConnection, nextSyncAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), message: error instanceof Error ? error.message : 'LinkedIn profile sync failed and will retry.' }, updatedAt: new Date().toISOString() }))
      })

      const postTasks = duePosts.map((duePiece) => syncLinkedInPost(duePiece.linkedinPostUrn!, duePiece.publishedAt!.slice(0, 10), now.toISOString().slice(0, 10)).then((snapshot) => {
        const nextSyncAt = nextDailySync(snapshot.capturedAt)
        setStoredState((current) => {
          const currentPiece = current.contentPieces.find((piece) => piece.id === duePiece.id)
          if (!currentPiece) return current
          const measurement = measurementFromPostSnapshot(projectEnvironment(current, activeState.workspaceMode), currentPiece, snapshot)
          return {
            ...current,
            measurements: upsertPostMeasurement(current.measurements, measurement),
            contentPieces: current.contentPieces.map((piece) => piece.id === currentPiece.id ? { ...piece, lastTrackedAt: snapshot.capturedAt, nextTrackingAt: nextSyncAt, trackingMessage: `Exact per-post analytics synced at ${measurement.checkpoint}.` } : piece),
            updatedAt: new Date().toISOString(),
          }
        })
      }).catch((error) => {
        setStoredState((current) => ({
          ...current,
          contentPieces: current.contentPieces.map((piece) => piece.id === duePiece.id ? { ...piece, nextTrackingAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), trackingMessage: error instanceof Error ? error.message : 'Per-post analytics sync failed and will retry.' } : piece),
          updatedAt: new Date().toISOString(),
        }))
      }))

      await Promise.all([profileTask, ...postTasks])
    }
    sync().finally(() => { syncingLinkedIn.current = false })
  }, [state])

  return (
    <AppStateContext.Provider value={{ state: projectEnvironment(state), setState, resetDemo: () => setStoredState((current) => replaceDemoPartition(current, createDemoState())) }}>
      {children}
    </AppStateContext.Provider>
  )
}

export const useAppState = () => {
  const context = useContext(AppStateContext)
  if (!context) throw new Error('useAppState must be used inside AppStateProvider')
  return context
}

export const createId = (prefix: string) => {
  const randomPart = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  return `${prefix}-${randomPart}`
}
