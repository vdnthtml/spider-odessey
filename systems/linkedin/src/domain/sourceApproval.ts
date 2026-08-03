import type { AppState, KnowledgeItem } from './types'

export const OWNER_VOICE_PRIVACY_CLASSES = new Set([
  'approval_gated', 'not_for_content', 'owner_workflow_preference', 'private_boundary', 'private_team_structure_approval_gated',
  'public_safe_boundary', 'public_safe_correction', 'public_safe_lesson', 'public_safe_source', 'voice_source',
])
export const OWNER_VOICE_EVIDENCE_STATUSES = new Set([
  'aspiration_not_achievement', 'company_identity_verified_scope_proof_required', 'company_names_uncertain', 'internal_details_gated',
  'missing_detail', 'not_applicable', 'owner_confirmed_operating_state', 'permission_and_proof_required', 'private_names_removed',
  'progressive_receipts_required', 'proof_required', 'public_profanity_approval_required', 'repository_and_receipt_required',
  'scene_missing', 'scope_proof_required', 'target_not_achievement',
])
export const OWNER_VOICE_COVERAGE_CLASSES = new Set([
  'corrective', 'moderate', 'partial', 'partial_scope_identity_verified', 'progressive_proof_policy', 'resolved_current_state',
  'scope_sensitive', 'strong', 'strong_claims_weak_receipts', 'strong_details_uncertain', 'strong_owner_correction',
  'strong_scope_uncertain', 'weak',
])
export const isOwnerVoicePacketId = (value: unknown): value is string => typeof value === 'string'
  && /^[a-z0-9](?:[a-z0-9-]{0,126}[a-z0-9])?$/.test(value)
export const isOwnerVoiceMappedQuestionId = (value: unknown): value is string => typeof value === 'string'
  && /^interview-(?:[1-9]|[1-3]\d|4[0-4])$/.test(value)

const authorizationProjection = (item: KnowledgeItem) => ({
  id: item.id,
  kind: item.kind,
  title: item.title,
  body: item.body,
  sourceUrl: item.sourceUrl,
  proofStatus: item.proofStatus,
  label: item.label,
  sourceOrigin: item.sourceOrigin ?? null,
  sourcePacketId: item.sourcePacketId ?? null,
  sourceQuestionNumber: item.sourceQuestionNumber ?? null,
  privacyClass: item.privacyClass ?? null,
  evidenceStatus: item.evidenceStatus ?? null,
  coverage: item.coverage ?? null,
  mappedAppQuestionIds: [...(item.mappedAppQuestionIds ?? [])].sort(),
})

export const knowledgeSourceDigest = (item: KnowledgeItem) => `v1:${JSON.stringify(authorizationProjection(item))}`

export const hasOwnerVoiceMarkers = (item: KnowledgeItem) => item.sourceOrigin === 'owner_voice_packet'
  || item.id.startsWith('owner-voice:')
  || item.sourcePacketId !== undefined
  || item.sourceQuestionNumber !== undefined
  || item.privacyClass !== undefined
  || item.evidenceStatus !== undefined
  || item.coverage !== undefined

const hasCanonicalOwnerVoiceIdentity = (item: KnowledgeItem) => {
  if (item.sourceOrigin !== 'owner_voice_packet' || !isOwnerVoicePacketId(item.sourcePacketId)) return false
  if (!Number.isInteger(item.sourceQuestionNumber) || Number(item.sourceQuestionNumber) < 1 || Number(item.sourceQuestionNumber) > 44) return false
  const expectedId = `owner-voice:${item.sourcePacketId}:q${String(item.sourceQuestionNumber).padStart(2, '0')}`
  if (item.id !== expectedId) return false
  if (!OWNER_VOICE_PRIVACY_CLASSES.has(item.privacyClass ?? '') || !OWNER_VOICE_EVIDENCE_STATUSES.has(item.evidenceStatus ?? '') || !OWNER_VOICE_COVERAGE_CLASSES.has(item.coverage ?? '')) return false
  const mappedIds = item.mappedAppQuestionIds
  return Array.isArray(mappedIds)
    && mappedIds.every(isOwnerVoiceMappedQuestionId)
    && new Set(mappedIds).size === mappedIds.length
}

