import type { AppState, ContentPattern, WorkingContentExample } from './types'

export type KnowledgeGraphNodeKind = 'reference' | 'pattern' | 'post' | 'result' | 'memory'
export type KnowledgeGraphEdgeKind = 'evidence' | 'applied' | 'measured' | 'remembered'

export interface KnowledgeGraphNode {
  id: string
  entityId: string
  kind: KnowledgeGraphNodeKind
  label: string
  eyebrow: string
  detail: string
  value: number | null
}

export interface KnowledgeGraphEdge {
  id: string
  source: string
  target: string
  kind: KnowledgeGraphEdgeKind
  label: string
}

const stopWords = new Set(['about', 'after', 'again', 'also', 'because', 'been', 'being', 'from', 'have', 'into', 'just', 'more', 'most', 'only', 'over', 'that', 'their', 'then', 'there', 'these', 'they', 'this', 'through', 'very', 'what', 'when', 'where', 'which', 'while', 'with', 'would', 'your'])

const unique = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))]
const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export const extractTopics = (text: string, limit = 6) => {
  const counts = new Map<string, number>()
  normalized(text).split(/\s+/).filter((word) => word.length > 4 && !stopWords.has(word)).forEach((word) => counts.set(word, (counts.get(word) ?? 0) + 1))
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([word]) => word)
}

export const analyzeReference = (resource: WorkingContentExample): WorkingContentExample => {
  const sourceText = [resource.postText, resource.postNotes, resource.transcript, resource.mediaDescription, resource.hookPattern, resource.mechanism, resource.valueDelivered].filter(Boolean).join(' ')
  const lowered = sourceText.toLowerCase()
  const hookPattern = resource.hookPattern || (/\b(wrong|myth|stop|never|not true|but)\b/.test(lowered) ? 'Contrarian correction' : /^(how|why|what|when|can|should)\b|\?/.test(lowered.trim()) ? 'Question-led opening' : /\b\d+[x%]?\b/.test(lowered) ? 'Outcome or number led' : /\b(i|we)\b/.test(lowered) ? 'Firsthand story' : 'Direct insight')
  const mechanism = resource.mechanism || (/\b(step|first|second|third|checklist|framework)\b/.test(lowered) ? 'Step-by-step framework' : /\b(before|after|from .* to)\b/.test(lowered) ? 'Before-and-after transformation' : /\b(because|therefore|why)\b/.test(lowered) ? 'Claim → explanation → implication' : resource.format === 'image' || resource.format === 'video' ? 'Visual proof → explanation' : 'Observation → operating lesson')
  const proofType = resource.proofType || (/\b\d+[x%]?\b/.test(lowered) ? 'Visible metric or quantified result' : /\b(i|we|my|our)\b/.test(lowered) ? 'Firsthand experience' : resource.format === 'image' || resource.format === 'video' ? 'Visual artifact' : 'Public observation')
  const topics = unique([...(resource.topics ?? []), ...extractTopics(sourceText)])
  const engagements = (resource.visibleReactions ?? 0) + (resource.visibleComments ?? 0) + (resource.visibleReposts ?? 0)
  const engagementRate = resource.visibleImpressions && resource.visibleImpressions > 0 ? engagements / resource.visibleImpressions : null
  const signals = unique([
    `Hook: ${hookPattern}`,
    `Mechanism: ${mechanism}`,
    `Proof: ${proofType}`,
    resource.format && `Format: ${resource.format}`,
    engagementRate !== null && `Visible engagement rate: ${(engagementRate * 100).toFixed(2)}%`,
    resource.visibleComments !== null && resource.visibleComments >= 50 && 'Strong visible conversation',
    resource.visibleReposts !== null && resource.visibleReposts >= 20 && 'Strong visible redistribution',
  ].filter(Boolean) as string[])
  const performance = engagementRate === null ? 'Public performance is incomplete, so the mechanism should be treated as a hypothesis.' : engagementRate >= 0.02 ? 'Visible engagement is unusually strong; test the mechanism with your own audience.' : engagementRate >= 0.008 ? 'Visible engagement is healthy enough to justify a controlled experiment.' : 'Visible engagement alone does not yet support scaling this pattern.'
  return {
    ...resource,
    hookPattern,
    mechanism,
    proofType,
    topics,
    analysisSignals: signals,
    analysisSummary: `${mechanism}. ${performance}`,
    analyzedAt: new Date().toISOString(),
  }
}

