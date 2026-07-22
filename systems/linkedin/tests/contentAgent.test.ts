import { describe, expect, it } from 'vitest'
import { artifactToContentPiece, generateAgentArtifact, mergeModelArtifact, threadTitle } from '../src/domain/contentAgent'
import { createDemoState } from '../src/domain/seed'

describe('content agent', () => {
  it('builds a source-grounded carousel with a visible generation trace', () => {
    const state = createDemoState()
    const artifact = generateAgentArtifact(state, 'Create a carousel about a content system that learns')

    expect(artifact.kind).toBe('carousel')
    expect(artifact.format).toBe('document')
    expect(artifact.slides).toHaveLength(7)
    expect(artifact.sourceIds.length).toBeGreaterThan(0)
    expect(artifact.stages.map((stage) => stage.label)).toEqual(['Intent', 'Dystopia retrieval', 'Structure', 'Draft', 'Human gate'])
  })

  it('hands generated work to Content Studio as an unapproved draft', () => {
    const state = createDemoState()
    const artifact = generateAgentArtifact(state, 'Write a LinkedIn post about human control')
    const piece = artifactToContentPiece(state, artifact, 'content-from-chat')

    expect(piece.id).toBe('content-from-chat')
    expect(piece.approvalStatus).toBe('draft')
    expect(piece.publishedAt).toBeNull()
    expect(piece.sourceMaterialIds).toEqual(artifact.sourceIds)
    expect(piece.finalCopy).toBe(artifact.copy)
  })

  it('keeps dashboard source lineage when merging a Codex artifact', () => {
    const state = createDemoState()
    const result = mergeModelArtifact(state, 'Create a carousel about content learning', {
      message: 'Built the requested carousel.',
      artifact: { kind: 'carousel', title: 'Learning loop', copy: 'Caption', slides: [{ title: 'One', body: 'Start with evidence.' }, { title: 'Two', body: 'Measure the result.' }] },
    })
    expect(result.message).toBe('Built the requested carousel.')
    expect(result.artifact?.title).toBe('Learning loop')
    expect(result.artifact?.slides).toHaveLength(2)
    expect(result.artifact?.sourceIds.length).toBeGreaterThan(0)
  })

  it('revises an active carousel in place even when the follow-up does not repeat the format', () => {
    const state = createDemoState()
    const active = generateAgentArtifact(state, 'Create a carousel about content learning')
    const result = mergeModelArtifact(state, 'Make slide 2 more concrete', {
      message: 'I tightened slide 2.',
      action: 'revise',
      artifact: { ...active, slides: active.slides.map((slide, index) => index === 1 ? { ...slide, title: 'A concrete retrieval failure' } : slide) },
    }, active)
    expect(result.artifact?.slides[1].title).toBe('A concrete retrieval failure')
    expect(result.artifact?.sourceIds).toEqual(active.sourceIds)
    expect(result.artifact?.stages.find((stage) => stage.label === 'Draft')?.detail).toContain('Revised by Codex')
  })

  it('creates compact persistent conversation titles', () => {
    expect(threadTitle('  Draft a post about human judgment  ')).toBe('Draft a post about human judgment')
    expect(threadTitle('x'.repeat(80)).length).toBeLessThanOrEqual(48)
  })
})
