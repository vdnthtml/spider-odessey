import type { AppState, ContentFormat, ContentPiece, KnowledgeItem, Measurement, WorkingContentExample } from './types'
import { sumKnown } from './metrics'

export const ALGORITHM_OPERATING_MODEL = {
  verifiedSignals: [
    'Semantic relevance between a professional idea, the member, and the member’s interaction history.',
    'Consumption signals including skip, click, long dwell, and return behavior.',
    'Active engagement including substantive comments, saves, sends, reactions, and reposts.',
    'Fresh interaction, affinity, and content updates used by near-real-time recommendation systems.',
  ],
  boundary: 'LinkedIn disclosed semantic retrieval and transformer-based sequential ranking. 360Brew powering the live feed is not confirmed, exact signal weights are undisclosed, and format winners remain account-specific hypotheses.',
  operatingRule: 'Create one specific professional idea for one explicit audience, earn useful consumption or interaction, then separate delivery, resonance, and audience quality in the result.',
} as const

const OBJECTIVE_BY_FORMAT: Record<ContentFormat, { primarySignal: string; secondarySignal: string; rationale: string }> = {
  text: {
    primarySignal: 'long dwell + substantive comments + saves',
    secondarySignal: 'profile views + content-attributed follows',
    rationale: 'Mechanism-led text should make one professional idea easy to understand and worth discussing or retaining.',
  },
  image: {
    primarySignal: 'long dwell + saves + sends',
    secondarySignal: 'profile views + content-attributed follows',
    rationale: 'An inspectable artifact can stop the scroll, make the claim concrete, and create retention or redistribution intent.',
  },
  document: {
    primarySignal: 'long dwell + saves + sends',
    secondarySignal: 'profile views + 72h/24h tail',
    rationale: 'A useful native document should reward deep consumption and repeated use rather than shallow reactions.',
  },
  video: {
    primarySignal: 'watch time + qualified viewers',
    secondarySignal: 'profile views + content-attributed follows',
    rationale: 'Video should be judged by retained viewing and qualified movement, not plays alone.',
  },
  poll: {
    primarySignal: 'qualified participation + substantive comments',
    secondarySignal: 'profile views + content-attributed follows',
    rationale: 'A poll is useful only when the professional question produces interpretable audience evidence rather than engagement bait.',
  },
  link: {
    primarySignal: 'qualified clicks + long dwell',
    secondarySignal: 'profile views + content-attributed follows',
    rationale: 'A link post must justify leaving the feed and should be judged by qualified downstream action.',
  },
  article: {
    primarySignal: 'long dwell + saves + qualified clicks',
    secondarySignal: 'profile views + content-attributed follows',
    rationale: 'Long-form content should create deep professional utility and a measurable reason to return.',
  },
}

const latestMeasurements = (measurements: Measurement[]) => {
  const latest = new Map<string, Measurement>()
  measurements.slice().sort((a, b) => a.capturedAt.localeCompare(b.capturedAt)).forEach((measurement) => latest.set(measurement.postId, measurement))
  return [...latest.values()]
}

