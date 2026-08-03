import { describe, expect, it } from 'vitest'
import { claimGroundingBlockers, createClaimCheck, validateClaimCheck } from '../src/domain/claimGrounding'
import { sha256Hex } from '../src/domain/digest'
import { buildDystopiaProjection } from '../src/domain/dystopiaProjection'
import { assertEnvironmentReferences, assertImmutableEnvironment, mergeEnvironmentProjection, normalizeEnvironmentState, projectEnvironment, replaceDemoPartition } from '../src/domain/environment'
import { markContentPosted } from '../src/domain/linkedinTracking'
import { compileOwnerDecisionPolicy } from '../src/domain/ownerDecisionPolicy'
import { approveExactPublication, p02ApprovalBlockers } from '../src/domain/ownerPolicy'
import { assessValue } from '../src/domain/contentJudgment'
import { buildContentRewardMap } from '../src/domain/contentJudgment'
import { scoreChampion } from '../src/domain/personalBrand'
import { createDemoState } from '../src/domain/seed'
import type { ClaimCheck, KnowledgeItem, OwnerDecision } from '../src/domain/types'

describe('P00 DEMO/REAL lineage boundary', () => {
  it('returns no DEMO, official-api, future measurement, or account conclusion in REAL', () => {
    const full = normalizeEnvironmentState(createDemoState())
    expect(full.measurements.some((item) => item.provenance === 'official_api')).toBe(true)
    expect(full.measurements.some((item) => item.capturedAt.startsWith('2026-07-27'))).toBe(true)

    const real = projectEnvironment(full, 'real')
    expect(real.measurements).toEqual([])
    expect(real.measurements.filter((item) => item.provenance === 'official_api')).toEqual([])
    expect(real.measurements.filter((item) => item.capturedAt.startsWith('2026-07-27'))).toEqual([])
    const rewardMap = buildContentRewardMap(real)
    expect(rewardMap.accountSignals).toMatchObject({ snapshotCount: 0, sampleSize: 0, measuredPostCount: 0, status: 'missing' })
    expect(real.profileAccount).toMatchObject({ observedFollowerCount: null, observedPostCount: null, verificationStatus: 'unverified' })
    expect(real.profileAudit.indexedObservation).toBe('No REAL profile evidence has been loaded.')
  })

  it('classifies ambiguous history as DEMO and refuses lineage mutation', () => {
    const state = createDemoState()
    const ambiguous = { ...state, knowledge: [{ ...state.knowledge[0], id: 'ambiguous-history', label: 'real' as const, environmentClass: undefined }] }
    const migrated = normalizeEnvironmentState(ambiguous)
    expect(migrated.knowledge[0].environmentClass).toBe('demo')
    const changed = { ...migrated, knowledge: migrated.knowledge.map((item) => ({ ...item, environmentClass: 'real' as const })) }
    expect(() => assertImmutableEnvironment(migrated, changed)).toThrow(/immutable/i)
  })

  it('fails closed on cross-environment source references', () => {
    const state = createDemoState()
    const source = { ...state.knowledge[0], id: 'real-source', label: 'real' as const, environmentClass: 'real' as const }
    const mixed = {
      ...state,
      knowledge: [...state.knowledge, source],
      contentPieces: state.contentPieces.map((piece) => piece.id === 'content-3' ? { ...piece, sourceMaterialIds: [source.id] } : piece),
    }
    expect(() => assertEnvironmentReferences(mixed)).toThrow(/cross-environment/i)
  })

  it('switches query boundaries without deleting either lineage', () => {
    const demo = createDemoState()
    const realMeasurement = { ...demo.measurements[0], id: 'real-measurement', postId: 'real-post', label: 'real' as const, environmentClass: 'real' as const }
    const full = { ...demo, measurements: [...demo.measurements, realMeasurement] }
    const requested = { ...projectEnvironment(full, 'demo'), workspaceMode: 'real' as const }
    const realActive = mergeEnvironmentProjection(full, requested)
    expect(projectEnvironment(realActive, 'real').measurements.map((item) => item.id)).toEqual(['real-measurement'])
    const backRequested = { ...projectEnvironment(realActive, 'real'), workspaceMode: 'demo' as const }
    const demoActive = mergeEnvironmentProjection(realActive, backRequested)
    expect(projectEnvironment(demoActive, 'demo').measurements).toHaveLength(demo.measurements.length)
    expect(projectEnvironment(demoActive, 'real').measurements.map((item) => item.id)).toEqual(['real-measurement'])
  })

  it('keeps same-ID DEMO and REAL records distinct and resetDemo retains REAL state', () => {
    const demo = normalizeEnvironmentState(createDemoState())
    const demoRow = demo.measurements[0]
    const realRow = { ...demoRow, environmentClass: 'real' as const }
    const full = { ...demo, measurements: [demoRow, realRow] }
    const editedDemo = { ...projectEnvironment(full, 'demo'), measurements: [{ ...demoRow, evidenceNote: 'edited demo' }] }
    const merged = mergeEnvironmentProjection(full, editedDemo)
    expect(merged.measurements.filter((item) => item.id === demoRow.id)).toHaveLength(2)
    expect(projectEnvironment(merged, 'real').measurements[0]).toEqual(realRow)
    expect(projectEnvironment(replaceDemoPartition(merged, createDemoState()), 'real').measurements[0]).toEqual(realRow)
    const attemptedReplacement = { ...projectEnvironment(full, 'demo'), measurements: [{ ...realRow, evidenceNote: 'replace real from demo' }] }
    expect(() => mergeEnvironmentProjection(full, attemptedReplacement)).toThrow(/replace.*outside/i)
  })

  it('does not promote provenance-only legacy records to REAL', () => {
    const state = createDemoState()
    const legacy = { ...state, measurements: [{ ...state.measurements[0], id: 'legacy-owner-export', provenance: 'owner_export' as const, environmentClass: undefined }] }
    expect(normalizeEnvironmentState(legacy).measurements[0].environmentClass).toBe('demo')
  })
})

