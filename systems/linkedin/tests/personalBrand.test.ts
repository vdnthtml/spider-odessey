import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { answerInterview, approvalBlockers, generateCandidateBatch, nextActionDecision, portfolioGap, selectChampion } from '../src/domain/personalBrand'

describe('personal brand distribution engine', () => {
  it('creates exactly three source-bound routes from the current adaptive mix instead of forcing one per funnel stage', () => {
    const state = createDemoState()
    const result = generateCandidateBatch(state, {
      referenceId: state.workingContent[0].id,
      vedantSourceIds: [state.knowledge[0].id],
      brandPillarId: state.brandPillars[0].id,
      promisedValue: 'Show operators how to replace manual work with an inspectable system.',
      count: 3,
      desiredFunnelMix: { tofu: 80, mofu: 0, bofu: 20 },
    })
    expect(result.candidates).toHaveLength(3)
    expect(new Set(result.candidates.map((item) => item.archetype)).size).toBe(3)
    expect(new Set(result.candidates.map((item) => item.draft)).size).toBe(3)
    expect(result.candidates.map((item) => item.funnelStage)).toEqual(['tofu', 'tofu', 'bofu'])
    expect(result.candidates.map((item) => item.format)).toEqual(['document', 'image', 'text'])
    expect(result.candidates.every((item) => item.sourceMaterialIds.includes(state.workingContent[0].id))).toBe(true)
    expect(new Set(result.candidates.map((item) => item.championScore?.total)).size).toBeGreaterThan(1)
  })

  it('selects one champion and blocks challengers from approval', () => {
    const state = createDemoState()
    const { batch, candidates } = generateCandidateBatch(state, { referenceId: state.workingContent[0].id, vedantSourceIds: [state.knowledge[0].id], brandPillarId: state.brandPillars[0].id, promisedValue: 'A useful result', count: 3 })
    const withBatch = { ...state, candidateBatches: [batch], contentPieces: [...state.contentPieces, ...candidates] }
    const selected = selectChampion(withBatch, batch.id, candidates[1].id)
    expect(selected.candidateBatches[0].championId).toBe(candidates[1].id)
    expect(selected.contentPieces.find((item) => item.id === candidates[1].id)?.candidateStatus).toBe('champion')
    expect(approvalBlockers(selected, selected.contentPieces.find((item) => item.id === candidates[0].id)!)).toContain('Batch candidate is not the selected champion.')
  })

  it('rejects a champion that does not belong to the generation batch', () => {
    const state = createDemoState()
    const { batch, candidates } = generateCandidateBatch(state, { referenceId: state.workingContent[0].id, vedantSourceIds: [state.knowledge[0].id], brandPillarId: state.brandPillars[0].id, promisedValue: 'A concrete operating rule that can be inspected.', count: 3 })
    const withBatch = { ...state, candidateBatches: [batch], contentPieces: [...state.contentPieces, ...candidates] }
    expect(() => selectChampion(withBatch, batch.id, state.contentPieces[0].id)).toThrow(/does not belong/i)
  })

  it('turns an interview answer into explicit Vedant source memory', () => {
    const state = createDemoState()
    const next = answerInterview(state, state.interviewQuestions[0].id, 'I detect failure by checking whether the receipt can be reproduced.')
    expect(next.interviewQuestions[0].answer).toContain('receipt')
    expect(next.knowledge.some((item) => item.id === next.interviewQuestions[0].answerSourceId && item.body.includes('receipt'))).toBe(true)
  })

  it('finds portfolio gaps and gives evidence-bounded next actions', () => {
    const state = createDemoState()
    expect(portfolioGap(state).action).toMatch(/candidate next/)
    const result = nextActionDecision(null, [])
    expect(result.action).toBe('Repair analytics path')
    expect(result.caveat).toContain('no conclusion')
  })
})
