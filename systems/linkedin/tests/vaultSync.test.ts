import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { algorithmModelMarkdown, generatedPostMarkdown, knowledgeMarkdown } from '../src/domain/vaultSync'

describe('Dystopia value-path exports', () => {
  it('exports a generated post with source, value, algorithm, and redacted measurement lineage', () => {
    const state = createDemoState()
    const markdown = generatedPostMarkdown(state.contentPieces[0], state)

    expect(markdown).toContain('## Source ledger')
    expect(markdown).toContain('Evidence-led growth')
    expect(markdown).toContain('Anika Patel')
    expect(markdown).toContain('## Audience and value contract')
    expect(markdown).toContain('Technical founders')
    expect(markdown).toContain('Proof before prescription')
    expect(markdown).toContain('## LinkedIn distribution hypothesis')
    expect(markdown).toContain('## Measurement contract')
    expect(markdown).toContain('## Latest result')
    expect(markdown).toContain('restricted local workspace')
    expect(markdown).not.toContain('- Impressions:')
  })

  it('exports Vedant Brain records as explicit source notes', () => {
    const state = createDemoState()
    const markdown = knowledgeMarkdown(state.knowledge[0], state)

    expect(markdown).toContain('type: vedant-source')
    expect(markdown).toContain('Evidence-led growth')
    expect(markdown).toContain('Linked content')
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