export const buildContentValuePath = (state: AppState, piece: ContentPiece) => {
  const vedantSources = state.knowledge.filter((item) => piece.sourceMaterialIds.includes(item.id))
  const referenceSources = state.workingContent.filter((item) => piece.sourceMaterialIds.includes(item.id))
  const patterns = state.contentPatterns.filter((item) => piece.patternIds?.includes(item.id))
  const persona = state.personas.find((item) => item.id === piece.personaId)
  const icp = state.icps.find((item) => item.id === piece.icpId)
  const value = state.valuePropositions.find((item) => item.id === piece.valuePropositionId)
  const experiment = state.experiments.find((item) => item.contentPieceId === piece.id)
  const latestMeasurement = latestMeasurements(state.measurements).find((item) => item.postId === piece.id) ?? null
  const verifiedFirstPartyEvidence = vedantSources.some((item) => item.proofStatus === 'verified' && (item.kind === 'proof' || item.kind === 'claim_allowed'))
  const hasVedantSource = vedantSources.some((item) => ['raw_thought', 'proof', 'voice_principle', 'feedback_decision', 'claim_allowed'].includes(item.kind))
  const hasEvidence = referenceSources.length > 0 || verifiedFirstPartyEvidence
  const hasDemoSources = state.workspaceMode === 'real' && [...vedantSources, ...referenceSources].some((item) => item.label === 'demo')
  const sourceReady = hasVedantSource && hasEvidence && !hasDemoSources
  const algorithmObjective = OBJECTIVE_BY_FORMAT[piece.format]
  const semanticMatch = `${persona?.name ?? 'Persona missing'} → ${icp?.name ?? 'ICP missing'} → ${value?.name ?? 'Value missing'}`
  const measurementContract = experiment?.successThreshold || `Compare ${algorithmObjective.primarySignal} with ${algorithmObjective.secondarySignal}; retain delivery, resonance, and ICP quality separately.`

  let nextAction = 'Ready for human review and approval.'
  if (hasDemoSources) nextAction = 'Replace DEMO sources with real Vedant material and real references.'
  else if (!hasVedantSource) nextAction = 'Attach an explicit Vedant thought, proof, or decision.'
  else if (!hasEvidence) nextAction = 'Attach external evidence or a verified first-party proof record.'
  else if (!piece.icpId || !piece.valuePropositionId) nextAction = 'Choose the audience and promised value.'
  else if (!piece.finalCopy.trim()) nextAction = 'Write and human-edit the final copy.'
  else if (piece.claimChecks.some((claim) => !claim.verified)) nextAction = 'Verify or remove every proof-gated claim.'
  else if (!piece.publishedAt && piece.approvalStatus !== 'approved') nextAction = 'Complete human approval.'
  else if (!piece.publishedAt) nextAction = 'Publish manually on LinkedIn and click Posted.'
  else if (!latestMeasurement) nextAction = 'Wait for approved analytics access; do not fabricate results.'
  else nextAction = 'Read delivery, resonance, and ICP quality; record the experiment decision.'

  return {
    piece,
    vedantSources,
    referenceSources,
    patterns,
    persona,
    icp,
    value,
    experiment,
    latestMeasurement,
    hasVedantSource,
    hasEvidence,
    hasDemoSources,
    sourceReady,
    semanticMatch,
    algorithmObjective,
    measurementContract,
    nextAction,
  }
}

export interface ValuePathStep {
  id: 'algorithm' | 'vedant' | 'evidence' | 'value' | 'ship' | 'learn'
  label: string
  detail: string
  count: number
  complete: boolean
  to: string
}

export const buildSystemValuePath = (state: AppState) => {
  const paths = state.contentPieces.map((piece) => buildContentValuePath(state, piece))
  const realKnowledge = state.knowledge.filter((item) => item.label === 'real')
  const evidenceConnected = paths.filter((path) => path.hasEvidence).length
  const valued = paths.filter((path) => path.icp && path.value).length
  const shipped = state.contentPieces.filter((piece) => piece.publishedAt).length
  const learned = state.experiments.filter((item) => item.decision !== 'undecided' || item.stage === 'concluded').length
  const steps: ValuePathStep[] = [
    { id: 'algorithm', label: 'Understand the feed', detail: 'Semantic match, useful consumption, active engagement, freshness—without invented weights.', count: ALGORITHM_OPERATING_MODEL.verifiedSignals.length, complete: true, to: '/content' },
    { id: 'vedant', label: 'Capture Vedant', detail: 'Explicit thoughts, proof, scars, voice, and decisions. Never inferred.', count: realKnowledge.length, complete: realKnowledge.length > 0, to: '/knowledge' },
    { id: 'evidence', label: 'Connect evidence', detail: 'Reference mechanisms and verified first-party proof become a source ledger.', count: evidenceConnected, complete: evidenceConnected > 0, to: '/working-content' },
    { id: 'value', label: 'Choose audience + value', detail: 'Every post names the ICP and the useful promise before drafting.', count: valued, complete: valued > 0, to: '/audience' },
    { id: 'ship', label: 'Human ships', detail: 'Vedant edits, approves, publishes manually, and clicks Posted once.', count: shipped, complete: shipped > 0, to: '/content' },
    { id: 'learn', label: 'Learn and compound', detail: 'Delivery, resonance, and audience quality change the next experiment.', count: learned, complete: learned > 0, to: '/performance' },
  ]

  let nextAction = { label: 'Open the next incomplete value path', detail: 'Complete the first missing connection before creating more volume.', to: '/content' }
  if (state.goal.startingFollowerCount === null || state.goal.currentFollowerCount === null) nextAction = { label: 'Enter the real follower baseline', detail: 'Without the baseline, the 10K target cannot be measured honestly.', to: '/settings' }
  else if (!realKnowledge.length) nextAction = { label: 'Capture the first real Vedant source', detail: 'Paste one actual thought, proof, scar, or decision before generating content.', to: '/knowledge' }
  else {
    const incomplete = paths.find((path) => !path.sourceReady || !path.icp || !path.value || !path.piece.finalCopy.trim())
    if (incomplete) nextAction = { label: incomplete.nextAction, detail: incomplete.piece.title, to: `/content?post=${incomplete.piece.id}` }
    else {
      const ready = state.contentPieces.find((piece) => piece.approvalStatus === 'approved' && !piece.publishedAt)
      if (ready) nextAction = { label: 'Publish the next approved post', detail: ready.title, to: `/content?post=${ready.id}` }
      else if (shipped && !learned) nextAction = { label: 'Convert results into a decision', detail: 'Separate algorithm delivery, audience resonance, and ICP quality.', to: '/performance' }
    }
  }
  return { steps, nextAction }
}