describe('P00 minimum claim grounding', () => {
  it('blocks the reproduced ten-million-dollar claim despite inherited source IDs', () => {
    const state = createDemoState()
    const piece = { ...state.contentPieces[2], finalCopy: 'I generated ten million dollars in verified revenue in one week.', sourceMaterialIds: [state.knowledge[0].id, state.workingContent[0].id], claimChecks: [] }
    expect(claimGroundingBlockers(state, piece)).toContain('Factual claim requires an exact claim check: “I generated ten million dollars in verified revenue in one week.”')
  })

  it('does not treat source IDs as checks and rejects blank checks', () => {
    const state = createDemoState()
    const piece = { ...state.contentPieces[2], finalCopy: 'We reported 10 million users.', requiresClaimReview: true, sourceMaterialIds: [state.workingContent[0].id], claimChecks: [] }
    expect(claimGroundingBlockers(state, piece).join(' ')).toMatch(/exact claim check|source IDs alone/i)
    expect(() => createClaimCheck({ id: 'blank', claim: '   ', supportingSourceIds: [state.workingContent[0].id], entailmentResult: 'entailed', confidence: 1, checkedAt: '2026-07-23T00:00:00.000Z', environmentClass: 'demo' })).toThrow(/blank/i)
    const blank = { id: 'blank', claim: '   ', evidence: 'source', verified: true, supportingSourceIds: [state.workingContent[0].id], entailmentResult: 'entailed', confidence: 1, checkerVersion: 'test', checkedAt: '2026-07-23T00:00:00.000Z', blockers: [], environmentClass: 'demo' } satisfies ClaimCheck
    expect(validateClaimCheck(blank, 'demo')).toContain('Claim text is blank.')
  })

  it('records exact provenance for a bounded entailed check and rejects DEMO evidence for REAL', () => {
    const state = createDemoState()
    const exact = 'The post reached 208 members.'
    const check = createClaimCheck({ id: 'checked', claim: exact, supportingSourceIds: [state.workingContent[0].id], entailmentResult: 'entailed', confidence: 0.81, checkedAt: '2026-07-23T00:00:00.000Z', environmentClass: 'real' })
    expect(check).toMatchObject({ claim: exact, entailmentResult: 'entailed', confidence: 0.81, checkerVersion: 'p00-minimum-entailment-v1', verified: true, environmentClass: 'real' })
    const realPiece = { ...state.contentPieces[2], label: 'real' as const, environmentClass: 'real' as const, finalCopy: exact, claimChecks: [check] }
    expect(claimGroundingBlockers({ ...state, workspaceMode: 'real' }, realPiece).join(' ')).toMatch(/crosses DEMO\/REAL/i)
  })

  it('fails closed on unsupported plain-language factual assertions', () => {
    const state = createDemoState()
    const piece = { ...state.contentPieces[2], finalCopy: 'Cats run enterprise systems.', claimChecks: [] }
    expect(claimGroundingBlockers(state, piece).join(' ')).toContain('Cats run enterprise systems.')
  })
})

