import type { AppState, Confidence, ContentPiece, FunnelStage, HumanizationProposal, KnowledgeItem, RetentionAnchor, RetentionAudit, WorkingContentExample } from './types'

export type HookMechanism = 'reversal' | 'costly_mistake' | 'specific_observation' | 'open_loop' | 'operator_rule' | 'proof_first'
export type CtaIntent = 'conversation' | 'save_send' | 'proof_inspection' | 'qualified_reply' | 'none'

export interface HookOption {
  id: string
  mechanism: HookMechanism
  text: string
  retentionBridge: string
  sourceBasis: string[]
  risk: string
}

export interface CtaOption {
  id: string
  intent: CtaIntent
  text: string
  expectedResponse: string
  friction: 'none' | 'low' | 'medium' | 'high'
}

export interface ValueAssessment {
  score: number
  rawTotal: number
  normalizedTotal: number
  methodology: 'legacy_heuristic'
  provisional: true
  authoritative: false
  ready: boolean
  components: { sourceIntegrity: number; livedDetail: number; proof: number; mechanism: number; readerUtility: number; specificity: number; claimSafety: number }
  blockers: string[]
}

export interface HumanityAssessment {
  score: number
  methodology: 'legacy_heuristic'
  provisional: true
  authoritative: false
  aiTells: string[]
  preservedStrengths: string[]
  instructions: string[]
}

const clip = (value: string, length = 90) => value.replace(/\s+/g, ' ').trim().slice(0, length).replace(/[,:;\s]+$/, '')
const topicFrom = (reference: WorkingContentExample) => clip(reference.topics?.[0] || reference.hookPattern || reference.mechanism || reference.valueDelivered || 'the system', 55)
const sourceKernel = (sources: KnowledgeItem[]) => clip(sources.map((source) => source.body).find(Boolean) || sources[0]?.title || 'Vedant source', 110)

export const buildContentRewardMap = (state: AppState) => {
  const referencesWithSignals = state.workingContent.filter((item) => item.label === 'real' && (item.hookPattern || item.mechanism || item.whyItWorks))
  const referenceSignals = referencesWithSignals.slice(0, 8).map((item) => ({
    id: item.id,
    source: item.authorLabel,
    mechanism: item.mechanism || item.reusablePattern || item.hookPattern,
    hook: item.hookPattern,
    format: item.format,
    observedResponse: {
      impressions: item.visibleImpressions,
      reactions: item.visibleReactions,
      comments: item.visibleComments,
      saves: item.visibleSaves ?? null,
    },
    confidence: item.confidence,
    boundary: item.visibleImpressions === null ? 'Mechanism evidence only; distribution outcome unknown.' : 'Public/reference outcome; not normalized to the author baseline.',
  }))
  const eligibleSnapshots = state.measurements.filter((item) => item.impressions !== null && state.contentPieces.find((post) => post.id === item.postId)?.label === 'real')
  const latestByPost = new Map<string, (typeof eligibleSnapshots)[number]>()
  eligibleSnapshots.slice().sort((a, b) => a.capturedAt.localeCompare(b.capturedAt)).forEach((snapshot) => latestByPost.set(snapshot.postId, snapshot))
  const measured = [...latestByPost.values()]
  return {
    platform: {
      verified: [
        'LinkedIn says newer Feed models understand post topics and how member interests change over time.',
        'LinkedIn says content that appears AI-generated and lacks clear perspective is less likely to spread beyond the author’s immediate network.',
        'LinkedIn says it is reducing recycled, generic and click-driven posts plus automated or inauthentic engagement.',
        'Semantic member–author–post fit influences retrieval.',
        'The disclosed recommender predicts click, long dwell, reaction, comment and share behavior.',
        'Recency, affinity, popularity and interaction history are part of the disclosed context.',
      ],
      hypotheses: [
        'A strong hook matters only if the next lines earn long dwell instead of an immediate skip.',
        'Native proof assets may improve comprehension and dwell when the asset carries real information.',
        'Substantive comments, saves and sends are stronger value evidence than reactions alone.',
      ],
      boundary: '360Brew is a withdrawn arXiv report describing a research pre-production model. It is not confirmed as the model powering LinkedIn’s live Feed, and no exact weights or universal winning format are public.',
    },
    referenceSignals,
    accountSignals: {
      snapshotCount: eligibleSnapshots.length,
      sampleSize: measured.length,
      measuredPostCount: new Set(measured.map((item) => item.postId)).size,
      status: measured.length ? 'observed' as const : 'missing' as const,
      caveat: measured.length ? 'account-local observations only. Compare cohorts; do not claim causality.' : 'No account-local outcome history yet. Repair analytics before selecting format winners.',
    },
  }
}

