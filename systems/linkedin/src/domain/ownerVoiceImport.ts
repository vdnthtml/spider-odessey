import type { AppState, KnowledgeItem, KnowledgeKind } from './types'
import {
  carryForwardKnowledgeApproval,
  hasOwnerVoiceMarkers,
  isOwnerVoiceMappedQuestionId,
  isOwnerVoicePacketId,
  OWNER_VOICE_COVERAGE_CLASSES,
  OWNER_VOICE_EVIDENCE_STATUSES,
  OWNER_VOICE_PRIVACY_CLASSES,
  replaceKnowledgeAfterImport,
} from './sourceApproval'

type OwnerVoiceAnswer = {
  source_question_number: number
  label: string
  coverage: string
  cleaned_answer: string
  privacy_class: string
  evidence_status: string
  mapped_app_question_ids: string[]
  content_authorized: false
}

type OwnerVoicePacket = {
  schema_version: 1
  packet_type: 'vedant_owner_voice_answers'
  packet_id: string
  captured_at: string
  source_type: 'owner_supplied_voice_transcript'
  source_bank: string
  canonical_app_bank_match: 'partial_only'
  content_authorized: false
  publication_authorized: false
  answers: OwnerVoiceAnswer[]
}

export type OwnerVoiceImportResult =
  | { ok: true; sources: KnowledgeItem[]; acceptedCount: number; updatedCount: number; skippedCount: number; packetId: string }
  | { ok: false; errors: string[] }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const OWNER_VOICE_SOURCE_BANK = 'assistant-returned-ambition-identity-44'
const isCanonicalCapturedDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

const validatePacket = (input: unknown): { packet?: OwnerVoicePacket; errors: string[] } => {
  const errors: string[] = []
  if (!isRecord(input)) return { errors: ['Owner voice packet must be a JSON object.'] }
  if (input.schema_version !== 1) errors.push('schema_version must equal 1.')
  if (input.packet_type !== 'vedant_owner_voice_answers') errors.push('packet_type must equal vedant_owner_voice_answers.')
  if (!isOwnerVoicePacketId(input.packet_id)) errors.push('packet_id must be a canonical lowercase identifier.')
  if (!isCanonicalCapturedDate(input.captured_at)) errors.push('captured_at must be a canonical YYYY-MM-DD date.')
  if (input.source_type !== 'owner_supplied_voice_transcript') errors.push('source_type must identify the owner-supplied transcript.')
  if (input.source_bank !== OWNER_VOICE_SOURCE_BANK) errors.push(`source_bank must equal ${OWNER_VOICE_SOURCE_BANK}.`)
  if (input.canonical_app_bank_match !== 'partial_only') errors.push('canonical_app_bank_match must remain partial_only; do not overwrite the separate in-app interview bank.')
  if (input.content_authorized !== false || input.publication_authorized !== false) errors.push('The packet itself must not grant content or publication authorization.')
  if (!Array.isArray(input.answers) || input.answers.length !== 44) errors.push('The owner voice packet must contain exactly 44 answers.')

  if (Array.isArray(input.answers)) {
    const numbers = new Set<number>()
    input.answers.forEach((raw, index) => {
      if (!isRecord(raw)) { errors.push(`Answer ${index + 1} must be an object.`); return }
      const number = raw.source_question_number
      if (!Number.isInteger(number) || Number(number) < 1 || Number(number) > 44) errors.push(`Answer ${index + 1} has an invalid source_question_number.`)
      else if (numbers.has(Number(number))) errors.push(`Question ${number} appears more than once.`)
      else numbers.add(Number(number))
      for (const field of ['label', 'coverage', 'cleaned_answer', 'privacy_class', 'evidence_status']) {
        if (!nonEmpty(raw[field])) errors.push(`Question ${number || index + 1} is missing ${field}.`)
      }
      if (nonEmpty(raw.privacy_class) && !OWNER_VOICE_PRIVACY_CLASSES.has(raw.privacy_class)) errors.push(`Question ${number || index + 1} has an unknown privacy_class.`)
      if (nonEmpty(raw.evidence_status) && !OWNER_VOICE_EVIDENCE_STATUSES.has(raw.evidence_status)) errors.push(`Question ${number || index + 1} has an unknown evidence_status.`)
      if (nonEmpty(raw.coverage) && !OWNER_VOICE_COVERAGE_CLASSES.has(raw.coverage)) errors.push(`Question ${number || index + 1} has an unknown coverage class.`)
      if (!Array.isArray(raw.mapped_app_question_ids)
        || raw.mapped_app_question_ids.some((id) => !isOwnerVoiceMappedQuestionId(id))
        || new Set(raw.mapped_app_question_ids).size !== raw.mapped_app_question_ids.length) errors.push(`Question ${number || index + 1} has invalid mapped_app_question_ids.`)
      if (raw.content_authorized !== false) errors.push(`Question ${number || index + 1} must arrive unapproved.`)
    })
    if (numbers.size === 44 && Array.from({ length: 44 }, (_, index) => index + 1).some((number) => !numbers.has(number))) errors.push('Owner voice packet question numbers must cover 1 through 44 exactly once.')
  }
  return errors.length ? { errors } : { packet: input as unknown as OwnerVoicePacket, errors }
}