interface LearningWinner {
  label: string
  value: number | null
  sampleSize: number
  caveat: string
}

const winnerBy = <T>(items: T[], keyFor: (item: T) => string, valueFor: (item: T) => number | null): LearningWinner => {
  const groups = new Map<string, number[]>()
  items.forEach((item) => {
    const value = valueFor(item)
    if (value === null || !Number.isFinite(value)) return
    const key = keyFor(item)
    groups.set(key, [...(groups.get(key) ?? []), value])
  })
  const ranked = [...groups.entries()].map(([label, values]) => ({ label, value: values.reduce((sum, value) => sum + value, 0) / values.length, sampleSize: values.length })).sort((a, b) => b.value - a.value)
  const winner = ranked[0]
  if (!winner) return { label: 'Not enough verified data', value: null, sampleSize: 0, caveat: 'No causal claim is possible.' }
  return { ...winner, caveat: winner.sampleSize < 3 ? `n=${winner.sampleSize}; directional only, not a winner claim.` : `n=${winner.sampleSize}; directional observational evidence, not causal.` }
}

export const buildPerformanceLearning = (state: AppState) => {
  const environmentClass = state.workspaceMode
  const scopedPieces = state.contentPieces.filter((piece) => (piece.environmentClass ?? piece.label) === environmentClass)
  const latest = latestMeasurements(state.measurements.filter((measurement) => measurement.environmentClass === environmentClass))
  const pieceFor = (measurement: Measurement) => scopedPieces.find((piece) => piece.id === measurement.postId)

  const rate = (numerator: number | null, denominator: number | null) => denominator && numerator !== null ? numerator / denominator : null
  const delivery = winnerBy(latest, (item) => pieceFor(item)?.format ?? 'Unknown format', (item) => item.impressions)
  const resonance = winnerBy(latest, (item) => pieceFor(item)?.format ?? 'Unknown format', (item) => rate(sumKnown([item.comments, item.saves, item.sends, item.reposts]), item.impressions))
  const audienceQuality = winnerBy(latest, (item) => state.icps.find((icp) => (icp.environmentClass ?? icp.label) === environmentClass && icp.id === pieceFor(item)?.icpId)?.name ?? 'Unknown ICP', (item) => rate(sumKnown([item.profileViewsFromContent, item.followersGainedFromContent]), item.impressions))
  return {
    delivery,
    resonance,
    audienceQuality,
    conclusion: `Current account data suggests “${delivery.label}” leads delivery, “${resonance.label}” leads useful resonance, and “${audienceQuality.label}” leads qualified movement. This does not prove a universal LinkedIn preference; use it to choose the next controlled experiment.`,
  }
}

export type { KnowledgeItem, WorkingContentExample }
