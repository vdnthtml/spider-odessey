import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { buildStudioAssetSpec } from '../src/domain/studioAssets'

describe('studio asset contract', () => {
  it('creates a source-bound production brief without inventing missing proof', () => {
    const state = createDemoState()
    const piece = { ...state.contentPieces[0], format: 'document' as const, sourceMaterialIds: [state.workingContent[0].id], hookText: 'The system failed before the model did.', distributionGoal: 'A reusable preflight checklist.' }
    const spec = buildStudioAssetSpec(state, piece)
    expect(spec.treatment).toBe('native_carousel')
    expect(spec.dimensions).toContain('1080×1350')
    expect(spec.panels.length).toBeGreaterThan(2)
    expect(spec.productionPrompt).toContain('Do not fabricate')
    expect(spec.sourceProof[0]).toContain('Reference mechanism')
  })

  it('keeps text-only work asset-free when media carries no proof', () => {
    const state = createDemoState()
    const spec = buildStudioAssetSpec(state, { ...state.contentPieces[0], format: 'text', sourceMaterialIds: [] })
    expect(spec.treatment).toBe('no_asset')
    expect(spec.panels).toEqual([])
    expect(spec.productionPrompt).toContain('No asset')
  })
})