const kindFor = (answer: OwnerVoiceAnswer): KnowledgeKind => {
  const privacy = answer.privacy_class.toLowerCase()
  const label = answer.label.toLowerCase()
  if (privacy.includes('correction') || privacy.includes('boundary') || label.includes('banned')) return 'claim_banned'
  if (privacy.includes('voice')) return 'voice_principle'
  if (privacy.includes('public_safe')) return 'claim_allowed'
  return 'raw_thought'
}

const proofStatusFor = (answer: OwnerVoiceAnswer): KnowledgeItem['proofStatus'] => {
  const evidence = answer.evidence_status.toLowerCase()
  if (evidence.includes('proof_required') || evidence.includes('receipt_required') || evidence.includes('missing') || evidence.includes('uncertain') || evidence.includes('gated')) return 'requires_proof'
  if (evidence === 'not_applicable' || evidence.includes('owner_confirmed')) return 'not_applicable'
  if (evidence.includes('verified')) return 'verified'
  return 'requires_proof'
}

const stableSource = (packet: OwnerVoicePacket, answer: OwnerVoiceAnswer, importedAt: string, prior?: KnowledgeItem): KnowledgeItem => carryForwardKnowledgeApproval(prior, {
  id: `owner-voice:${packet.packet_id}:q${String(answer.source_question_number).padStart(2, '0')}`,
  kind: kindFor(answer),
  title: `Q${answer.source_question_number} · ${answer.label.trim()}`,
  body: answer.cleaned_answer.trim(),
  sourceUrl: '',
  proofStatus: proofStatusFor(answer),
  label: 'real',
  environmentClass: 'real',
  sourceOrigin: 'owner_voice_packet',
  sourcePacketId: packet.packet_id,
  sourceQuestionNumber: answer.source_question_number,
  privacyClass: answer.privacy_class,
  evidenceStatus: answer.evidence_status,
  coverage: answer.coverage,
  mappedAppQuestionIds: [...answer.mapped_app_question_ids],
  contentApproved: false,
  contentApprovedAt: null,
  contentApprovalDigest: null,
  importedAt: prior?.importedAt ?? importedAt,
})

export const sanitizeOwnerVoicePacket = (input: unknown): OwnerVoicePacket => {
  const validation = validatePacket(input)
  if (!validation.packet) throw new Error(validation.errors.join(' '))
  const packet = validation.packet
  return {
    schema_version: packet.schema_version,
    packet_type: packet.packet_type,
    packet_id: packet.packet_id,
    captured_at: packet.captured_at,
    source_type: packet.source_type,
    source_bank: packet.source_bank,
    canonical_app_bank_match: packet.canonical_app_bank_match,
    content_authorized: false,
    publication_authorized: false,
    answers: packet.answers.map((answer) => ({
      source_question_number: answer.source_question_number,
      label: answer.label,
      coverage: answer.coverage,
      cleaned_answer: answer.cleaned_answer,
      privacy_class: answer.privacy_class,
      evidence_status: answer.evidence_status,
      mapped_app_question_ids: [...answer.mapped_app_question_ids],
      content_authorized: false,
    })),
  }
}

export const importOwnerVoicePacket = (existing: KnowledgeItem[], input: unknown, importedAt = new Date().toISOString()): OwnerVoiceImportResult => {
  const validation = validatePacket(input)
  if (!validation.packet) return { ok: false, errors: validation.errors }
  const packet = validation.packet
  const priorOwnerSources = new Map(existing.filter(hasOwnerVoiceMarkers).map((item) => [item.id, item]))
  const next = existing.filter((item) => !hasOwnerVoiceMarkers(item))
  let acceptedCount = 0
  let updatedCount = 0
  let skippedCount = 0

  packet.answers.slice().sort((a, b) => a.source_question_number - b.source_question_number).forEach((answer) => {
    const id = `owner-voice:${packet.packet_id}:q${String(answer.source_question_number).padStart(2, '0')}`
    const prior = priorOwnerSources.get(id)
    const source = stableSource(packet, answer, importedAt, prior)
    next.push(source)
    if (!prior) acceptedCount += 1
    else if (JSON.stringify(prior) === JSON.stringify(source)) skippedCount += 1
    else updatedCount += 1
  })

  return { ok: true, sources: next, acceptedCount, updatedCount, skippedCount, packetId: packet.packet_id }
}

export type OwnerVoiceStateImportResult =
  | ({ ok: true; state: AppState } & Extract<OwnerVoiceImportResult, { ok: true }>)
  | Extract<OwnerVoiceImportResult, { ok: false }>

export const importOwnerVoicePacketIntoState = (state: AppState, input: unknown, importedAt = new Date().toISOString()): OwnerVoiceStateImportResult => {
  const result = importOwnerVoicePacket(state.knowledge, input, importedAt)
  if (!result.ok) return result
  return { ...result, state: replaceKnowledgeAfterImport(state, result.sources) }
}
