import type { AppState, CandidateArchetype, CandidateBatch, ChampionScoreBreakdown, ContentFormat, ContentPiece, FunnelStage, Measurement } from './types'
import { assessHumanity, assessValue, buildCtaOptions, generateHookOptions } from './contentJudgment'
import { isKnowledgeSourceApproved, isKnowledgeSourceContentEligible, knowledgeSourceDigest } from './sourceApproval'
import { claimGroundingBlockers } from './claimGrounding'

export const ARCHETYPES: CandidateArchetype[] = ['framework', 'artifact_proof', 'contrarian_mechanism', 'first_person_scar', 'market_teardown', 'prediction', 'operator_rule', 'identity_belief', 'before_after', 'evidence_invitation']
const PERSPECTIVES = ['contrarian', 'first_person', 'builder', 'teacher', 'market_observer', 'operator'] as const
const DELIVERY_STYLES = ['compressed_text', 'story', 'artifact_caption', 'document_outline', 'teardown', 'direct_argument'] as const

const ARCHETYPE_CONFIG: Record<CandidateArchetype, { format: ContentFormat; score: number; hook: (topic: string) => string; bridge: string }> = {
  contrarian_mechanism: { format: 'text', score: 9, hook: (topic) => `The obvious advice about ${topic} is incomplete.`, bridge: 'The mechanism matters more than the slogan.' },
  first_person_scar: { format: 'text', score: 8, hook: () => 'I learned this after getting the decision wrong.', bridge: 'This is the correction I now use.' },
  artifact_proof: { format: 'image', score: 10, hook: () => 'Here is the artifact before the explanation.', bridge: 'Inspect the system, then judge the claim.' },
  framework: { format: 'document', score: 8, hook: (topic) => `A practical way to reason about ${topic}:`, bridge: 'Use the sequence, not a bag of tactics.' },
  market_teardown: { format: 'image', score: 7, hook: () => 'This reference worked for a reason most people will copy incorrectly.', bridge: 'Borrow the mechanism. Do not clone the wording.' },
  prediction: { format: 'text', score: 6, hook: (topic) => `${topic} is about to become a systems problem, not a content problem.`, bridge: 'The shift is visible in the operating constraints.' },
  operator_rule: { format: 'text', score: 9, hook: () => 'An operator rule I refuse to break:', bridge: 'A rule is useful only when it changes a decision.' },
  identity_belief: { format: 'text', score: 7, hook: () => 'The kind of operator I want to become does this differently.', bridge: 'This is not a growth trick. It is an identity decision.' },
  before_after: { format: 'document', score: 8, hook: () => 'Before: motion without memory. After: every result changes the next move.', bridge: 'The difference is the feedback architecture.' },
  evidence_invitation: { format: 'image', score: 7, hook: () => 'Do not take the claim on faith. Inspect the evidence.', bridge: 'If the artifact does not hold up, the post should not either.' },
}

export const scoreChampion = (input: Partial<Omit<ChampionScoreBreakdown, 'total' | 'confidence' | 'missingEvidence'>> & { missingEvidence?: string[] }): ChampionScoreBreakdown => {
  const keys = ['sourceIntegrity', 'voiceCoverage', 'marketEvidence', 'funnelPillarFit', 'valueClarity', 'novelty', 'formatProofFit', 'riskClaimClarity'] as const
  const missingEvidence = input.missingEvidence ?? []
  const rawTotal = keys.reduce((sum, key) => sum + Math.max(0, input[key] ?? 0), 0) - missingEvidence.length * 5
  const boundedTotal = Math.min(100, Math.max(0, rawTotal))
  return { sourceIntegrity: input.sourceIntegrity ?? 0, voiceCoverage: input.voiceCoverage ?? 0, marketEvidence: input.marketEvidence ?? 0, funnelPillarFit: input.funnelPillarFit ?? 0, valueClarity: input.valueClarity ?? 0, novelty: input.novelty ?? 0, formatProofFit: input.formatProofFit ?? 0, riskClaimClarity: input.riskClaimClarity ?? 0, rawTotal, normalizedTotal: boundedTotal, total: boundedTotal, methodology: 'legacy_heuristic', provisional: true, authoritative: false, confidence: missingEvidence.length ? 'low' : boundedTotal >= 75 ? 'high' : 'medium', missingEvidence }
}

