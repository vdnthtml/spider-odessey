import type { AppState, OwnerDecision, OwnerDecisionAnswer } from './types'
import { compileOwnerDecisionPolicy } from './ownerDecisionPolicy'

type OwnerDecisionQuestion = {
  question_id: string
  category: string
  question: string
  why_needed: string
  answer: OwnerDecisionAnswer | null
  answered_at: string | null
  if_yes: string
  if_no: string
  source_basis: string
}

type OwnerDecisionPacket = {
  schema_version: 1
  packet_type: 'vedant_owner_yes_no_decisions'
  packet_id: string
  captured_at: string
  source_type: 'owner_maintained_learning_loop_workbook'
  source_workbook: 'LinkedIn V1 Manual Learning Loop.xlsx'
  decision_authority: 'explicit_answers_only'
  questions: OwnerDecisionQuestion[]
}

export type OwnerDecisionImportResult =
  | { ok: true; decisions: OwnerDecision[]; acceptedCount: number; updatedCount: number; skippedCount: number; packetId: string }
  | { ok: false; errors: string[] }

const expectedIds = new Set([
  ...Array.from({ length: 13 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`),
  ...Array.from({ length: 14 }, (_, index) => `C${String(index + 1).padStart(2, '0')}`),
])
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const canonicalDate = (value: unknown) => typeof value === 'string'
  && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value
const validTimestamp = (value: unknown) => typeof value === 'string' && value.trim().length > 0 && !Number.isNaN(Date.parse(value))

const validatePacket = (input: unknown): { packet?: OwnerDecisionPacket; errors: string[] } => {
  const errors: string[] = []
  if (!isRecord(input)) return { errors: ['Owner decision packet must be a JSON object.'] }
  if (input.schema_version !== 1) errors.push('schema_version must equal 1.')
  if (input.packet_type !== 'vedant_owner_yes_no_decisions') errors.push('packet_type must equal vedant_owner_yes_no_decisions.')
  if (!nonEmpty(input.packet_id) || !/^[a-z0-9](?:[a-z0-9-]{0,126}[a-z0-9])?$/.test(input.packet_id)) errors.push('packet_id must be a canonical lowercase identifier.')
  if (!canonicalDate(input.captured_at)) errors.push('captured_at must be a canonical YYYY-MM-DD date.')
  if (input.source_type !== 'owner_maintained_learning_loop_workbook') errors.push('source_type must identify the owner-maintained workbook.')
  if (input.source_workbook !== 'LinkedIn V1 Manual Learning Loop.xlsx') errors.push('source_workbook must identify the canonical workbook.')
  if (input.decision_authority !== 'explicit_answers_only') errors.push('decision_authority must remain explicit_answers_only.')
  if (!Array.isArray(input.questions) || input.questions.length !== 27) errors.push('The owner decision packet must contain exactly 27 questions.')

  if (Array.isArray(input.questions)) {
    const seen = new Set<string>()
    input.questions.forEach((raw, index) => {
      if (!isRecord(raw)) { errors.push(`Question ${index + 1} must be an object.`); return }
      const id = raw.question_id
      if (typeof id !== 'string' || !expectedIds.has(id)) errors.push(`Question ${index + 1} has an unknown question_id.`)
      else if (seen.has(id)) errors.push(`Question ${id} appears more than once.`)
      else seen.add(id)
      for (const field of ['category', 'question', 'why_needed', 'if_yes', 'if_no', 'source_basis']) {
        if (!nonEmpty(raw[field])) errors.push(`Question ${String(id || index + 1)} is missing ${field}.`)
      }
      if (raw.answer !== null && raw.answer !== 'YES' && raw.answer !== 'NO') errors.push(`Question ${String(id || index + 1)} answer must be YES, NO, or null.`)
      if ((raw.answer === 'YES' || raw.answer === 'NO') && !validTimestamp(raw.answered_at)) errors.push(`Question ${String(id || index + 1)} requires answered_at.`)
      if (raw.answer === null && raw.answered_at !== null) errors.push(`Question ${String(id || index + 1)} cannot have answered_at without an answer.`)
    })
    if (seen.size === 27 && [...expectedIds].some((id) => !seen.has(id))) errors.push('Question IDs must cover P01–P13 and C01–C14 exactly once.')
  }
  return errors.length ? { errors } : { packet: input as unknown as OwnerDecisionPacket, errors }
}

const decisionFrom = (packet: OwnerDecisionPacket, question: OwnerDecisionQuestion, importedAt: string, prior?: OwnerDecision): OwnerDecision => {
  const decision: OwnerDecision = {
  id: `owner-decision:${question.question_id}`,
  questionId: question.question_id,
  category: question.category.trim(),
  question: question.question.trim(),
  whyNeeded: question.why_needed.trim(),
  answer: question.answer,
  answeredAt: question.answered_at,
  consequence: question.answer === 'YES' ? question.if_yes.trim() : question.answer === 'NO' ? question.if_no.trim() : null,
  ifYes: question.if_yes.trim(),
  ifNo: question.if_no.trim(),
  sourceBasis: question.source_basis.trim(),
  packetId: packet.packet_id,
  importedAt: prior?.importedAt ?? importedAt,
  environmentClass: 'real',
  }
  const compiled = compileOwnerDecisionPolicy([decision])[0]
  return { ...decision, policyEnforcement: compiled?.enforcement ?? 'unresolved', policyKey: compiled?.policyKey ?? null, policyVersion: compiled?.policyVersion ?? null, compiledDigest: compiled?.compiledDigest ?? null }
}

export const sanitizeOwnerDecisionPacket = (input: unknown): OwnerDecisionPacket => {
  const result = validatePacket(input)
  if (!result.packet) throw new Error(result.errors.join(' '))
  return {
    schema_version: 1,
    packet_type: 'vedant_owner_yes_no_decisions',
    packet_id: result.packet.packet_id,
    captured_at: result.packet.captured_at,
    source_type: 'owner_maintained_learning_loop_workbook',
    source_workbook: 'LinkedIn V1 Manual Learning Loop.xlsx',
    decision_authority: 'explicit_answers_only',
    questions: result.packet.questions.map((item) => ({ ...item })),
  }
}

export const importOwnerDecisionPacket = (existing: OwnerDecision[], input: unknown, importedAt = new Date().toISOString()): OwnerDecisionImportResult => {
  const validation = validatePacket(input)
  if (!validation.packet) return { ok: false, errors: validation.errors }
  const packet = validation.packet
  const prior = new Map(existing.map((item) => [item.questionId, item]))
  let acceptedCount = 0
  let updatedCount = 0
  let skippedCount = 0
  const decisions = packet.questions.slice().sort((a, b) => a.question_id.localeCompare(b.question_id)).map((question) => {
    const previous = prior.get(question.question_id)
    const next = decisionFrom(packet, question, importedAt, previous)
    if (!previous) acceptedCount += 1
    else if (JSON.stringify(previous) === JSON.stringify(next)) skippedCount += 1
    else updatedCount += 1
    return next
  })
  return { ok: true, decisions, acceptedCount, updatedCount, skippedCount, packetId: packet.packet_id }
}

export type OwnerDecisionStateImportResult =
  | ({ ok: true; state: AppState } & Extract<OwnerDecisionImportResult, { ok: true }>)
  | Extract<OwnerDecisionImportResult, { ok: false }>

export const importOwnerDecisionPacketIntoState = (state: AppState, input: unknown, importedAt = new Date().toISOString()): OwnerDecisionStateImportResult => {
  const result = importOwnerDecisionPacket(state.ownerDecisions, input, importedAt)
  if (!result.ok) return result
  return { ...result, state: { ...state, ownerDecisions: result.decisions } }
}