describe('P00 P02 and immutable publication policy', () => {
  it('binds exact text/assets and detects either changing', () => {
    const state = createDemoState()
    const piece = state.contentPieces.find((item) => item.id === 'content-3')!
    const approved = approveExactPublication(state, piece, 'Vedant Swami', '2026-07-23T00:00:00.000Z')
    expect(p02ApprovalBlockers(state, approved)).toEqual([])
    expect(p02ApprovalBlockers(state, { ...approved, finalCopy: `${approved.finalCopy}\nChanged.` })).toContain('Approved final text hash no longer matches.')
    const assetChangedState = { ...state, mediaAssets: [...state.mediaAssets, { id: 'new-asset', resourceId: approved.id, name: 'changed.png', mimeType: 'image/png', kind: 'image' as const, size: 100, createdAt: '2026-07-23T00:00:00.000Z', environmentClass: 'demo' as const }] }
    expect(p02ApprovalBlockers(assetChangedState, approved)).toContain('Approved asset manifest hash no longer matches.')
  })

  it('binds P02 to asset content digests even when metadata is unchanged', () => {
    const state = createDemoState()
    const piece = { ...state.contentPieces[2], imageReferences: ['local-media:asset-bytes'] }
    const withAsset = { ...state, mediaAssets: [{ id: 'asset-bytes', resourceId: piece.id, name: 'same.png', mimeType: 'image/png', kind: 'image' as const, size: 100, contentSha256: 'a'.repeat(64), createdAt: '2026-07-23T00:00:00.000Z', environmentClass: 'demo' as const }] }
    const approved = approveExactPublication(withAsset, piece, 'Vedant Swami', '2026-07-23T00:00:00.000Z')
    const changedBytes = { ...withAsset, mediaAssets: withAsset.mediaAssets.map((asset) => ({ ...asset, contentSha256: 'b'.repeat(64) })) }
    expect(p02ApprovalBlockers(changedBytes, approved)).toContain('Approved asset manifest hash no longer matches.')
  })

  it('blocks publication without the exact matching P02 binding', () => {
    const state = createDemoState()
    const unapproved = { ...state, contentPieces: state.contentPieces.map((piece) => piece.id === 'content-3' ? { ...piece, publicationApproval: null } : piece) }
    expect(() => markContentPosted(unapproved, 'content-3', { publicPostUrl: 'https://www.linkedin.com/posts/vedantswami_first-activity-111', linkedinPostUrn: 'urn:li:share:111' })).toThrow(/P02 exact publication approval/i)
  })

  it('compiles 24 YES and 3 NO deterministically while only P02 becomes executable', () => {
    const ids = [...Array.from({ length: 13 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`), ...Array.from({ length: 14 }, (_, index) => `C${String(index + 1).padStart(2, '0')}`)]
    const decisions: OwnerDecision[] = ids.map((questionId, index) => ({ id: `decision-${questionId}`, questionId, category: 'test', question: questionId, whyNeeded: 'P00 fixture', answer: index >= 24 ? 'NO' : 'YES', answeredAt: '2026-07-23T00:00:00.000Z', consequence: 'Explicit owner answer.', ifYes: 'yes', ifNo: 'no', sourceBasis: 'fixture', packetId: 'owner-ledger', importedAt: '2026-07-23T00:00:00.000Z', environmentClass: 'real' }))
    const compiled = compileOwnerDecisionPolicy(decisions)
    expect(compiled.filter((item) => item.answer === 'YES')).toHaveLength(24)
    expect(compiled.filter((item) => item.answer === 'NO')).toHaveLength(3)
    expect(compiled.filter((item) => item.enforcement === 'executable')).toEqual([expect.objectContaining({ questionId: 'P02', policyKey: 'exact-publication-approval' })])
    expect(compileOwnerDecisionPolicy(decisions)).toEqual(compiled)
  })
})

describe('P00 privacy projection, truthful scoring, and authority lineage', () => {
  it('never projects private knowledge bodies and is deterministic for identical input', () => {
    const state = createDemoState()
    const secret = 'PRIVATE-SECRET-MUST-NEVER-LEAVE'
    const privateKnowledge: KnowledgeItem = { ...state.knowledge[0], id: 'private-record', title: 'Internal strategy', body: secret, privacyClass: 'private_boundary', contentApproved: true, environmentClass: 'demo' }
    const publicKnowledge: KnowledgeItem = { ...state.knowledge[0], id: 'public-record', title: 'Public title', body: 'Public body is still not whitelisted.', privacyClass: 'public_safe_source', contentApproved: true, environmentClass: 'demo' }
    const withPrivate = { ...state, knowledge: [...state.knowledge, privateKnowledge, publicKnowledge] }
    const input = { generatedAt: '2026-07-23T00:00:00.000Z', environmentClass: 'demo' as const, status: 'terminal' as const }
    const first = buildDystopiaProjection(withPrivate, input)
    const second = buildDystopiaProjection(withPrivate, input)
    expect(JSON.stringify(first)).not.toContain(secret)
    expect(JSON.stringify(first)).not.toContain('Public body is still not whitelisted.')
    expect(first.knowledge).toContainEqual(expect.objectContaining({ id: 'public-record', title: 'Public title' }))
    expect(first.receipt.outputHash).toBe(second.receipt.outputHash)
    const later = buildDystopiaProjection(withPrivate, { ...input, generatedAt: '2026-07-24T00:00:00.000Z' })
    expect(later.receipt.stateHash).toBe(first.receipt.stateHash)
    expect(later.receipt.statePath).toBe(first.receipt.statePath)
    expect(first.receipt.allowedFields).not.toContain('knowledge.body')
    expect(buildDystopiaProjection(withPrivate, { ...input, status: 'partial' }).receipt.status).toBe('partial')
    expect(() => buildDystopiaProjection(withPrivate, { ...input, environmentClass: 'real' })).toThrow(/environment/i)
  })

  it('retains raw 110/112 totals while marking legacy scores non-authoritative', () => {
    const state = createDemoState()
    const proof = { ...state.knowledge[0], kind: 'proof' as const, proofStatus: 'verified' as const }
    const value = assessValue({ sources: [proof], reference: state.workingContent[0], promisedValue: 'A sufficiently concrete reader outcome that is useful.', draft: 'I ran 10 exact API checks because the repository failed before the customer call.' })
    expect(value).toMatchObject({ rawTotal: 110, normalizedTotal: 100, methodology: 'legacy_heuristic', provisional: true, authoritative: false })
    const champion = scoreChampion({ sourceIntegrity: 14, voiceCoverage: 14, marketEvidence: 14, funnelPillarFit: 14, valueClarity: 14, novelty: 14, formatProofFit: 14, riskClaimClarity: 14 })
    expect(champion).toMatchObject({ rawTotal: 112, normalizedTotal: 100, total: 100, methodology: 'legacy_heuristic', provisional: true, authoritative: false })
    const draftWithScore = { ...state.contentPieces[0], approvalStatus: 'draft' as const, championScore: champion, publicationApproval: null }
    expect(draftWithScore.approvalStatus).toBe('draft')
    expect(p02ApprovalBlockers(state, draftWithScore)).toContain('P02 exact final text and asset approval is missing.')
  })

  it('uses a canonical current owner authority and explicit non-colliding LP aliases', () => {
    const state = createDemoState()
    expect(state.ownerStateAuthority).toMatchObject({ version: 'owner-state-2026-07-23-v1', effectiveDate: '2026-07-23', currentPositioning: 'Co-founder & CEO @ Helixar | Product Strategy, System Architecture' })
    expect(state.ownerStateAuthority.revokedClaims).toContain('AI-Native Systems Operator')
    const lp002 = state.legacyAliases.filter((alias) => alias.legacyId === 'LP-002')
    expect(lp002).toEqual(expect.arrayContaining([
      expect.objectContaining({ entityKind: 'candidate', slideCount: 8, status: 'candidate' }),
      expect.objectContaining({ entityKind: 'publication', slideCount: 10, status: 'published' }),
    ]))
    expect(new Set(lp002.map((alias) => alias.canonicalId)).size).toBe(2)
    expect(state.legacyAliases).toContainEqual(expect.objectContaining({ legacyId: 'LP-001:urn:li:activity', entityKind: 'platform_identity', status: 'historical' }))
    expect(Object.fromEntries(state.capabilities.map((capability) => [capability.id, capability.status]))).toMatchObject({
      'linkedin-official-analytics': 'credential_blocked',
      'carousel-factory': 'verified',
      'carousel-app-integration': 'absent',
      'claim-grounding': 'disabled_for_safety',
      'owner-p02-policy': 'verified',
      'dystopia-projection': 'verified',
      'autonomous-publication': 'prohibited',
      'editorial-quality': 'partial',
      'strategic-route-differentiation': 'implemented_unvalidated',
    })
  })

  it('uses standards-compatible deterministic SHA-256', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})