export const generateHookOptions = ({ reference, sources, promisedValue }: { reference: WorkingContentExample; sources: KnowledgeItem[]; promisedValue: string }): HookOption[] => {
  const topic = topicFrom(reference)
  const kernel = sourceKernel(sources)
  const sourceBasis = [reference.id, ...sources.map((source) => source.id)]
  const useful = clip(promisedValue, 72)
  const firstPersonOwned = sources.some((source) => /\b(I|I’m|I've|I’ve|my|me)\b/i.test(source.body))
  const explicitRule = sources.some((source) => source.kind === 'voice_principle' || /\b(my rule|I (?:never|always|won't|will not))\b/i.test(source.body))
  return [
    { id: 'reversal', mechanism: 'reversal', text: `Most people treat ${topic} as a content problem. The failure starts one layer earlier.`, retentionBridge: firstPersonOwned ? `I only saw it after this happened: ${kernel}` : `The source-supported consequence is: ${kernel}`, sourceBasis, risk: 'Remove the reversal if the source does not prove the second sentence.' },
    { id: 'costly-mistake', mechanism: 'costly_mistake', text: firstPersonOwned ? `I got ${topic} wrong before I understood the system underneath it.` : `The costly mistake in ${topic} starts before the visible failure.`, retentionBridge: firstPersonOwned ? `The mistake was specific: ${kernel}` : `The attached source points to the failure: ${kernel}`, sourceBasis, risk: firstPersonOwned ? 'Keep the incident faithful to the supplied first-person source.' : 'No first-person scar is supplied; do not rewrite this as lived experience.' },
    { id: 'observation', mechanism: 'specific_observation', text: `${kernel}`, retentionBridge: firstPersonOwned ? `That detail changes how I think about ${topic}.` : `That detail changes the operating decision around ${topic}.`, sourceBasis, risk: 'Keep the source sentence accurate; add context if the excerpt is ambiguous.' },
    { id: 'open-loop', mechanism: 'open_loop', text: `${topic} looked healthy until one check exposed the part that was lying.`, retentionBridge: `The check was simple enough to miss: ${useful}`, sourceBasis, risk: 'The open loop must close within the next three lines.' },
    { id: 'operator-rule', mechanism: 'operator_rule', text: explicitRule ? `My rule for ${topic}: if the proof is not inspectable, the claim is not ready.` : `A defensible operator rule for ${topic}: no inspectable proof, no finished claim.`, retentionBridge: `${kernel} is the source that must justify the rule.`, sourceBasis, risk: explicitRule ? 'Keep the rule faithful to the supplied voice source.' : 'Do not convert this into “my rule” until Vedant explicitly owns it.' },
    { id: 'proof-first', mechanism: 'proof_first', text: `Here is the part of ${topic} that can be inspected before the opinion.`, retentionBridge: `${kernel}`, sourceBasis, risk: 'A real artifact, trace, screenshot or receipt must follow.' },
  ]
}

export const buildCtaOptions = (stage: FunnelStage, promisedValue: string): CtaOption[] => {
  const value = clip(promisedValue, 75)
  return [
    { id: 'conversation', intent: 'conversation', text: 'Where does this break first in your workflow?', expectedResponse: 'Specific operator experiences and objections', friction: 'low' },
    { id: 'save-send', intent: 'save_send', text: `Save this if you need ${value.toLowerCase()} before the next run.`, expectedResponse: 'Saves and sends from readers with an active use case', friction: 'low' },
    { id: 'proof', intent: 'proof_inspection', text: 'Inspect the artifact. If the mechanism does not hold up, ignore the claim.', expectedResponse: 'Artifact opens, repository visits and evidence-based replies', friction: 'medium' },
    { id: 'qualified', intent: 'qualified_reply', text: stage === 'bofu' ? 'If this is already failing in your operation, send me the workflow and the constraint.' : 'If you have seen the same failure, reply with the exact constraint rather than “agree.”', expectedResponse: 'Qualified problem disclosures instead of generic engagement', friction: 'high' },
    { id: 'none', intent: 'none', text: '', expectedResponse: 'No prompted response; useful when the conclusion should land without an ask', friction: 'none' },
  ]
}

export const assessValue = ({ sources, reference, promisedValue, draft }: { sources: KnowledgeItem[]; reference: WorkingContentExample | undefined; promisedValue: string; draft: string }): ValueAssessment => {
  const sourceIntegrity = sources.length && reference ? 15 : sources.length || reference ? 8 : 0
  const livedDetail = /\b(I|we|my|our)\b/i.test(draft) && (/\b\d+[\d,.%]*\b/.test(draft) || /\b(last|when|after|before|during|week|month|year|repository|customer|team)\b/i.test(draft)) ? 20 : 0
  const proof = sources.some((source) => source.kind === 'proof' && source.proofStatus === 'verified') ? 20 : 0
  const mechanism = /\b(because|sequence|step|check|gate|input|output|before|after|if|then|stopped|caught)\b/i.test(draft) ? 15 : 0
  const readerUtility = promisedValue.trim().length >= 35 ? 15 : promisedValue.trim().length >= 15 ? 7 : 0
  const specificity = /\b\d+[\d,.%]*\b/.test(draft) || /\b(exact|five-step|three-step|field|file|repository|URL|API|metric)\b/i.test(draft) ? 15 : 0
  const claimSafety = !/\b(always|guaranteed|everyone|never fails|viral|the algorithm rewards)\b/i.test(draft) ? 10 : 0
  const components = { sourceIntegrity, livedDetail, proof, mechanism, readerUtility, specificity, claimSafety }
  const rawTotal = Object.values(components).reduce((sum, value) => sum + value, 0)
  const score = Math.min(100, rawTotal)
  const blockers = [
    !sources.length && 'Attach an explicit Vedant thought, story, correction or proof.',
    !reference && 'Attach the market/reference mechanism being transformed.',
    livedDetail === 0 && 'Add one lived detail, decision, number, constraint or concrete incident.',
    proof === 0 && 'Add inspectable proof or clearly label the post as an unverified opinion.',
    mechanism === 0 && 'Explain how the result happens; a conclusion alone is not value.',
    readerUtility === 0 && 'Define what the reader can understand, decide or do afterward.',
    claimSafety === 0 && 'Remove universal or algorithm-certainty claims.',
  ].filter(Boolean) as string[]
  return { score, rawTotal, normalizedTotal: score, methodology: 'legacy_heuristic', provisional: true, authoritative: false, ready: score >= 70 && blockers.length === 0, components, blockers }
}

const TELL_PATTERNS: Array<[RegExp, string]> = [
  [/\b(in today['’]s|rapidly evolving|landscape|game[- ]changer|delve|pivotal|crucial|unlock|revolutionize)\b/i, 'stock AI vocabulary'],
  [/\bit is important to note\b/i, 'filler signposting'],
  [/\bnot just\b[\s\S]{0,80}\bbut\b/i, 'negative parallelism'],
  [/—/g, 'em-dash dependence'],
  [/\b(here are|three key|key takeaways|let’s dive|what do you think)\b/i, 'template scaffolding'],
  [/\badditionally|moreover|furthermore|ultimately\b/i, 'over-smoothed transition'],
  [/\bIn conclusion\b/i, 'generic conclusion'],
]

export const assessHumanity = (text: string): HumanityAssessment => {
  const aiTells = TELL_PATTERNS.filter(([pattern]) => pattern.test(text)).map(([, label]) => label)
  const preservedStrengths: string[] = []
  if (/\b(I|my|we|our)\b/.test(text)) preservedStrengths.push('first-person ownership')
  if (/\b\d+[\d,.%]*\b/.test(text)) preservedStrengths.push('specific numbers')
  if (/\b(because|when|after|before|if|then)\b/i.test(text)) preservedStrengths.push('causal mechanism')
  if (/\b(repository|receipt|trace|screenshot|customer|file|API|test)\b/i.test(text)) preservedStrengths.push('concrete nouns')
  const lineLengths = text.split(/\n+/).map((line) => line.trim().length).filter(Boolean)
  if (new Set(lineLengths).size >= Math.min(3, lineLengths.length)) preservedStrengths.push('varied rhythm')
  const genericPenalty = aiTells.length * 11
  const densityBonus = Math.min(32, preservedStrengths.length * 8)
  const score = Math.max(0, Math.min(100, 58 + densityBonus - genericPenalty))
  const instructions = [
    aiTells.length && `Remove: ${[...new Set(aiTells)].join(', ')}.`,
    !preservedStrengths.includes('first-person ownership') && 'Add the real person who made the decision or observed the result.',
    !preservedStrengths.includes('concrete nouns') && 'Replace abstract claims with the actual artifact, constraint, object or event.',
    !preservedStrengths.includes('causal mechanism') && 'Add the because: what changed the outcome and why?',
    'Keep the strongest hook and information density; humanization must not soften the point into generic warmth.',
  ].filter(Boolean) as string[]
  return { score, methodology: 'legacy_heuristic', provisional: true, authoritative: false, aiTells: [...new Set(aiTells)], preservedStrengths, instructions }
}

export const humanizePreservingRetention = (text: string): { text: string; changes: string[]; preservedOpening: boolean } => {
  const opening = text.split(/\n\n+/)[0]?.trim() ?? ''
  const changes: string[] = []
  let next = text
  const replacements: Array<[RegExp, string, string]> = [
    [/\bIn today['’]s rapidly evolving landscape,?\s*/gi, '', 'removed stock scene-setting'],
    [/\bit is important to note that\s*/gi, '', 'removed filler signposting'],
    [/\bthis is not just ([^.!?—]+)[—-]+it is a game[- ]changer\.?/gi, 'this is $1.', 'replaced inflated contrast with the actual claim'],
    [/\bgame[- ]changer\b/gi, 'material change', 'removed promotional language'],
    [/\bHere are (?:three|\d+) key insights\.?\s*/gi, '', 'removed template scaffolding'],
    [/\bAdditionally,?\s*/gi, '', 'removed over-smoothed transition'],
    [/\bIn conclusion,?\s*/gi, '', 'removed generic conclusion'],
    [/—/g, ', ', 'reduced em-dash dependence'],
  ]
  replacements.forEach(([pattern, replacement, label]) => {
    if (pattern.test(next)) {
      next = next.replace(pattern, replacement)
      changes.push(label)
    }
  })
  next = next.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/\s+([,.!?])/g, '$1').trim()
  return { text: next, changes: [...new Set(changes)], preservedOpening: next.split(/\n\n+/)[0]?.trim() === opening }
}

const unique = <T,>(values: T[]) => [...new Set(values)]

export const buildRetentionAnchors = (piece: ContentPiece, state: AppState): RetentionAnchor[] => {
  const sourceIds = new Set(piece.sourceMaterialIds)
  const anchors: RetentionAnchor[] = []
  const add = (kind: RetentionAnchor['kind'], text: string | null | undefined, sourceId: string | null, required = true) => {
    const value = text?.trim()
    if (value) anchors.push({ id: `${kind}-${anchors.length}`, kind, text: value, sourceId, required })
  }
  add('hook', piece.hookText || piece.finalCopy.split(/\n\n+/)[0], null)
  piece.claimChecks.filter((claim) => claim.verified && piece.finalCopy.includes(claim.claim)).forEach((claim) => add('claim', claim.claim, claim.id))
  state.knowledge.filter((source) => sourceIds.has(source.id) && source.kind === 'proof' && source.proofStatus === 'verified' && piece.finalCopy.includes(source.title)).forEach((source) => add('proof', source.title, source.id))
  unique(piece.finalCopy.match(/\b\d+[\d,.%]*\b/g) ?? []).forEach((number) => add('number', number, null))
  add('promised_value', piece.distributionGoal, null, Boolean(piece.distributionGoal && piece.finalCopy.includes(piece.distributionGoal)))
  add('cta', piece.ctaText, null)
  return anchors
}

export const auditRetention = (before: string, after: string, anchors: RetentionAnchor[]): RetentionAudit => {
  const missingAnchorIds = anchors.filter((anchor) => anchor.required && !after.includes(anchor.text)).map((anchor) => anchor.id)
  const beforeNumbers = unique(before.match(/\b\d+[\d,.%]*\b/g) ?? [])
  const afterNumbers = new Set(after.match(/\b\d+[\d,.%]*\b/g) ?? [])
  const changedNumbers = beforeNumbers.filter((number) => !afterNumbers.has(number)).map((number) => ({ before: number, after: null }))
  return { passed: missingAnchorIds.length === 0 && changedNumbers.length === 0, missingAnchorIds, changedNumbers }
}

export const proposeHumanization = (piece: ContentPiece, state: AppState): HumanizationProposal => {
  const input = piece.finalCopy.trim() || piece.draft
  const result = humanizePreservingRetention(input)
  return {
    input,
    output: result.text,
    changes: result.changes,
    beforeScore: assessHumanity(input).score,
    afterScore: assessHumanity(result.text).score,
    retention: auditRetention(input, result.text, buildRetentionAnchors({ ...piece, finalCopy: input }, state)),
    provider: 'deterministic_local',
  }
}

export const applyHumanization = (piece: ContentPiece, proposal: HumanizationProposal): ContentPiece => {
  if (!proposal.retention.passed) throw new Error('Humanization failed the retention audit and cannot be applied.')
  if ((piece.finalCopy.trim() || piece.draft) !== proposal.input) throw new Error('Humanization proposal is stale; regenerate it from the current copy.')
  const humanity = assessHumanity(proposal.output)
  return { ...piece, finalCopy: proposal.output, humanizationProposal: proposal, humanityScore: humanity.score, humanityTells: humanity.aiTells }
}

export const classifyComment = (text: string): { reactionType: 'asks' | 'requests_artifact' | 'shares_experience' | 'disagrees' | 'agrees' | 'unknown'; confidence: Confidence; evidence: string } => {
  const value = text.trim()
  if (/\b(share|send|link|template|checklist|repo|repository|artifact)\b/i.test(value) && /\?|\b(can|could|where|please)\b/i.test(value)) return { reactionType: 'requests_artifact', confidence: 'high', evidence: 'Explicit request for a reusable asset.' }
  if (/\b(I|we|our|my)\b/i.test(value) && /\b(hit|saw|had|built|tried|failed|worked|month|week|year)\b/i.test(value)) return { reactionType: 'shares_experience', confidence: 'medium', evidence: 'First-person experience language.' }
  if (/\b(disagree|not true|wrong|don['’]t agree|bottleneck|however)\b/i.test(value)) return { reactionType: 'disagrees', confidence: 'medium', evidence: 'Explicit disagreement or competing mechanism.' }
  if (/\?/.test(value)) return { reactionType: 'asks', confidence: 'medium', evidence: 'Contains a direct question.' }
  if (/\b(agree|exactly|this worked|yes)\b/i.test(value)) return { reactionType: 'agrees', confidence: 'low', evidence: 'Agreement language without deeper context.' }
  return { reactionType: 'unknown', confidence: 'low', evidence: 'Insufficient language for a reliable classification.' }
}
