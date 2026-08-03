import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import {
  APP_STORAGE_KEY,
  exportAnalyticsRedactedStateJson,
  exportStateJson,
  loadState,
  restoreStateJson,
  saveState,
} from '../src/domain/persistence'

describe('versioned persistence', () => {
  beforeEach(() => localStorage.clear())

  it('round trips the complete state', () => {
    const state = createDemoState()
    state.goal.impressionTarget = 2_000_000
    saveState(state)
    expect(loadState().goal.impressionTarget).toBe(2_000_000)
  })

  it('preserves a stored funnel mix even when it matches legacy planning numbers', () => {
    const state = createDemoState()
    state.funnelTargets = { tofu: 50, mofu: 35, bofu: 15 }
    saveState(state)
    expect(loadState().funnelTargets).toEqual({ tofu: 50, mofu: 35, bofu: 15 })
  })

  it('preserves a custom funnel mix during adaptive-policy migration', () => {
    const state = createDemoState()
    state.funnelTargets = { tofu: 45, mofu: 35, bofu: 20 }
    saveState(state)
    expect(loadState().funnelTargets).toEqual({ tofu: 45, mofu: 35, bofu: 20 })
  })

  it('falls back to DEMO state on corrupted localStorage', () => {
    localStorage.setItem(APP_STORAGE_KEY, '{not-json')
    const state = loadState()
    expect(state.workspaceMode).toBe('demo')
    expect(state.notices.some((notice) => notice.includes('recovered'))).toBe(true)
  })

  it('migrates a version 0 state', () => {
    const legacy = createDemoState() as unknown as Record<string, unknown>
    legacy.version = 0
    delete legacy.notices
    delete legacy.mediaAssets
    delete legacy.contentPatterns
    delete legacy.vaultSync
    delete legacy.linkedinConnection
    delete legacy.profileAnalytics
    localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(legacy))
    const migrated = loadState()
    expect(migrated.version).toBe(12)
    expect(migrated.mediaAssets).toEqual([])
    expect(migrated.contentPatterns).toEqual([])
    expect(migrated.profileAnalytics).toEqual([])
    expect(migrated.brandPillars.length).toBeGreaterThan(0)
    expect(migrated.interviewQuestions.length).toBeGreaterThanOrEqual(24)
    expect(migrated.candidateBatches).toEqual([])
    expect(migrated.radarImportReceipts).toEqual([])
    expect(migrated.agentThreads).toEqual([])
    expect(migrated.activeAgentThreadId).toBeNull()
    expect(migrated.agentSettings.defaultModel).toBe('gpt-5.6-sol')
    expect(migrated.notices).toEqual(expect.any(Array))
  })

  it('migrates version 5 without replacing custom records', () => {
    const legacy = createDemoState() as unknown as Record<string, unknown>
    legacy.version = 5
    const pieces = legacy.contentPieces as Array<Record<string, unknown>>
    pieces[0] = { ...pieces[0], title: 'My retained post', customField: 'keep-me' }
    delete legacy.profileAccount
    delete legacy.profileAudit
    delete legacy.brandPillars
    delete legacy.funnelTargets
    delete legacy.interviewQuestions
    delete legacy.candidateBatches
    delete legacy.analyticsImportReceipts

    const result = restoreStateJson(JSON.stringify(legacy))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.version).toBe(12)
    expect(result.state.contentPieces[0].title).toBe('My retained post')
    expect((result.state.contentPieces[0] as unknown as Record<string, unknown>).customField).toBe('keep-me')
    expect(result.state.contentPieces[0].funnelStage).toBe('mofu')
    expect(result.state.contentPieces[0].candidateStatus).toBe('standalone')
    expect(result.state.brandPillars.length).toBeGreaterThan(0)
    expect(result.state.interviewQuestions.length).toBeGreaterThanOrEqual(40)
    expect(result.state.radarImportReceipts).toEqual([])
    expect(result.state.agentThreads).toEqual([])
  })

  it('migrates version 6, preserves legacy funnel targets and custom records, and adds radar receipts', () => {
    const legacy = createDemoState() as unknown as Record<string, unknown>
    legacy.version = 6
    legacy.funnelTargets = { tofu: 50, mofu: 35, bofu: 15 }
    delete legacy.radarImportReceipts
    const packets = legacy.researchPackets as Array<Record<string, unknown>>
    packets.push({ id: 'manual-retained', question: 'Keep this packet' })
    const result = restoreStateJson(JSON.stringify(legacy))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.version).toBe(12)
    expect(result.state.funnelTargets).toEqual({ tofu: 50, mofu: 35, bofu: 15 })
    expect(result.state.researchPackets.some((item) => item.id === 'manual-retained')).toBe(true)
    expect(result.state.radarImportReceipts).toEqual([])
    expect(result.state.agentThreads).toEqual([])
  })

  it('migrates version 7 and keeps dashboard data while adding persistent agent conversations', () => {
    const legacy = createDemoState() as unknown as Record<string, unknown>
    legacy.version = 7
    delete legacy.agentThreads
    delete legacy.activeAgentThreadId
    const result = restoreStateJson(JSON.stringify(legacy))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.version).toBe(12)
    expect(result.state.contentPieces.length).toBeGreaterThan(0)
    expect(result.state.agentThreads).toEqual([])
    expect(result.state.activeAgentThreadId).toBeNull()
  })

  it('validates JSON restore before returning state', () => {
    const state = createDemoState()
    const result = restoreStateJson(exportStateJson(state))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state).toEqual(state)
    expect(restoreStateJson('{"version":1}').ok).toBe(false)
  })

  it('migrates version 8 Hermes conversations to the direct Codex provider', () => {
    const legacy = createDemoState() as unknown as Record<string, unknown>
    legacy.version = 8
    legacy.agentThreads = [{
      id: 'legacy-thread', title: 'Legacy chat', provider: 'hermes-codex', model: 'gpt-5.6-sol', toolIds: [], createdAt: '2026-07-20T00:00:00.000Z', updatedAt: '2026-07-20T00:00:00.000Z',
      messages: [{ id: 'legacy-message', role: 'assistant', text: 'Draft', createdAt: '2026-07-20T00:00:00.000Z', provider: 'hermes-codex', model: 'gpt-5.6-sol' }],
    }]
    const result = restoreStateJson(JSON.stringify(legacy))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.version).toBe(12)
    expect(result.state.agentThreads[0].provider).toBe('codex-chatgpt')
    expect(result.state.agentThreads[0].messages[0].provider).toBe('codex-chatgpt')
  })

  it('migrates version 9 with modern chat preferences', () => {
    const legacy = createDemoState() as unknown as Record<string, unknown>
    legacy.version = 9
    delete legacy.agentSettings
    const result = restoreStateJson(JSON.stringify(legacy))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.version).toBe(12)
    expect(result.state.agentSettings).toMatchObject({ defaultModel: 'gpt-5.6-sol', showThinking: true, enterToSend: true })
  })

  it('makes the default portable export analytics-redacted while retaining a valid workspace shape', () => {
    const state = createDemoState()
    const exported = JSON.parse(exportAnalyticsRedactedStateJson(state)) as typeof state
    expect(exported.measurements).toEqual([])
    expect(exported.profileAnalytics).toEqual([])
    expect(exported.audienceReactions).toEqual([])
    expect(exported.goal.currentFollowerCount).toBeNull()
    expect(exported.profileAccount.observedFollowerCount).toBeNull()
    expect(exported.analyticsImportReceipts.every((receipt) => receipt.fileName === '[redacted]')).toBe(true)
    expect(restoreStateJson(JSON.stringify(exported)).ok).toBe(true)
  })

  it('rejects a backup containing mixed DEMO and REAL lineage', () => {
    const mixed = createDemoState()
    mixed.knowledge.push({ ...mixed.knowledge[0], id: 'real-in-demo-backup', label: 'real', environmentClass: 'real' })
    const result = restoreStateJson(JSON.stringify(mixed))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/mixed|mismatched/i)
  })

  it('does not revive revoked owner positioning from an exact v11 payload', () => {
    const legacy = createDemoState() as unknown as Record<string, unknown>
    legacy.version = 11
    const revokedAudit = { ...(legacy.profileAudit as Record<string, unknown>), proposedHeadline: 'AI-Native Systems Operator', currentExperience: 'Helixar is inactive' }
    legacy.profileAudit = revokedAudit
    const settings = legacy.environmentSettings as Record<string, Record<string, unknown>>
    settings.real = { ...settings.real, profileAudit: revokedAudit }
    const result = restoreStateJson(JSON.stringify(legacy))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(JSON.stringify([result.state.profileAudit, result.state.environmentSettings?.real])).not.toContain('AI-Native Systems Operator')
    expect(JSON.stringify([result.state.profileAudit, result.state.environmentSettings?.real])).not.toContain('Helixar is inactive')
  })
})
