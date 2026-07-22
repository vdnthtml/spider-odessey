import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { approveKnowledgeSource, isKnowledgeSourceApproved, isKnowledgeSourceContentEligible, removeKnowledgeSource, saveKnowledgeSource, setKnowledgeSourceApproval } from '../src/domain/sourceApproval'
import type { KnowledgeItem } from '../src/domain/types'

const importedSource = (): KnowledgeItem => ({
  id: 'owner-voice:test:q01',
  kind: 'claim_allowed',
  title: 'Q1 · Test answer',
  body: 'Exact approved answer.',
  sourceUrl: '',
  proofStatus: 'not_applicable',
  label: 'real',
  sourceOrigin: 'owner_voice_packet',
  sourcePacketId: 'test',
  sourceQuestionNumber: 1,
  privacyClass: 'public_safe_source',
  evidenceStatus: 'not_applicable',
  coverage: 'strong',
  mappedAppQuestionIds: [],
  contentApproved: false,
  contentApprovedAt: null,
  contentApprovalDigest: null,
})

describe('knowledge source content authorization', () => {
  it('fails closed for legacy real sources without an explicit approval flag while retaining demo fixtures', () => {
    const demo = createDemoState().knowledge[0]
    const legacyReal = { ...demo, label: 'real' as const }
    delete legacyReal.contentApproved
    expect(isKnowledgeSourceApproved(demo)).toBe(true)
    expect(isKnowledgeSourceApproved(legacyReal)).toBe(false)
  })

  it('binds approval to the exact authorization-relevant source content', () => {
    const approved = approveKnowledgeSource(importedSource(), '2026-07-20T10:00:00.000Z')
    expect(isKnowledgeSourceApproved(approved)).toBe(true)
    expect(isKnowledgeSourceApproved({ ...approved, body: 'Changed after approval.' })).toBe(false)
    expect(isKnowledgeSourceApproved({ ...approved, privacyClass: 'approval_gated' })).toBe(false)
  })

  it('recognizes durable owner markers and fails closed when origin is missing, downgraded, or identity fields are forged', () => {
    const approved = approveKnowledgeSource(importedSource(), '2026-07-20T10:00:00.000Z')
    const missingOrigin = { ...approved }
    delete missingOrigin.sourceOrigin
    expect(isKnowledgeSourceApproved(missingOrigin)).toBe(false)
    expect(isKnowledgeSourceApproved({ ...approved, sourceOrigin: 'manual' })).toBe(false)
    expect(isKnowledgeSourceApproved(approveKnowledgeSource({ ...approved, id: 'owner-voice:other:q01' }))).toBe(false)
    expect(isKnowledgeSourceApproved(approveKnowledgeSource({ ...approved, sourceQuestionNumber: 45 }))).toBe(false)
    expect(isKnowledgeSourceApproved(approveKnowledgeSource({ ...approved, privacyClass: '' }))).toBe(false)
    expect(isKnowledgeSourceApproved(approveKnowledgeSource({ ...approved, mappedAppQuestionIds: ['interview-2', 'interview-2'] }))).toBe(false)
  })

  it('keeps an approved proof-required source ineligible until proof status changes and is re-approved', () => {
    const approved = approveKnowledgeSource({ ...importedSource(), proofStatus: 'requires_proof' }, '2026-07-20T10:00:00.000Z')
    expect(isKnowledgeSourceApproved(approved)).toBe(true)
    expect(isKnowledgeSourceContentEligible(approved)).toBe(false)
    expect(isKnowledgeSourceContentEligible({ ...approved, proofStatus: 'verified' })).toBe(false)
    expect(isKnowledgeSourceContentEligible(approveKnowledgeSource({ ...approved, proofStatus: 'verified' }, '2026-07-20T11:00:00.000Z'))).toBe(true)
  })

  it('editing approved imported content revokes source and linked post approval', () => {
    const state = createDemoState()
    const approved = approveKnowledgeSource(importedSource(), '2026-07-20T10:00:00.000Z')
    const linked = { ...state.contentPieces[2], sourceMaterialIds: [approved.id, state.workingContent[0].id], approvalStatus: 'approved' as const }
    const current = { ...state, knowledge: [...state.knowledge, approved], contentPieces: state.contentPieces.map((piece) => piece.id === linked.id ? linked : piece) }

    const next = saveKnowledgeSource(current, { ...approved, body: 'Owner corrected the answer.' })
    expect(next.knowledge.find((item) => item.id === approved.id)).toMatchObject({ contentApproved: false, contentApprovedAt: null, contentApprovalDigest: null })
    expect(next.contentPieces.find((piece) => piece.id === linked.id)).toMatchObject({ approvalStatus: 'ready' })
  })

  it('revoking a source clears approval from every unpublished linked post', () => {
    const state = createDemoState()
    const approved = approveKnowledgeSource(importedSource(), '2026-07-20T10:00:00.000Z')
    const linked = { ...state.contentPieces[2], sourceMaterialIds: [approved.id, state.workingContent[0].id], approvalStatus: 'approved' as const }
    const current = { ...state, knowledge: [...state.knowledge, approved], contentPieces: state.contentPieces.map((piece) => piece.id === linked.id ? linked : piece) }

    const next = setKnowledgeSourceApproval(current, approved.id, false, '2026-07-20T11:00:00.000Z')
    expect(isKnowledgeSourceApproved(next.knowledge.find((item) => item.id === approved.id)!)).toBe(false)
    expect(next.contentPieces.find((piece) => piece.id === linked.id)).toMatchObject({ approvalStatus: 'ready' })
  })

  it('deleting an approved source clears approval from linked unpublished posts', () => {
    const state = createDemoState()
    const approved = approveKnowledgeSource(importedSource(), '2026-07-20T10:00:00.000Z')
    const linked = { ...state.contentPieces[2], sourceMaterialIds: [approved.id, state.workingContent[0].id], approvalStatus: 'approved' as const }
    const current = { ...state, knowledge: [...state.knowledge, approved], contentPieces: state.contentPieces.map((piece) => piece.id === linked.id ? linked : piece) }

    const next = removeKnowledgeSource(current, approved.id)
    expect(next.knowledge.some((item) => item.id === approved.id)).toBe(false)
    expect(next.contentPieces.find((piece) => piece.id === linked.id)).toMatchObject({ approvalStatus: 'ready' })
  })
})