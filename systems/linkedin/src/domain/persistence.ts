import { createDemoState } from './seed'
import { APP_STATE_VERSION, type AppState } from './types'

export const APP_STORAGE_KEY = 'linkedin-1m-sprint-state'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const normalizeAgentThreads = (value: unknown) => Array.isArray(value) ? value.map((thread) => {
  if (!isRecord(thread)) return thread
  const messages = Array.isArray(thread.messages) ? thread.messages.map((message) => isRecord(message) && message.provider === 'hermes-codex' ? { ...message, provider: 'codex-chatgpt' } : message) : []
  return { ...thread, provider: thread.provider === 'hermes-codex' ? 'codex-chatgpt' : thread.provider, messages }
}) : []

const normalizeAgentSettings = (value: unknown) => {
  const defaults = createDemoState().agentSettings
  if (!isRecord(value)) return defaults
  return {
    defaultModel: value.defaultModel === 'gpt-5.6-terra' ? 'gpt-5.6-terra' as const : defaults.defaultModel,
    showThinking: typeof value.showThinking === 'boolean' ? value.showThinking : defaults.showThinking,
    enterToSend: typeof value.enterToSend === 'boolean' ? value.enterToSend : defaults.enterToSend,
    autoScroll: typeof value.autoScroll === 'boolean' ? value.autoScroll : defaults.autoScroll,
    messageDensity: value.messageDensity === 'compact' ? 'compact' as const : defaults.messageDensity,
    responseWidth: value.responseWidth === 'wide' ? 'wide' as const : defaults.responseWidth,
    reduceMotion: typeof value.reduceMotion === 'boolean' ? value.reduceMotion : defaults.reduceMotion,
  }
}

export const validateAppState = (value: unknown): value is AppState => {
  if (!isRecord(value)) return false
  return value.version === APP_STATE_VERSION
    && (value.workspaceMode === 'demo' || value.workspaceMode === 'real')
    && isRecord(value.goal)
    && typeof value.goal.sprintName === 'string'
    && typeof value.goal.impressionTarget === 'number'
    && Array.isArray(value.experiments)
    && Array.isArray(value.contentPieces)
    && Array.isArray(value.measurements)
    && Array.isArray(value.icps)
    && Array.isArray(value.workingContent)
    && Array.isArray(value.mediaAssets)
    && Array.isArray(value.contentPatterns)
    && isRecord(value.vaultSync)
    && isRecord(value.linkedinConnection)
    && Array.isArray(value.profileAnalytics)
    && isRecord(value.profileAccount)
    && isRecord(value.profileAudit)
    && Array.isArray(value.brandPillars)
    && isRecord(value.funnelTargets)
    && Array.isArray(value.interviewQuestions)
    && Array.isArray(value.ownerDecisions)
    && Array.isArray(value.candidateBatches)
    && Array.isArray(value.analyticsImportReceipts)
    && Array.isArray(value.radarImportReceipts)
    && Array.isArray(value.agentThreads)
    && (value.activeAgentThreadId === null || typeof value.activeAgentThreadId === 'string')
    && isRecord(value.agentSettings)
    && Array.isArray(value.schedule)
}

