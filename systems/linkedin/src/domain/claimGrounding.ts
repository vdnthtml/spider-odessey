import type { AppState, ClaimCheck, ContentPiece, EnvironmentClass } from './types'

export const CLAIM_CHECKER_VERSION = 'p00-minimum-entailment-v1'

const factualRisk = /(?:[$€£₹]\s*\d|\b\d+(?:[.,]\d+)?\s*(?:%|percent|million|billion|thousand|revenue|users?|customers?|weeks?|days?|hours?)\b|\b(?:million|billion|revenue|verified|reported|according to|study|research|generated|earned)\b)/i
const unsupportedBareAssertion = /^[A-Z][a-z]+s\s+[a-z]+\s+[^?!]*(?:\.|$)/

export const likelyFactualClaims = (text: string) => text
  .split(/(?<=[.!?])\s+|\n+/)
  .map((claim) => claim.trim())
  .filter((claim) => claim && (factualRisk.test(claim) || unsupportedBareAssertion.test(claim)))

const normalizedWords = (value: string) => new Set(value.toLocaleLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((word) => word.length > 2 && !['the', 'and', 'that', 'this', 'with', 'from', 'when', 'every', 'does', 'not', 'because'].includes(word)))
const sourceText = (source: AppState['knowledge'][number] | AppState['workingContent'][number]) => 'body' in source
  ? [source.title, source.body, source.sourceUrl].join(' ')
  : [source.postText, source.postNotes, source.analysisSummary, source.transcript, source.url].filter(Boolean).join(' ')
const sourceEntails = (claim: string, source: AppState['knowledge'][number] | AppState['workingContent'][number]) => {
  const claimWords = normalizedWords(claim)
  const evidenceWords = normalizedWords(sourceText(source))
  if (claimWords.size === 0) return false
  const overlap = [...claimWords].filter((word) => evidenceWords.has(word)).length / claimWords.size
  return sourceText(source).toLocaleLowerCase().includes(claim.toLocaleLowerCase()) || overlap >= 0.6
}

export const validateClaimCheck = (check: ClaimCheck, environmentClass: EnvironmentClass) => {
  const blockers: string[] = []
  if (!check.claim.trim()) blockers.push('Claim text is blank.')
  if (!Array.isArray(check.supportingSourceIds) || check.supportingSourceIds.length === 0) blockers.push('No supporting source or evidence IDs were recorded.')
  if (check.entailmentResult !== 'entailed') blockers.push('Entailment was not established.')
  if (typeof check.confidence !== 'number' || check.confidence < 0 || check.confidence > 1) blockers.push('Entailment confidence is missing or invalid.')
  if (!check.checkerVersion?.trim()) blockers.push('Checker version is missing.')
  if (!check.checkedAt || Number.isNaN(Date.parse(check.checkedAt))) blockers.push('Claim-check timestamp is missing or invalid.')
  if (check.environmentClass !== environmentClass) blockers.push('Claim-check environment lineage does not match the content.')
  if (!Array.isArray(check.blockers)) blockers.push('Claim-check blockers were not recorded.')
  if (!check.verified) blockers.push('Claim is explicitly unverified.')
  return blockers
}

export const claimGroundingBlockers = (state: AppState, piece: ContentPiece) => {
  const environmentClass = piece.environmentClass ?? piece.label
  const blockers: string[] = []
  const checksByText = new Map(piece.claimChecks.map((check) => [check.claim.trim(), check]))
  for (const check of piece.claimChecks) {
    const checkBlockers = validateClaimCheck(check, environmentClass)
    if (checkBlockers.length) blockers.push(`Claim “${check.claim.trim() || '(blank)'}” is not verified: ${checkBlockers.join(' ')}`)
    const sourceIds = check.supportingSourceIds ?? []
    const sources = [...state.knowledge, ...state.workingContent].filter((source) => sourceIds.includes(source.id))
    if (sourceIds.some((id) => !sources.some((source) => source.id === id))) blockers.push(`Claim “${check.claim.trim() || '(blank)'}” references missing evidence.`)
    if (sources.some((source) => (source.environmentClass ?? source.label) !== environmentClass)) blockers.push(`Claim “${check.claim.trim() || '(blank)'}” crosses DEMO/REAL evidence lineage.`)
    if (sources.length > 0 && !sources.some((source) => sourceEntails(check.claim, source))) blockers.push(`Claim “${check.claim.trim() || '(blank)'}” is not entailed by the recorded source content.`)
  }
  const factualClaims = likelyFactualClaims(piece.finalCopy)
  for (const claim of factualClaims) {
    const exact = checksByText.get(claim)
    if (!exact) blockers.push(`Factual claim requires an exact claim check: “${claim}”`)
  }
  if (piece.requiresClaimReview && piece.claimChecks.length === 0) blockers.push('Generated copy requires explicit human claim review; source IDs alone are not evidence support.')
  return blockers
}

export const createClaimCheck = (input: {
  id: string
  claim: string
  supportingSourceIds: string[]
  entailmentResult: ClaimCheck['entailmentResult']
  confidence: number
  checkedAt: string
  environmentClass: EnvironmentClass
  blockers?: string[]
}): ClaimCheck => {
  const claim = input.claim.trim()
  if (!claim) throw new Error('Claim text must not be blank.')
  const blockers = input.blockers ?? []
  const verified = input.entailmentResult === 'entailed' && input.supportingSourceIds.length > 0 && blockers.length === 0
  return { id: input.id, claim, evidence: input.supportingSourceIds.join(', '), verified, supportingSourceIds: [...new Set(input.supportingSourceIds)], entailmentResult: input.entailmentResult, confidence: input.confidence, checkerVersion: CLAIM_CHECKER_VERSION, checkedAt: input.checkedAt, blockers, environmentClass: input.environmentClass }
}
