import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { importOwnerVoicePacket, importOwnerVoicePacketIntoState } from '../src/domain/ownerVoiceImport'
import { generateCandidateBatch } from '../src/domain/personalBrand'
import { approveKnowledgeSource, setKnowledgeSourceApproval } from '../src/domain/sourceApproval'

const answer = (questionNumber: number) => ({
  source_question_number: questionNumber,
  label: `Owner answer ${questionNumber}`,
  coverage: 'strong',
  cleaned_answer: `Vedant's explicit answer for question ${questionNumber}.`,
  privacy_class: questionNumber === 1 ? 'public_safe_source' : 'approval_gated',
  evidence_status: 'not_applicable',
  mapped_app_question_ids: questionNumber === 1 ? ['interview-2'] : [],
  content_authorized: false,
})

const packet = () => ({
  schema_version: 1,
  packet_type: 'vedant_owner_voice_answers',
  packet_id: 'vedant-owner-voice-test',
  captured_at: '2026-07-19',
  source_type: 'owner_supplied_voice_transcript',
  source_bank: 'assistant-returned-ambition-identity-44',
  canonical_app_bank_match: 'partial_only',
  content_authorized: false,
  publication_authorized: false,
  answers: Array.from({ length: 44 }, (_, index) => answer(index + 1)),
})