const migrate = (value: unknown): unknown => {
  if (!isRecord(value)) return value
  if (value.version === APP_STATE_VERSION) {
    const defaults = createDemoState()
    return {
      ...value,
      profileAccount: { ...defaults.profileAccount, ...(isRecord(value.profileAccount) ? value.profileAccount : {}) },
      profileAudit: { ...defaults.profileAudit, ...(isRecord(value.profileAudit) ? value.profileAudit : {}) },
      brandPillars: Array.isArray(value.brandPillars) ? value.brandPillars : defaults.brandPillars,
      funnelTargets: isRecord(value.funnelTargets) ? value.funnelTargets : defaults.funnelTargets,
      interviewQuestions: (() => {
        const existing = Array.isArray(value.interviewQuestions) ? value.interviewQuestions.filter(isRecord) : []
        const merged = defaults.interviewQuestions.map((question) => ({ ...question, ...(existing.find((item) => item.id === question.id) ?? {}) }))
        const custom = existing.filter((item) => typeof item.id === 'string' && !defaults.interviewQuestions.some((question) => question.id === item.id))
        return [...merged, ...custom]
      })(),
      ownerDecisions: Array.isArray(value.ownerDecisions) ? value.ownerDecisions : [],
      candidateBatches: Array.isArray(value.candidateBatches) ? value.candidateBatches : [],
      analyticsImportReceipts: Array.isArray(value.analyticsImportReceipts) ? value.analyticsImportReceipts : [],
      radarImportReceipts: Array.isArray(value.radarImportReceipts) ? value.radarImportReceipts : [],
      agentThreads: normalizeAgentThreads(value.agentThreads),
      activeAgentThreadId: typeof value.activeAgentThreadId === 'string' ? value.activeAgentThreadId : null,
      agentSettings: normalizeAgentSettings(value.agentSettings),
    }
  }
  if (value.version === 10) {
    return {
      ...value,
      version: APP_STATE_VERSION,
      ownerDecisions: Array.isArray(value.ownerDecisions) ? value.ownerDecisions : [],
      agentThreads: normalizeAgentThreads(value.agentThreads),
      activeAgentThreadId: typeof value.activeAgentThreadId === 'string' ? value.activeAgentThreadId : null,
      agentSettings: normalizeAgentSettings(value.agentSettings),
    }
  }
  if (value.version === 9) {
    return {
      ...value,
      version: APP_STATE_VERSION,
      ownerDecisions: [],
      agentThreads: normalizeAgentThreads(value.agentThreads),
      activeAgentThreadId: typeof value.activeAgentThreadId === 'string' ? value.activeAgentThreadId : null,
      agentSettings: normalizeAgentSettings(value.agentSettings),
    }
  }
  if (value.version === 8) {
    return {
      ...value,
      version: APP_STATE_VERSION,
      ownerDecisions: [],
      agentThreads: normalizeAgentThreads(value.agentThreads),
      activeAgentThreadId: typeof value.activeAgentThreadId === 'string' ? value.activeAgentThreadId : null,
      agentSettings: normalizeAgentSettings(value.agentSettings),
    }
  }
  if (value.version === 7) {
    return {
      ...value,
      version: APP_STATE_VERSION,
      ownerDecisions: [],
      agentThreads: normalizeAgentThreads(value.agentThreads),
      activeAgentThreadId: typeof value.activeAgentThreadId === 'string' ? value.activeAgentThreadId : null,
      agentSettings: normalizeAgentSettings(value.agentSettings),
    }
  }
  if (value.version === 6) {
    return {
      ...value,
      version: APP_STATE_VERSION,
      ownerDecisions: [],
      radarImportReceipts: Array.isArray(value.radarImportReceipts) ? value.radarImportReceipts : [],
      agentThreads: [],
      activeAgentThreadId: null,
      agentSettings: normalizeAgentSettings(value.agentSettings),
    }
  }
  if (value.version === 5) {
    const defaults = createDemoState()
    return {
      ...value, version: APP_STATE_VERSION,
      ownerDecisions: [],
      profileAccount: isRecord(value.profileAccount) ? value.profileAccount : defaults.profileAccount,
      profileAudit: isRecord(value.profileAudit) ? value.profileAudit : defaults.profileAudit,
      brandPillars: Array.isArray(value.brandPillars) ? value.brandPillars : defaults.brandPillars,
      funnelTargets: isRecord(value.funnelTargets) ? value.funnelTargets : defaults.funnelTargets,
      interviewQuestions: Array.isArray(value.interviewQuestions) ? value.interviewQuestions : defaults.interviewQuestions,
      candidateBatches: Array.isArray(value.candidateBatches) ? value.candidateBatches : [],
      analyticsImportReceipts: Array.isArray(value.analyticsImportReceipts) ? value.analyticsImportReceipts : [],
      radarImportReceipts: [],
      agentThreads: [],
      activeAgentThreadId: null,
      agentSettings: normalizeAgentSettings(value.agentSettings),
      contentPieces: Array.isArray(value.contentPieces) ? value.contentPieces.map((piece) => isRecord(piece) ? ({ ...piece, funnelStage: piece.funnelStage ?? 'mofu', brandPillarId: piece.brandPillarId ?? defaults.brandPillars[0].id, distributionGoal: piece.distributionGoal ?? '', candidateBatchId: piece.candidateBatchId ?? null, archetype: piece.archetype ?? null, candidateStatus: piece.candidateStatus ?? 'standalone', championScore: piece.championScore ?? null, formatRationale: piece.formatRationale ?? '' }) : piece) : value.contentPieces,
    }
  }
  if (value.version === 0 || value.version === 1 || value.version === 2 || value.version === 3 || value.version === 4) {
    const freshDemo = createDemoState()
    const base = {
      ...value,
      version: APP_STATE_VERSION,
      notices: Array.isArray(value.notices) ? value.notices : [],
      mediaAssets: Array.isArray(value.mediaAssets) ? value.mediaAssets : [],
    contentPatterns: Array.isArray(value.contentPatterns) ? value.contentPatterns : [],
    vaultSync: isRecord(value.vaultSync) ? value.vaultSync : { folderName: '', connectedAt: null, lastSyncedAt: null },
    linkedinConnection: isRecord(value.linkedinConnection) ? value.linkedinConnection : { status: 'not_configured', profileName: '', connectedAt: null, lastSyncedAt: null, nextSyncAt: null, scopes: [], message: 'Connect LinkedIn to start automatic tracking.' },
      profileAnalytics: Array.isArray(value.profileAnalytics) ? value.profileAnalytics : [],
      profileAccount: isRecord(value.profileAccount) ? value.profileAccount : freshDemo.profileAccount,
      profileAudit: isRecord(value.profileAudit) ? value.profileAudit : freshDemo.profileAudit,
      brandPillars: Array.isArray(value.brandPillars) ? value.brandPillars : freshDemo.brandPillars,
      funnelTargets: isRecord(value.funnelTargets) ? value.funnelTargets : freshDemo.funnelTargets,
      interviewQuestions: Array.isArray(value.interviewQuestions) ? value.interviewQuestions : freshDemo.interviewQuestions,
      ownerDecisions: [],
      candidateBatches: Array.isArray(value.candidateBatches) ? value.candidateBatches : [],
      analyticsImportReceipts: Array.isArray(value.analyticsImportReceipts) ? value.analyticsImportReceipts : [],
      radarImportReceipts: [],
      agentThreads: [],
      activeAgentThreadId: null,
      agentSettings: normalizeAgentSettings(value.agentSettings),
    }

    if (value.workspaceMode !== 'demo' || value.version !== 4) return base

    const extras = <T extends { id: string }>(items: unknown, isPreviewId: (id: string) => boolean): T[] =>
      Array.isArray(items) ? items.filter((item): item is T => isRecord(item) && typeof item.id === 'string' && !isPreviewId(item.id)) : []

    return {
      ...base,
      workingContent: [...freshDemo.workingContent, ...extras(value.workingContent, (id) => id.startsWith('example-'))],
      contentPatterns: [...freshDemo.contentPatterns, ...extras(value.contentPatterns, (id) => id.startsWith('pattern-') || id.startsWith('derived-'))],
      experiments: [...freshDemo.experiments, ...extras(value.experiments, (id) => /^experiment-\d+$/.test(id))],
      contentPieces: [...freshDemo.contentPieces, ...extras(value.contentPieces, (id) => /^content-\d+$/.test(id))],
      measurements: [...freshDemo.measurements, ...extras(value.measurements, (id) => id.startsWith('m-'))],
      audienceReactions: [...freshDemo.audienceReactions, ...extras(value.audienceReactions, (id) => /^reaction-\d+$/.test(id))],
      schedule: freshDemo.schedule,
    }
  }
  return value
}

