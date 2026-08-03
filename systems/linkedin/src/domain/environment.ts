import type { AppState, EnvironmentClass } from './types'

type LineageRecord = Record<string, unknown> & { id?: string; environmentClass?: EnvironmentClass; label?: EnvironmentClass }

export const LINEAGE_COLLECTIONS = [
  'personas', 'icps', 'touchpoints', 'valuePropositions', 'knowledge', 'workingContent', 'mediaAssets',
  'contentPatterns', 'profileAnalytics', 'brandPillars', 'interviewQuestions', 'ownerDecisions',
  'candidateBatches', 'analyticsImportReceipts', 'radarImportReceipts', 'agentThreads', 'researchPackets',
  'experiments', 'contentPieces', 'publications', 'measurements', 'audienceReactions', 'schedule',
] as const satisfies ReadonlyArray<keyof AppState>

const identity = (record: LineageRecord, index: number) => String(record.id ?? record.capturedAt ?? record.questionId ?? record.legacyId ?? index)
const scopedIdentity = (record: LineageRecord, index: number) => `${record.environmentClass ?? 'unclassified'}:${identity(record, index)}`

const historicalClassification = (record: LineageRecord): EnvironmentClass => {
  if (record.environmentClass === 'demo' || record.environmentClass === 'real') return record.environmentClass
  if (record.label === 'demo' || record.provenance === 'demo' || String(record.id ?? '').startsWith('example-')) return 'demo'
  // Provenance and a legacy REAL display label are not proof of lineage.
  // Ambiguous history always fails closed to DEMO.
  return 'demo'
}

const records = (state: AppState, key: keyof AppState) => Array.isArray(state[key]) ? state[key] as unknown as LineageRecord[] : []
const workspaceSettings = (state: AppState) => ({ goal: state.goal, profileAccount: state.profileAccount, profileAudit: state.profileAudit, funnelTargets: state.funnelTargets })

export const normalizeEnvironmentState = (state: AppState, previous?: AppState): AppState => {
  const normalized = { ...state } as AppState
  for (const key of LINEAGE_COLLECTIONS) {
    const prior = new Map(records(previous ?? state, key).map((record, index) => [identity(record, index), record.environmentClass]))
    const next = records(state, key).map((record, index) => {
      const priorClass = previous ? prior.get(identity(record, index)) : undefined
      const environmentClass = record.environmentClass ?? priorClass ?? (previous ? state.workspaceMode : historicalClassification(record))
      return { ...record, environmentClass, ...(record.label ? { label: environmentClass } : {}) }
    })
    ;(normalized as unknown as Record<string, unknown>)[key] = next
  }
  return normalized
}

export const assertImmutableEnvironment = (previous: AppState, next: AppState) => {
  for (const key of LINEAGE_COLLECTIONS) {
    const prior = new Map<string, Set<EnvironmentClass | undefined>>()
    records(previous, key).forEach((record, index) => {
      const keyId = identity(record, index)
      prior.set(keyId, new Set([...(prior.get(keyId) ?? []), record.environmentClass]))
    })
    for (const [index, record] of records(next, key).entries()) {
      const before = prior.get(identity(record, index))
      if (before && !before.has(record.environmentClass)) throw new Error(`environment_class is immutable for ${String(key)}:${identity(record, index)}.`)
    }
  }
}

export const projectEnvironment = (state: AppState, environmentClass = state.workspaceMode): AppState => {
  const selectedSettings = environmentClass === state.workspaceMode ? workspaceSettings(state) : state.environmentSettings?.[environmentClass] ?? workspaceSettings(state)
  const projected = { ...state, ...selectedSettings, workspaceMode: environmentClass } as AppState
  for (const key of LINEAGE_COLLECTIONS) {
    ;(projected as unknown as Record<string, unknown>)[key] = records(state, key).filter((record) => record.environmentClass === environmentClass)
  }
  return projected
}

export const mergeEnvironmentProjection = (full: AppState, projection: AppState): AppState => {
  const environmentSettings = { ...(full.environmentSettings ?? { demo: workspaceSettings(full), real: workspaceSettings(full) }), [full.workspaceMode]: workspaceSettings(projection) }
  const selectedSettings = environmentSettings[projection.workspaceMode]
  const merged = { ...full, ...projection, ...selectedSettings, environmentSettings } as AppState
  for (const key of LINEAGE_COLLECTIONS) {
    const editedEnvironment = full.workspaceMode
    const untouched = records(full, key).filter((record) => record.environmentClass !== editedEnvironment)
    const requested = records(projection, key)
    const byIdentity = new Map(untouched.map((record, index) => [scopedIdentity(record, index), record]))
    requested.forEach((record, index) => {
      const keyId = scopedIdentity(record, index)
      if (record.environmentClass !== editedEnvironment && byIdentity.has(keyId)) throw new Error(`Projection cannot replace an existing ${record.environmentClass?.toUpperCase()} record outside the active partition.`)
      byIdentity.set(keyId, record)
    })
    ;(merged as unknown as Record<string, unknown>)[key] = [...byIdentity.values()]
  }
  return merged
}

export const assertEnvironmentReferences = (state: AppState) => {
  const byId = new Map<string, Set<EnvironmentClass>>()
  for (const key of LINEAGE_COLLECTIONS) for (const record of records(state, key)) if (record.id && record.environmentClass) byId.set(record.id, new Set([...(byId.get(record.id) ?? []), record.environmentClass]))
  const check = (owner: LineageRecord, ids: unknown, field: string) => {
    if (!Array.isArray(ids)) return
    for (const rawId of ids) {
      const referenced = byId.get(String(rawId))
      if (!referenced?.has(owner.environmentClass!)) throw new Error(`Missing or cross-environment reference rejected at ${field}: ${String(rawId)}.`)
    }
  }
  for (const piece of records(state, 'contentPieces')) check(piece, piece.sourceMaterialIds, `contentPieces.${piece.id}.sourceMaterialIds`)
  for (const experiment of records(state, 'experiments')) {
    check(experiment, experiment.sourceReferenceIds, `experiments.${experiment.id}.sourceReferenceIds`)
    check(experiment, experiment.researchPacketIds, `experiments.${experiment.id}.researchPacketIds`)
  }
}

export const replaceDemoPartition = (full: AppState, freshDemo: AppState): AppState => {
  const next = { ...full, environmentSettings: { ...(full.environmentSettings ?? freshDemo.environmentSettings!), demo: freshDemo.environmentSettings?.demo ?? workspaceSettings(freshDemo) } } as AppState
  for (const key of LINEAGE_COLLECTIONS) {
    ;(next as unknown as Record<string, unknown>)[key] = [
      ...records(full, key).filter((record) => record.environmentClass !== 'demo'),
      ...records(normalizeEnvironmentState(freshDemo), key).filter((record) => record.environmentClass === 'demo'),
    ]
  }
  return full.workspaceMode === 'demo' ? { ...next, ...workspaceSettings(freshDemo), workspaceMode: 'demo' } : next
}