describe('owner voice packet import', () => {
  it('imports all 44 owner answers as visible, stable, unapproved real sources', () => {
    const state = createDemoState()
    const result = importOwnerVoicePacket(state.knowledge, packet(), '2026-07-20T10:00:00.000Z')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.acceptedCount).toBe(44)
    expect(result.sources.filter((item) => item.sourcePacketId === 'vedant-owner-voice-test')).toHaveLength(44)
    expect(result.sources.find((item) => item.sourceQuestionNumber === 1)).toMatchObject({
      title: 'Q1 · Owner answer 1',
      label: 'real',
      contentApproved: false,
      privacyClass: 'public_safe_source',
      sourceOrigin: 'owner_voice_packet',
    })
  })

  it('is idempotent and preserves explicit approval on a repeated import', () => {
    const first = importOwnerVoicePacket([], packet(), '2026-07-20T10:00:00.000Z')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const approved = first.sources.map((item) => item.sourceQuestionNumber === 1 ? approveKnowledgeSource(item, '2026-07-20T10:05:00.000Z') : item)

    const second = importOwnerVoicePacket(approved, packet(), '2026-07-20T11:00:00.000Z')
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.acceptedCount).toBe(0)
    expect(second.sources.find((item) => item.sourceQuestionNumber === 1)).toMatchObject({
      contentApproved: true,
      contentApprovedAt: '2026-07-20T10:05:00.000Z',
    })
  })

  it('revokes prior approval when authorization-relevant packet content changes', () => {
    const first = importOwnerVoicePacket([], packet(), '2026-07-20T10:00:00.000Z')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const approved = first.sources.map((item) => item.sourceQuestionNumber === 1 ? approveKnowledgeSource(item, '2026-07-20T10:05:00.000Z') : item)
    const changed = packet()
    changed.answers[0].cleaned_answer = 'This answer changed after approval.'

    const second = importOwnerVoicePacket(approved, changed, '2026-07-20T11:00:00.000Z')
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.sources.find((item) => item.sourceQuestionNumber === 1)).toMatchObject({
      body: 'This answer changed after approval.',
      contentApproved: false,
      contentApprovedAt: null,
      contentApprovalDigest: null,
    })
  })

  it('rejects an incomplete packet atomically', () => {
    const state = createDemoState()
    const invalid = packet()
    invalid.answers = invalid.answers.slice(0, 43)
    const result = importOwnerVoicePacket(state.knowledge, invalid)

    expect(result).toEqual(expect.objectContaining({ ok: false }))
    expect(state.knowledge.some((item) => item.sourcePacketId === invalid.packet_id)).toBe(false)
  })

  it('rejects non-string captured_at and source_bank metadata before endpoint minimization', () => {
    const invalidCapturedAt = packet()
    invalidCapturedAt.captured_at = { private: 'nested metadata' } as unknown as string
    expect(importOwnerVoicePacket([], invalidCapturedAt)).toEqual(expect.objectContaining({ ok: false }))

    const invalidSourceBank = packet()
    invalidSourceBank.source_bank = ['private', 'metadata'] as unknown as string
    expect(importOwnerVoicePacket([], invalidSourceBank)).toEqual(expect.objectContaining({ ok: false }))
  })

  it('requires canonical packet metadata and nonempty unique mapped question IDs', () => {
    const permissiveTimestamp = packet()
    permissiveTimestamp.captured_at = '1'
    expect(importOwnerVoicePacket([], permissiveTimestamp)).toEqual(expect.objectContaining({ ok: false }))

    const wrongBank = packet()
    wrongBank.source_bank = 'attacker-selected-bank'
    expect(importOwnerVoicePacket([], wrongBank)).toEqual(expect.objectContaining({ ok: false }))

    const invalidMappings = packet()
    invalidMappings.answers[0].mapped_app_question_ids = ['', 'interview-2', 'interview-2', 'interview-45']
    expect(importOwnerVoicePacket([], invalidMappings)).toEqual(expect.objectContaining({ ok: false }))
  })

  it('rejects unknown privacy and evidence classifications instead of treating prefixes as policy', () => {
    const invalidPrivacy = packet()
    invalidPrivacy.answers[0].privacy_class = 'public_safe_unreviewed'
    const privacyResult = importOwnerVoicePacket([], invalidPrivacy)
    expect(privacyResult).toEqual(expect.objectContaining({ ok: false }))

    const invalidEvidence = packet()
    invalidEvidence.answers[0].evidence_status = 'probably_verified'
    const evidenceResult = importOwnerVoicePacket([], invalidEvidence)
    expect(evidenceResult).toEqual(expect.objectContaining({ ok: false }))
  })

  it('keeps mixed verified-plus-proof-required evidence gated', () => {
    const mixed = packet()
    mixed.answers[0].evidence_status = 'company_identity_verified_scope_proof_required'
    const result = importOwnerVoicePacket([], mixed)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.sources.find((item) => item.sourceQuestionNumber === 1)?.proofStatus).toBe('requires_proof')
  })

  it('blocks generation from an approved source while its proof is still required', () => {
    const state = createDemoState()
    const proofRequired = packet()
    proofRequired.answers[0].evidence_status = 'proof_required'
    const imported = importOwnerVoicePacket(state.knowledge, proofRequired)
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    const source = approveKnowledgeSource(imported.sources.find((item) => item.sourceQuestionNumber === 1)!)
    const withApprovedButUnproven = { ...state, knowledge: imported.sources.map((item) => item.id === source.id ? source : item) }

    expect(() => generateCandidateBatch(withApprovedButUnproven, {
      referenceId: state.workingContent[0].id,
      vedantSourceIds: [source.id],
      brandPillarId: state.brandPillars[0].id,
      promisedValue: 'Do not substitute an unrelated reference for required first-party proof.',
      count: 3,
    })).toThrow(/proof/i)
  })

  it('prevents unapproved imported answers from entering route generation', () => {
    const state = createDemoState()
    const imported = importOwnerVoicePacket(state.knowledge, packet())
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    const source = imported.sources.find((item) => item.sourceQuestionNumber === 1)!
    const withImported = { ...state, knowledge: imported.sources }

    expect(() => generateCandidateBatch(withImported, {
      referenceId: state.workingContent[0].id,
      vedantSourceIds: [source.id],
      brandPillarId: state.brandPillars[0].id,
      promisedValue: 'Turn a real owner belief into a useful post.',
      count: 3,
    })).toThrow(/approve.*source/i)
  })

  it('fails closed when a restored imported source has no approval fields', () => {
    const state = createDemoState()
    const imported = importOwnerVoicePacket(state.knowledge, packet())
    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    const source = { ...imported.sources.find((item) => item.sourceQuestionNumber === 1)! }
    delete source.contentApproved
    delete source.contentApprovedAt
    delete source.contentApprovalDigest
    const withMalformedRestore = { ...state, knowledge: [...state.knowledge, source] }

    expect(() => generateCandidateBatch(withMalformedRestore, {
      referenceId: state.workingContent[0].id,
      vedantSourceIds: [source.id],
      brandPillarId: state.brandPillars[0].id,
      promisedValue: 'Turn a restored source into a useful post.',
      count: 3,
    })).toThrow(/approve.*source/i)
  })

  it('changed re-import clears linked post approval and re-approving the source does not restore it', () => {
    const seed = createDemoState()
    const first = importOwnerVoicePacketIntoState(seed, packet(), '2026-07-20T10:00:00.000Z')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const source = first.state.knowledge.find((item) => item.sourceQuestionNumber === 1)!
    const sourceApproved = setKnowledgeSourceApproval(first.state, source.id, true, '2026-07-20T10:05:00.000Z')
    const linked = {
      ...sourceApproved,
      contentPieces: sourceApproved.contentPieces.map((piece) => piece.id === 'content-3'
        ? { ...piece, sourceMaterialIds: [source.id, seed.workingContent[0].id], approvalStatus: 'approved' as const }
        : piece),
    }
    const changed = packet()
    changed.answers[0].cleaned_answer = 'Changed after both source and post approval.'

    const reimported = importOwnerVoicePacketIntoState(linked, changed, '2026-07-20T11:00:00.000Z')
    expect(reimported.ok).toBe(true)
    if (!reimported.ok) return
    expect(reimported.state.contentPieces.find((piece) => piece.id === 'content-3')?.approvalStatus).toBe('ready')
    const reapproved = setKnowledgeSourceApproval(reimported.state, source.id, true, '2026-07-20T11:05:00.000Z')
    expect(reapproved.contentPieces.find((piece) => piece.id === 'content-3')?.approvalStatus).toBe('ready')
  })

  it('supersedes an older packet and revokes posts linked to its previously approved sources', () => {
    const seed = createDemoState()
    const first = importOwnerVoicePacketIntoState(seed, packet(), '2026-07-20T10:00:00.000Z')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const oldSource = first.state.knowledge.find((item) => item.sourceQuestionNumber === 1)!
    const sourceApproved = setKnowledgeSourceApproval(first.state, oldSource.id, true, '2026-07-20T10:05:00.000Z')
    const linked = {
      ...sourceApproved,
      contentPieces: sourceApproved.contentPieces.map((piece) => piece.id === 'content-3'
        ? { ...piece, sourceMaterialIds: [oldSource.id, seed.workingContent[0].id], approvalStatus: 'approved' as const }
        : piece),
    }
    const replacement = packet()
    replacement.packet_id = 'vedant-owner-voice-test-v2'

    const second = importOwnerVoicePacketIntoState(linked, replacement, '2026-07-20T11:00:00.000Z')
    expect(second.ok).toBe(true)
    if (!second.ok) return
    const ownerSources = second.state.knowledge.filter((item) => item.sourceOrigin === 'owner_voice_packet')
    expect(ownerSources).toHaveLength(44)
    expect(ownerSources.every((item) => item.sourcePacketId === replacement.packet_id && item.contentApproved === false)).toBe(true)
    expect(ownerSources.some((item) => item.id === oldSource.id)).toBe(false)
    expect(second.state.contentPieces.find((piece) => piece.id === 'content-3')?.approvalStatus).toBe('ready')
  })
})