export const isKnowledgeSourceApproved = (item: KnowledgeItem) => {
  if (!hasOwnerVoiceMarkers(item)) return item.label === 'demo' ? item.contentApproved !== false : item.contentApproved === true
  if (!hasCanonicalOwnerVoiceIdentity(item)) return false
  return item.contentApproved === true
    && typeof item.contentApprovalDigest === 'string'
    && item.contentApprovalDigest === knowledgeSourceDigest(item)
}

export const isKnowledgeSourceContentEligible = (item: KnowledgeItem) => isKnowledgeSourceApproved(item)
  && item.proofStatus !== 'requires_proof'

export const approveKnowledgeSource = (item: KnowledgeItem, approvedAt = new Date().toISOString()): KnowledgeItem => ({
  ...item,
  contentApproved: true,
  contentApprovedAt: approvedAt,
  contentApprovalDigest: knowledgeSourceDigest(item),
})

export const revokeKnowledgeSource = (item: KnowledgeItem): KnowledgeItem => ({
  ...item,
  contentApproved: false,
  contentApprovedAt: null,
  contentApprovalDigest: null,
})

export const carryForwardKnowledgeApproval = (prior: KnowledgeItem | undefined, next: KnowledgeItem): KnowledgeItem => {
  if (!prior || !isKnowledgeSourceApproved(prior) || knowledgeSourceDigest(prior) !== knowledgeSourceDigest(next)) return revokeKnowledgeSource(next)
  return { ...next, contentApproved: true, contentApprovedAt: prior.contentApprovedAt ?? null, contentApprovalDigest: prior.contentApprovalDigest ?? null }
}

const clearLinkedContentApproval = (state: AppState, sourceId: string, reason: string): AppState => ({
  ...state,
  contentPieces: state.contentPieces.map((piece) => !piece.publishedAt && piece.sourceMaterialIds.includes(sourceId) && piece.approvalStatus === 'approved'
    ? { ...piece, approvalStatus: 'ready', approvalAuditNote: reason, contentApprovalDigest: null, publicationApproval: null }
    : piece),
})

export const setKnowledgeSourceApproval = (state: AppState, sourceId: string, approved: boolean, changedAt = new Date().toISOString()): AppState => {
  const prior = state.knowledge.find((item) => item.id === sourceId)
  if (!prior) return state
  const nextSource = approved ? approveKnowledgeSource(prior, changedAt) : revokeKnowledgeSource(prior)
  const next = { ...state, knowledge: state.knowledge.map((item) => item.id === sourceId ? nextSource : item) }
  return approved ? next : clearLinkedContentApproval(next, sourceId, 'Post approval cleared because an attached owner source was revoked.')
}

export const saveKnowledgeSource = (state: AppState, edited: KnowledgeItem): AppState => {
  const prior = state.knowledge.find((item) => item.id === edited.id)
  const nextSource = hasOwnerVoiceMarkers(edited) || Boolean(prior && hasOwnerVoiceMarkers(prior))
    ? carryForwardKnowledgeApproval(prior, edited)
    : edited
  const next = { ...state, knowledge: prior ? state.knowledge.map((item) => item.id === edited.id ? nextSource : item) : [...state.knowledge, nextSource] }
  if (prior && isKnowledgeSourceApproved(prior) && !isKnowledgeSourceApproved(nextSource)) {
    return clearLinkedContentApproval(next, edited.id, 'Post approval cleared because an attached owner source changed after approval.')
  }
  return next
}

export const replaceKnowledgeAfterImport = (state: AppState, knowledge: KnowledgeItem[]): AppState => {
  const incomingById = new Map(knowledge.map((item) => [item.id, item]))
  const changedOwnerSourceIds = state.knowledge
    .filter(hasOwnerVoiceMarkers)
    .filter((prior) => {
      const incoming = incomingById.get(prior.id)
      return !incoming
        || knowledgeSourceDigest(prior) !== knowledgeSourceDigest(incoming)
        || isKnowledgeSourceApproved(prior) !== isKnowledgeSourceApproved(incoming)
    })
    .map((item) => item.id)
  return changedOwnerSourceIds.reduce(
    (next, sourceId) => clearLinkedContentApproval(next, sourceId, 'Post approval cleared because an attached owner source changed during re-import.'),
    { ...state, knowledge },
  )
}

export const removeKnowledgeSource = (state: AppState, sourceId: string): AppState => clearLinkedContentApproval(
  { ...state, knowledge: state.knowledge.filter((item) => item.id !== sourceId) },
  sourceId,
  'Post approval cleared because an attached owner source was deleted.',
)
