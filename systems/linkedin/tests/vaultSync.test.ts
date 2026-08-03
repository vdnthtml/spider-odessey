import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { algorithmModelMarkdown, generatedPostMarkdown, knowledgeMarkdown } from '../src/domain/vaultSync'

describe('Dystopia value-path exports', () => {
  it('fails closed on the legacy generated-post export', () => {
    const state = createDemoState()
    expect(() => generatedPostMarkdown(state.contentPieces[0], state)).toThrow(/disabled for safety/i)
  })

  it('fails closed on the legacy knowledge-body export', () => {
    const state = createDemoState()
    expect(() => knowledgeMarkdown(state.knowledge[0], state)).toThrow(/disabled for safety/i)
  })

  it('exports an evidence-safe algorithm operating model', () => {
    const markdown = algorithmModelMarkdown()

    expect(markdown).toContain('Semantic relevance')
    expect(markdown).toContain('Long dwell')
    expect(markdown).toContain('360Brew')
    expect(markdown).toContain('not confirmed')
    expect(markdown).toContain('Do not invent exact weights')
  })
})