const patternKey = (kind: string, value: string) => `${kind}:${normalized(value)}`

export const deriveContentPatterns = (state: AppState): ContentPattern[] => {
  const groups = new Map<string, { title: string; signal: string; resources: string[] }>()
  const add = (kind: string, title: string, value: string, resourceId: string) => {
    if (!value.trim()) return
    const key = patternKey(kind, value)
    const existing = groups.get(key) ?? { title, signal: value.trim(), resources: [] }
    existing.resources.push(resourceId)
    groups.set(key, existing)
  }
  state.workingContent.forEach((resource) => {
    add('hook', resource.hookPattern ? `${resource.hookPattern} hook` : '', resource.hookPattern, resource.id)
    add('mechanism', resource.mechanism ? `${resource.mechanism} mechanism` : '', resource.mechanism, resource.id)
    add('format', `${resource.format} format`, resource.format, resource.id)
    ;(resource.topics ?? []).forEach((topic) => add('topic', `${topic} theme`, topic, resource.id))
  })
  const now = state.updatedAt
  const derived = [...groups.entries()].filter(([, group]) => unique(group.resources).length >= 2).map(([key, group]) => {
    const resourceIds = unique(group.resources)
    const experimentIds = state.experiments.filter((experiment) => experiment.sourceReferenceIds.some((id) => resourceIds.includes(id))).map((experiment) => experiment.id)
    const contentPieceIds = unique([
      ...state.contentPieces.filter((piece) => piece.sourceMaterialIds.some((id) => resourceIds.includes(id))).map((piece) => piece.id),
      ...state.contentPieces.filter((piece) => piece.patternIds?.includes(`derived-${key.replace(/[^a-z0-9]+/g, '-').slice(0, 70)}`)).map((piece) => piece.id),
      ...state.experiments.filter((experiment) => experimentIds.includes(experiment.id) && experiment.contentPieceId).map((experiment) => experiment.contentPieceId as string),
    ])
    return { id: `derived-${key.replace(/[^a-z0-9]+/g, '-').slice(0, 70)}`, title: group.title, summary: `${resourceIds.length} references share “${group.signal}”. Treat this as a testable connection, not proof of causation.`, signals: [group.signal], resourceIds, experimentIds, contentPieceIds, origin: 'derived' as const, createdAt: now, updatedAt: now }
  })
  const patterns = new Map(state.contentPatterns.map((pattern) => [pattern.id, pattern]))
  derived.forEach((pattern) => patterns.set(pattern.id, pattern))
  return [...patterns.values()]
}

export const patternPerformance = (pattern: ContentPattern, state: AppState) => {
  const resources = state.workingContent.filter((resource) => pattern.resourceIds.includes(resource.id))
  const impressions = resources.reduce((total, item) => total + (item.visibleImpressions ?? 0), 0)
  const knownImpressions = resources.some((item) => item.visibleImpressions !== null)
  const connectedPostIds = unique([
    ...pattern.contentPieceIds,
    ...state.contentPieces.filter((piece) => piece.patternIds?.includes(pattern.id)).map((piece) => piece.id),
  ])
  const latestMeasurements = connectedPostIds.map((postId) => state.measurements.filter((measurement) => measurement.postId === postId).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0]).filter(Boolean)
  const measured = latestMeasurements.filter((measurement) => measurement.impressions !== null)
  const generatedImpressions = measured.reduce((total, measurement) => total + (measurement.impressions ?? 0), 0)
  const bestMeasurement = measured.slice().sort((a, b) => (b.impressions ?? 0) - (a.impressions ?? 0))[0]
  return {
    referenceCount: resources.length,
    experimentCount: pattern.experimentIds.length,
    contentCount: connectedPostIds.length,
    measuredPostCount: measured.length,
    visibleReferenceImpressions: knownImpressions ? impressions : null,
    generatedImpressions,
    averagePostImpressions: measured.length ? generatedImpressions / measured.length : null,
    bestPostId: bestMeasurement?.postId ?? null,
    connectionYield: resources.length ? connectedPostIds.length / resources.length : 0,
  }
}

