import { describe, expect, it } from 'vitest'
import { analyzeReference, buildKnowledgeGraph, connectedNodeIds, deriveContentPatterns, patternPerformance } from '../src/domain/contentGraph'
import { createDemoState } from '../src/domain/seed'

describe('content graph', () => {
  it('analyzes text and visible metrics without pretending unknown values are zero', () => {
    const resource = createDemoState().workingContent[0]
    const analyzed = analyzeReference({ ...resource, postText: 'Artifact proof makes a workflow inspectable. Artifact proof creates trust.', visibleImpressions: null })
    expect(analyzed.topics).toContain('artifact')
    expect(analyzed.analysisSummary).toContain('Public performance is incomplete')
    expect(analyzed.analysisSignals).not.toContain(expect.stringContaining('engagement rate'))
  })

  it('derives a common point and links downstream experiments and generated posts', () => {
    const state = createDemoState()
    state.contentPatterns = []
    state.workingContent[0] = { ...state.workingContent[0], topics: ['proof systems'] }
    state.workingContent[1] = { ...state.workingContent[1], topics: ['proof systems'] }
    const pattern = deriveContentPatterns(state).find((item) => item.title === 'proof systems theme')
    expect(pattern?.resourceIds).toEqual(expect.arrayContaining(['example-text', 'example-image']))
    expect(pattern?.experimentIds).toEqual(expect.arrayContaining(['experiment-1', 'experiment-2']))
    expect(pattern?.contentPieceIds).toEqual(expect.arrayContaining(['content-1', 'content-2']))
  })

  it('rolls up source and generated performance for a connection', () => {
    const state = createDemoState()
    const result = patternPerformance(state.contentPatterns[0], state)
    expect(result.referenceCount).toBe(2)
    expect(result.visibleReferenceImpressions).toBe(214_000)
    expect(result.generatedImpressions).toBe(158_100)
    expect(result.measuredPostCount).toBe(2)
  })

  it('traces a selected pattern through evidence, posts, and results, then marks Dystopia memory only after a successful vault sync', () => {
    const state = createDemoState()
    const beforeSync = buildKnowledgeGraph(state)
    expect(connectedNodeIds(beforeSync, 'pattern:pattern-human-boundary')).not.toContain('memory:dystopia')

    state.vaultSync = { folderName: 'Dystopia', connectedAt: '2026-07-18T12:00:00.000Z', lastSyncedAt: '2026-08-01T12:00:00.000Z' }
    const afterSync = buildKnowledgeGraph(state)
    const lineage = connectedNodeIds(afterSync, 'pattern:pattern-human-boundary')
    expect(lineage).toContain('reference:example-image')
    expect(lineage).toContain('post:content-2')
    expect(lineage).toContain('result:content-2')
    expect(lineage).toContain('memory:dystopia')
    expect(lineage).not.toContain('post:content-1')
  })
})