export const saveState = (state: AppState) => {
  localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state))
}

export const loadState = (): AppState => {
  const raw = localStorage.getItem(APP_STORAGE_KEY)
  if (!raw) return createDemoState()
  try {
    const migrated = migrate(JSON.parse(raw))
    if (validateAppState(migrated)) return migrated
  } catch {
    // Fall through to a safe deterministic workspace.
  }
  const fallback = createDemoState()
  fallback.notices.push('Local data was corrupted or incompatible; recovered with a fresh DEMO workspace.')
  return fallback
}

export const exportStateJson = (state: AppState) => JSON.stringify(state, null, 2)

export const exportAnalyticsRedactedStateJson = (state: AppState) => JSON.stringify({
  ...state,
  goal: { ...state.goal, startingFollowerCount: null, startingFollowerStatus: 'needs_input', currentFollowerCount: null, currentFollowerStatus: 'needs_input' },
  profileAccount: { ...state.profileAccount, observedFollowerCount: null, observedPostCount: null, observedAt: null, observationSource: 'unknown', verificationStatus: 'unverified' },
  profileAnalytics: [],
  measurements: [],
  audienceReactions: [],
  analyticsImportReceipts: state.analyticsImportReceipts.map((receipt) => ({ ...receipt, fileName: '[redacted]', errors: [] })),
  notices: [...state.notices, 'Owner analytics, follower counts, third-party comment text and analytics filenames were intentionally removed from this export.'],
}, null, 2)

export const restoreStateJson = (raw: string): { ok: true; state: AppState } | { ok: false; error: string } => {
  try {
    const migrated = migrate(JSON.parse(raw))
    if (!validateAppState(migrated)) return { ok: false, error: 'The file is not a valid LinkedIn 1M Sprint workspace.' }
    return { ok: true, state: migrated }
  } catch {
    return { ok: false, error: 'The file does not contain valid JSON.' }
  }
}