const funnelSequence = (count: number, mix: Record<FunnelStage, number>): FunnelStage[] => {
  const stages = ['tofu', 'mofu', 'bofu'] as FunnelStage[]
  const active = stages.filter((stage) => Number.isFinite(mix[stage]) && mix[stage] > 0)
  if (!active.length) return Array.from({ length: count }, () => 'tofu')
  const total = active.reduce((sum, stage) => sum + mix[stage], 0)
  const allocations = active.map((stage, index) => {
    const exact = count * mix[stage] / total
    return { stage, index, slots: Math.floor(exact), remainder: exact % 1 }
  })
  let remaining = count - allocations.reduce((sum, item) => sum + item.slots, 0)
  allocations.slice().sort((a, b) => b.remainder - a.remainder || a.index - b.index).forEach((item) => {
    if (remaining > 0) { item.slots += 1; remaining -= 1 }
  })
  return allocations.flatMap((item) => Array.from({ length: item.slots }, () => item.stage))
}

export const generateCandidateBatch = (state: AppState, input: { referenceId: string; vedantSourceIds: string[]; brandPillarId: string; promisedValue: string; count: number; icpId?: string | null; desiredFunnelMix?: Record<FunnelStage, number> }): { batch: CandidateBatch; candidates: ContentPiece[] } => {
  if (input.count !== 3) throw new Error('Candidate batch must contain exactly three materially different routes.')
  const reference = state.workingContent.find((item) => item.id === input.referenceId)
  if (!reference) throw new Error('Exactly one working-content reference is required.')
  const sources = state.knowledge.filter((item) => input.vedantSourceIds.includes(item.id))
  if (!sources.length) throw new Error('At least one explicit Vedant source is required.')
  if (sources.some((item) => !isKnowledgeSourceApproved(item))) throw new Error('Approve every selected owner source before generating content routes.')
  if (sources.some((item) => !isKnowledgeSourceContentEligible(item))) throw new Error('Resolve required proof for every selected owner source before generating content routes.')
  if (!state.brandPillars.some((item) => item.id === input.brandPillarId)) throw new Error('A valid brand pillar is required.')
  if (!input.promisedValue.trim()) throw new Error('Promised value is required.')

  const batchId = `batch-${crypto.randomUUID()}`
  const stages = funnelSequence(input.count, input.desiredFunnelMix ?? state.funnelTargets)
  const topic = reference.topics?.[0] || reference.hookPattern || reference.mechanism || 'this market shift'
  const sourceExcerpt = sources.map((source) => source.body.trim()).filter(Boolean).join('\n\n').slice(0, 900)
  const referenceMechanism = reference.analysisSummary || reference.whyItWorks || reference.reusablePattern || reference.mechanism
  const hookOptions = generateHookOptions({ reference, sources, promisedValue: input.promisedValue })
  const hasFirstPersonSource = sources.some((source) => /\b(I|I’m|I've|I’ve|my|me)\b/i.test(source.body))
  const hasOwnedBelief = sources.some((source) => source.kind === 'voice_principle' || source.kind === 'claim_allowed' || /\b(I believe|my rule|I (?:never|always|won't|will not))\b/i.test(source.body))

  const candidates: ContentPiece[] = Array.from({ length: input.count }, (_, index): ContentPiece => {
    const archetype = ARCHETYPES[index]
    const config = ARCHETYPE_CONFIG[archetype]
    const stage = stages[index]
    const hook = hookOptions[index % hookOptions.length]
    const ctaOptions = buildCtaOptions(stage, input.promisedValue)
    const cta = ctaOptions[index % ctaOptions.length]
    const perspective = PERSPECTIVES[index % PERSPECTIVES.length]
    const deliveryStyle = DELIVERY_STYLES[index % DELIVERY_STYLES.length]
    const sourceParagraph = sourceExcerpt || 'The Vedant source still needs a concrete observation before this can become final copy.'
    const mechanismParagraph = referenceMechanism
      ? `The reference points to the same underlying mechanism: ${referenceMechanism}`
      : 'The reference mechanism still needs analysis before this claim can ship.'
    const utilityParagraph = `The useful part for the reader is ${input.promisedValue.trim().replace(/[.!?]+$/, '').toLowerCase()}.`
    const draft = [hook.text, hook.retentionBridge, sourceParagraph, config.bridge, mechanismParagraph, utilityParagraph, cta.text].filter(Boolean).join('\n\n')
    const value = assessValue({ sources, reference, promisedValue: input.promisedValue, draft })
    const humanity = assessHumanity(draft)
    const missingEvidence = [!referenceMechanism && 'Reference mechanism needs analysis.', !sourceExcerpt && 'Vedant source needs an answer.', archetype === 'first_person_scar' && !hasFirstPersonSource && 'First-person scar requires an explicit lived source.', archetype === 'identity_belief' && !hasOwnedBelief && 'Identity/belief candidate requires an explicit Vedant-owned belief.'].filter(Boolean) as string[]
    const score = scoreChampion({ sourceIntegrity: 18, voiceCoverage: Math.min(20, Math.round(humanity.score / 5)), marketEvidence: reference.confidence === 'high' ? 15 : reference.confidence === 'medium' ? 11 : 7, funnelPillarFit: 11 + (stage === 'mofu' ? 3 : 1), valueClarity: Math.min(15, Math.round(value.score * .15)), novelty: config.score, formatProofFit: config.format === reference.format ? 10 : 7, riskClaimClarity: value.components.claimSafety, missingEvidence: [...missingEvidence, ...value.blockers.slice(0, 2)] })
    return {
      id: `candidate-${crypto.randomUUID()}`, title: `${archetype.replaceAll('_', ' ')} · ${topic}`, draft, finalCopy: '', sourceMaterialIds: [...input.vedantSourceIds, input.referenceId], icpId: input.icpId ?? '', valuePropositionId: '', format: config.format, imageReferences: [], assetBrief: config.format === 'text' ? '' : `Create a ${config.format} proof asset for the ${archetype.replaceAll('_', ' ')} angle.`, claimChecks: [], feedback: 'System candidate. Preserve the source, hook mechanism and proof density; final words remain human-owned.', approvalStatus: 'draft' as const, approvalAuditNote: '', scheduledAt: null, publishedAt: null, publicPostUrl: '', label: state.workspaceMode, trackingStatus: 'not_posted', funnelStage: stage, brandPillarId: input.brandPillarId, distributionGoal: input.promisedValue, candidateBatchId: batchId, archetype, candidateStatus: 'candidate', championScore: score, formatRationale: `${archetype.replaceAll('_', ' ')} uses a ${hook.mechanism.replaceAll('_', ' ')} hook, ${perspective.replaceAll('_', ' ')} perspective, ${deliveryStyle.replaceAll('_', ' ')} delivery and ${cta.intent.replaceAll('_', ' ')} CTA for a distinct ${stage.toUpperCase()} job.`, perspective, deliveryStyle, hookText: hook.text, hookMechanism: hook.mechanism, retentionBridge: hook.retentionBridge, ctaText: cta.text, ctaIntent: cta.intent, valueScore: value.score, valueBlockers: value.blockers, humanityScore: humanity.score, humanityTells: humanity.aiTells,
    }
  })
  return { batch: { id: batchId, referenceId: input.referenceId, vedantSourceIds: input.vedantSourceIds, brandPillarId: input.brandPillarId, promisedValue: input.promisedValue, icpId: input.icpId ?? null, desiredFunnelMix: input.desiredFunnelMix ?? state.funnelTargets, candidateIds: candidates.map((item) => item.id), championId: null, createdAt: new Date().toISOString() }, candidates }
}

export const selectChampion = (state: AppState, batchId: string, candidateId: string): AppState => {
  const batch = state.candidateBatches.find((item) => item.id === batchId)
  if (!batch) throw new Error('Candidate batch was not found.')
  if (!batch.candidateIds.includes(candidateId)) throw new Error('Selected champion does not belong to this candidate batch.')
  if (!state.contentPieces.some((piece) => piece.id === candidateId && piece.candidateBatchId === batchId)) throw new Error('Selected champion content is missing from this candidate batch.')
  return { ...state, candidateBatches: state.candidateBatches.map((item) => item.id === batchId ? { ...item, championId: candidateId } : item), contentPieces: state.contentPieces.map((piece) => piece.candidateBatchId === batchId ? { ...piece, candidateStatus: piece.id === candidateId ? 'champion' : 'challenger' } : piece) }
}

export const approvalBlockers = (state: AppState, piece: ContentPiece) => {
  const blockers: string[] = []
  if (piece.candidateBatchId && piece.candidateStatus !== 'champion') blockers.push('Batch candidate is not the selected champion.')
  const sources = state.knowledge.filter((item) => piece.sourceMaterialIds.includes(item.id))
  const refs = state.workingContent.filter((item) => piece.sourceMaterialIds.includes(item.id))
  if (!sources.length) blockers.push('Explicit Vedant source is missing.')
  if (sources.some((item) => !isKnowledgeSourceApproved(item))) blockers.push('Selected owner source is not approved for content.')
  if (sources.some((item) => !isKnowledgeSourceContentEligible(item))) blockers.push('Selected owner source still requires proof.')
  if (!refs.length && !sources.some((item) => item.kind === 'proof' && item.proofStatus === 'verified')) blockers.push('External evidence or verified first-party proof is missing.')
  const environmentClass = piece.environmentClass ?? piece.label
  if (environmentClass !== state.workspaceMode) blockers.push('Content lineage does not match the active workspace.')
  if ([...sources, ...refs].some((item) => (item.environmentClass ?? item.label) !== environmentClass)) blockers.push('Content depends on a cross-environment source or reference.')
  blockers.push(...claimGroundingBlockers(state, piece))
  if (!piece.finalCopy.trim()) blockers.push('Empty final copy.')
  if (piece.candidateBatchId && piece.finalCopy.trim()) {
    const reference = refs[0]
    const value = assessValue({ sources, reference, promisedValue: piece.distributionGoal ?? '', draft: piece.finalCopy })
    const humanity = assessHumanity(piece.finalCopy)
    if (!value.ready) blockers.push(`Value gate incomplete: ${value.blockers[0] ?? 'insufficient specific value.'}`)
    if (humanity.score < 60) blockers.push(`Humanity check failed: ${humanity.aiTells[0] ?? 'the final copy is still generic.'}`)
  }
  return blockers
}

export const contentApprovalDigest = (state: AppState, piece: ContentPiece) => {
  const sourceBindings = [...piece.sourceMaterialIds].sort().map((sourceId) => {
    const knowledge = state.knowledge.find((item) => item.id === sourceId)
    if (knowledge) return { id: sourceId, kind: 'knowledge', digest: knowledgeSourceDigest(knowledge) }
    const reference = state.workingContent.find((item) => item.id === sourceId)
    if (reference) return {
      id: sourceId,
      kind: 'reference',
      source: {
        url: reference.url,
        authorLabel: reference.authorLabel,
        postText: reference.postText,
        analysisSummary: reference.analysisSummary,
        whyItWorks: reference.whyItWorks,
        reusablePattern: reference.reusablePattern,
        mechanism: reference.mechanism,
        sourceType: reference.sourceType,
        publishedAt: reference.publishedAt,
        format: reference.format,
      },
    }
    return { id: sourceId, kind: 'missing' }
  })
  return `v1:${JSON.stringify({
    title: piece.title,
    personaId: piece.personaId ?? null,
    narrative: piece.narrative ?? null,
    finalCopy: piece.finalCopy,
    sourceMaterialIds: [...piece.sourceMaterialIds].sort(),
    sourceBindings,
    icpId: piece.icpId,
    valuePropositionId: piece.valuePropositionId,
    format: piece.format,
    imageReferences: [...piece.imageReferences].sort(),
    assetBrief: piece.assetBrief,
    claimChecks: piece.claimChecks,
    funnelStage: piece.funnelStage ?? null,
    brandPillarId: piece.brandPillarId ?? null,
    distributionGoal: piece.distributionGoal ?? null,
    hookText: piece.hookText ?? null,
    retentionBridge: piece.retentionBridge ?? null,
    ctaText: piece.ctaText ?? null,
    ctaIntent: piece.ctaIntent ?? null,
  })}`
}

export const portfolioGap = (state: AppState) => {
  const active = state.contentPieces.filter((item) => item.publishedAt || item.candidateStatus === 'champion')
  const counts = { tofu: 0, mofu: 0, bofu: 0 } as Record<FunnelStage, number>
  active.forEach((item) => { counts[item.funnelStage ?? 'tofu'] += 1 })
  const actual = Object.fromEntries((Object.keys(counts) as FunnelStage[]).map((stage) => [stage, active.length ? counts[stage] / active.length * 100 : 0])) as Record<FunnelStage, number>
  const gap = (Object.keys(counts) as FunnelStage[]).sort((a, b) => (state.funnelTargets[b] - actual[b]) - (state.funnelTargets[a] - actual[a]))[0]
  return { counts, actual, gap, action: `Create a ${gap.toUpperCase()} candidate next.` }
}

export const nextActionDecision = (measurement: Measurement | null, cohort: Measurement[]) => {
  if (!measurement || measurement.impressions === null) return { action: 'Repair analytics path', sampleSize: cohort.length, checkpoint: measurement?.checkpoint ?? 'unknown', cohort: 'account-local funnel stage + format', deltas: null, caveat: 'Unknown data; no conclusion.' }
  if (measurement.saves === null || measurement.profileViewsFromContent === null) return { action: 'Repair analytics path', sampleSize: cohort.length, checkpoint: measurement.checkpoint, cohort: 'same checkpoint + format', deltas: null, caveat: 'Saves or profile movement is unknown; do not convert missing data to zero.' }
  const avg = (field: keyof Measurement) => { const values = cohort.map((row) => row[field]).filter((value): value is number => typeof value === 'number'); return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null }
  const delivery = avg('impressions'); const resonance = avg('saves'); const movement = avg('profileViewsFromContent')
  if (delivery === null || resonance === null || movement === null) return { action: 'Repair analytics path', sampleSize: cohort.length, checkpoint: measurement.checkpoint, cohort: 'account-local funnel stage + format', deltas: null, caveat: 'Insufficient comparable data.' }
  const highDelivery = measurement.impressions >= delivery; const highResonance = (measurement.saves ?? 0) >= resonance; const highMovement = (measurement.profileViewsFromContent ?? 0) >= movement
  const action = !highDelivery && !highResonance ? 'Change mechanism' : highDelivery && !highResonance ? 'Keep topic; change value, voice, or structure' : !highDelivery && highResonance ? 'Repackage hook or format' : highDelivery && highResonance && !highMovement ? 'Improve audience bridge/profile conversion' : 'Scale adjacent angle'
  return { action, sampleSize: cohort.length, checkpoint: measurement.checkpoint, cohort: 'same checkpoint + format', deltas: { delivery: measurement.impressions - delivery, resonance: measurement.saves - resonance, movement: measurement.profileViewsFromContent - movement }, caveat: `${cohort.length < 3 ? 'Tiny sample; ' : ''}observational cohort comparison, not causal or viral certainty.` }
}

export const answerInterview = (state: AppState, questionId: string, answer: string): AppState => {
  const question = state.interviewQuestions.find((item) => item.id === questionId)
  if (!question || !answer.trim()) return state
  const sourceId = question.answerSourceId ?? `interview-source-${questionId}`
  return { ...state, knowledge: [...state.knowledge.filter((item) => item.id !== sourceId), { id: sourceId, kind: 'raw_thought', title: `Interview: ${question.dimension}`, body: answer.trim(), sourceUrl: '', proofStatus: 'not_applicable', label: state.workspaceMode, sourceOrigin: 'interview', contentApproved: true, contentApprovedAt: new Date().toISOString() }], interviewQuestions: state.interviewQuestions.map((item) => item.id === questionId ? { ...item, answer: answer.trim(), answerSourceId: sourceId, correctedAt: new Date().toISOString() } : item) }
}
