import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { importOwnerDecisionPacket, importOwnerDecisionPacketIntoState } from '../src/domain/ownerDecisionImport'

const ids = [...Array.from({ length: 13 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`), ...Array.from({ length: 14 }, (_, index) => `C${String(index + 1).padStart(2, '0')}`)]
const packet = () => ({
  schema_version: 1,
  packet_type: 'vedant_owner_yes_no_decisions',
  packet_id: 'vedant-owner-decisions-test',
  captured_at: '2026-07-22',
  source_type: 'owner_maintained_learning_loop_workbook',
  source_workbook: 'LinkedIn V1 Manual Learning Loop.xlsx',
  decision_authority: 'explicit_answers_only',
  questions: ids.map((questionId, index) => ({
    question_id: questionId,
    category: questionId.startsWith('P') ? 'Permission' : 'Operating policy',
    question: `Decision question ${questionId}?`,
    why_needed: 'Required for an explicit boundary.',
    answer: index >= 13 && index < 16 ? 'NO' : null,
    answered_at: index >= 13 && index < 16 ? '2026-07-20T19:59:45+05:30' : null,
    if_yes: 'Apply the yes consequence.',
    if_no: 'Apply the no consequence.',
    source_basis: 'Owner-maintained ledger.',
  })),
})

describe('owner yes/no decision import', () => {
  it('imports the exact 27-row ledger while preserving unresolved answers as null', () => {
    const result = importOwnerDecisionPacket([], packet(), '2026-07-22T14:00:00.000Z')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.decisions).toHaveLength(27)
    expect(result.decisions.filter((item) => item.answer !== null)).toHaveLength(3)
    expect(result.decisions.filter((item) => item.answer === 'NO')).toHaveLength(3)
    expect(result.decisions.find((item) => item.questionId === 'P01')?.answer).toBeNull()
    expect(result.decisions.find((item) => item.questionId === 'C01')).toMatchObject({ answer: 'NO', answeredAt: '2026-07-20T19:59:45+05:30' })
    expect(result.decisions.filter((item) => item.policyEnforcement === 'informational')).toHaveLength(3)
    expect(result.decisions.filter((item) => item.policyEnforcement === 'unresolved')).toHaveLength(24)
  })

  it('is idempotent and updates records by stable question identity', () => {
    const first = importOwnerDecisionPacket([], packet(), '2026-07-22T14:00:00.000Z')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const secondPacket = packet()
    secondPacket.questions[0].answer = 'YES'
    secondPacket.questions[0].answered_at = '2026-07-22T14:10:00.000Z'
    const second = importOwnerDecisionPacket(first.decisions, secondPacket, '2026-07-22T14:20:00.000Z')
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.decisions).toHaveLength(27)
    expect(second.decisions.find((item) => item.questionId === 'P01')?.answer).toBe('YES')
    expect(second.updatedCount).toBe(1)
  })

  it('rejects missing, duplicate, and invented answers atomically', () => {
    const missing = packet(); missing.questions.pop()
    expect(importOwnerDecisionPacket([], missing)).toEqual(expect.objectContaining({ ok: false }))
    const duplicate = packet(); duplicate.questions[26].question_id = 'P01'
    expect(importOwnerDecisionPacket([], duplicate)).toEqual(expect.objectContaining({ ok: false }))
    const invented = packet(); invented.questions[0].answer = 'MAYBE' as 'YES'
    expect(importOwnerDecisionPacket([], invented)).toEqual(expect.objectContaining({ ok: false }))
  })

  it('imports into application state without touching owner voice approvals', () => {
    const state = createDemoState()
    const result = importOwnerDecisionPacketIntoState(state, packet(), '2026-07-22T14:00:00.000Z')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.ownerDecisions).toHaveLength(27)
    expect(result.state.knowledge).toEqual(state.knowledge)
  })
})