const patternScore = (pattern: ContentPattern, state: AppState) => {
  const performance = patternPerformance(pattern, state)
  const decisionValue = (pattern.principle ? 34 : 0) + (pattern.whyItMatters ? 42 : 0) + (pattern.nextMove ? 24 : 0)
  const confidenceValue = pattern.status === 'validated' ? 24 : pattern.status === 'watch' ? 8 : 0
  return decisionValue + confidenceValue + performance.referenceCount * 5 + performance.contentCount * 7 + performance.measuredPostCount * 9
}

export const buildKnowledgeGraph = (state: AppState, patternLimit = 6) => {
  const patterns = deriveContentPatterns(state)
    .sort((a, b) => patternScore(b, state) - patternScore(a, state))
    .slice(0, patternLimit)
  const patternIds = new Set(patterns.map((pattern) => pattern.id))
  const referenceIds = new Set(patterns.flatMap((pattern) => pattern.resourceIds))
  const postIds = new Set(patterns.flatMap((pattern) => [
    ...pattern.contentPieceIds,
    ...state.contentPieces.filter((piece) => piece.patternIds?.includes(pattern.id)).map((piece) => piece.id),
  ]))
  const latestByPost = new Map(state.measurements.slice().sort((a, b) => a.capturedAt.localeCompare(b.capturedAt)).map((measurement) => [measurement.postId, measurement]))

  const nodes: KnowledgeGraphNode[] = [
    ...state.workingContent.filter((resource) => referenceIds.has(resource.id)).map((resource) => ({
      id: `reference:${resource.id}`, entityId: resource.id, kind: 'reference' as const, label: resource.authorLabel,
      eyebrow: `${resource.format} reference`, detail: resource.hookPattern || resource.mechanism || 'Source evidence', value: resource.visibleImpressions,
    })),
    ...patterns.map((pattern) => {
      const performance = patternPerformance(pattern, state)
      return { id: `pattern:${pattern.id}`, entityId: pattern.id, kind: 'pattern' as const, label: pattern.title, eyebrow: pattern.status || (pattern.origin === 'derived' ? 'derived pattern' : 'human connection'), detail: `${performance.referenceCount} sources · ${performance.contentCount} posts`, value: performance.generatedImpressions }
    }),
    ...state.contentPieces.filter((piece) => postIds.has(piece.id)).map((piece) => {
      const measurement = latestByPost.get(piece.id)
      return { id: `post:${piece.id}`, entityId: piece.id, kind: 'post' as const, label: piece.title, eyebrow: piece.publishedAt ? 'published post' : piece.approvalStatus === 'approved' ? 'ready post' : 'draft post', detail: state.icps.find((icp) => icp.id === piece.icpId)?.name || piece.format, value: measurement?.impressions ?? null }
    }),
    ...state.contentPieces.filter((piece) => postIds.has(piece.id) && latestByPost.has(piece.id)).map((piece) => {
      const measurement = latestByPost.get(piece.id)!
      return { id: `result:${piece.id}`, entityId: piece.id, kind: 'result' as const, label: `${(measurement.impressions ?? 0).toLocaleString()} impressions`, eyebrow: `${measurement.checkpoint} result`, detail: `${(measurement.saves ?? 0).toLocaleString()} saves · ${(measurement.followersGainedFromContent ?? 0).toLocaleString()} follows`, value: measurement.impressions }
    }),
    { id: 'memory:dystopia', entityId: 'dystopia', kind: 'memory' as const, label: 'Dystopia / Obsidian', eyebrow: 'canonical memory', detail: state.vaultSync.folderName ? `${state.vaultSync.folderName} connected` : 'Folder connection ready', value: patterns.length },
  ]

  const edges: KnowledgeGraphEdge[] = []
  patterns.forEach((pattern) => {
    pattern.resourceIds.filter((id) => referenceIds.has(id)).forEach((resourceId) => edges.push({ id: `evidence:${resourceId}:${pattern.id}`, source: `reference:${resourceId}`, target: `pattern:${pattern.id}`, kind: 'evidence', label: 'supports' }))
    const connectedPosts = unique([...pattern.contentPieceIds, ...state.contentPieces.filter((piece) => piece.patternIds?.includes(pattern.id)).map((piece) => piece.id)])
    connectedPosts.filter((id) => postIds.has(id)).forEach((postId) => edges.push({ id: `applied:${pattern.id}:${postId}`, source: `pattern:${pattern.id}`, target: `post:${postId}`, kind: 'applied', label: 'shaped' }))
  })
  state.contentPieces.filter((piece) => postIds.has(piece.id) && latestByPost.has(piece.id)).forEach((piece) => {
    const measurement = latestByPost.get(piece.id)!
    edges.push({ id: `measured:${piece.id}`, source: `post:${piece.id}`, target: `result:${piece.id}`, kind: 'measured', label: 'measured' })
    const syncedAt = state.vaultSync.lastSyncedAt
    if (syncedAt && new Date(measurement.capturedAt).getTime() <= new Date(syncedAt).getTime()) edges.push({ id: `remembered:${piece.id}`, source: `result:${piece.id}`, target: 'memory:dystopia', kind: 'remembered', label: 'retained' })
  })

  return { nodes, edges, patterns: patterns.filter((pattern) => patternIds.has(pattern.id)) }
}

