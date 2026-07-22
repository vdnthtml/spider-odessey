import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import {
  ALGORITHM_OPERATING_MODEL,
  buildContentValuePath,
  buildPerformanceLearning,
  buildSystemValuePath,
} from '../src/domain/valuePath'

describe('source-to-value path', () => {
  it('keeps official feed facts separate from hypotheses and folklore', () => {
    const verified = ALGORITHM_OPERATING_MODEL.verifiedSignals.join(' ').toLowerCase()
    expect(verified).toContain('semantic')
    expect(verified).toContain('dwell')
    expect(verified).toContain('comment')
    expect(ALGORITHM_OPERATING_MODEL.boundary).toContain('360Brew')
    expect(ALGORITHM_OPERATING_MODEL.boundary).toContain('not confirmed')
  })

  it('connects Vedant sources, external evidence, audience value, algorithm objective, and measurement', () => {
    const state = createDemoState()
    const path = buildContentValuePath(state, state.contentPieces[0])

    expect(path.vedantSources.map((item) => item.id)).toEqual(expect.arrayContaining(['knowledge-raw-1', 'knowledge-allowed-1']))
    expect(path.referenceSources.map((item) => item.id)).toContain('example-text')
    expect(path.semanticMatch).toContain('Technical founder-operator')
    expect(path.semanticMatch).toContain('Technical founders')
    expect(path.semanticMatch).toContain('Proof before prescription')
    expect(path.algorithmObjective.primarySignal).toContain('saves')
    expect(path.measurementContract).toContain('Profile-view rate')
    expect(path.sourceReady).toBe(true)
  })

  it('does not call a post source-ready when Vedant has supplied no explicit thought or proof', () => {
    const state = createDemoState()
    const piece = { ...state.contentPieces[2], sourceMaterialIds: ['example-document'] }
    const path = buildContentValuePath(state, piece)

    expect(path.hasVedantSource).toBe(false)
    expect(path.sourceReady).toBe(false)
    expect(path.nextAction).toBe('Attach an explicit Vedant thought, proof, or decision.')
  })

  it('does not allow DEMO source records to authorize a REAL post', () => {
    const state = createDemoState()
    state.workspaceMode = 'real'
    const path = buildContentValuePath(state, state.contentPieces[0])
    expect(path.hasDemoSources).toBe(true)
    expect(path.sourceReady).toBe(false)
    expect(path.nextAction).toContain('Replace DEMO sources')
  })

  it('turns the whole workspace into an ordered path with one best next action', () => {
    const state = createDemoState()
    const path = buildSystemValuePath(state)

    expect(path.steps.map((step) => step.id)).toEqual(['algorithm', 'vedant', 'evidence', 'value', 'ship', 'learn'])
    expect(path.nextAction.label).toBe('Enter the real follower baseline')
    expect(path.nextAction.to).toBe('/settings')
  })

  it('reads delivery, resonance, and ICP learning separately without claiming causality', () => {
    const learning = buildPerformanceLearning(createDemoState())

    expect(learning.delivery.label).toBeTruthy()
    expect(learning.resonance.label).toBeTruthy()
    expect(learning.audienceQuality.label).toBeTruthy()
    expect(learning.delivery.caveat).toContain('directional')
    expect(learning.conclusion).toContain('suggests')
    expect(learning.conclusion).not.toContain('proves')
  })
})