export const connectedNodeIds = (graph: ReturnType<typeof buildKnowledgeGraph>, nodeId: string) => {
  const ids = new Set([nodeId])
  const selected = graph.nodes.find((node) => node.id === nodeId)
  if (!selected) return ids
  const incoming = (target: string, kind?: KnowledgeGraphEdgeKind) => graph.edges.filter((edge) => edge.target === target && (!kind || edge.kind === kind))
  const outgoing = (source: string, kind?: KnowledgeGraphEdgeKind) => graph.edges.filter((edge) => edge.source === source && (!kind || edge.kind === kind))
  const retainPost = (postId: string) => {
    ids.add(postId)
    outgoing(postId, 'measured').forEach((edge) => {
      ids.add(edge.target)
      outgoing(edge.target, 'remembered').forEach((memoryEdge) => ids.add(memoryEdge.target))
    })
  }
  const retainPattern = (patternId: string, includeAllPosts: boolean) => {
    ids.add(patternId)
    incoming(patternId, 'evidence').forEach((edge) => ids.add(edge.source))
    if (includeAllPosts) outgoing(patternId, 'applied').forEach((edge) => retainPost(edge.target))
  }

  if (selected.kind === 'pattern') retainPattern(nodeId, true)
  if (selected.kind === 'reference') outgoing(nodeId, 'evidence').forEach((edge) => retainPattern(edge.target, true))
  if (selected.kind === 'post') {
    incoming(nodeId, 'applied').forEach((edge) => retainPattern(edge.source, false))
    retainPost(nodeId)
  }
  if (selected.kind === 'result') {
    incoming(nodeId, 'measured').forEach((edge) => {
      retainPost(edge.source)
      incoming(edge.source, 'applied').forEach((patternEdge) => retainPattern(patternEdge.source, false))
    })
    outgoing(nodeId, 'remembered').forEach((edge) => ids.add(edge.target))
  }
  if (selected.kind === 'memory') graph.nodes.forEach((node) => ids.add(node.id))
  return ids
}
