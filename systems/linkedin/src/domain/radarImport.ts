import type { Confidence, RadarImportReceipt, ResearchPacket } from './types'

const SOURCE_PATH = 'data/inbox/latest-market-radar.json' as const

type RecordValue = Record<string, unknown>

export type RadarImportResult =
  | { ok: true; researchPackets: ResearchPacket[]; receipt: RadarImportReceipt }
  | { ok: false; errors: string[] }

const isRecord = (value: unknown): value is RecordValue => typeof value === 'object' && value !== null && !Array.isArray(value)
const nonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const optionalStrings = (value: unknown): string[] => Array.isArray(value) ? value.filter(nonEmptyString) : []

const calendarDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/
const isoTimestampPattern = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/

const isCalendarDate = (value: unknown): value is string => {
  if (!nonEmptyString(value)) return false
  const match = calendarDatePattern.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12) return false
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return day >= 1 && day <= daysInMonth[month - 1]
}

const isIsoTimestamp = (value: unknown): value is string => {
  if (!nonEmptyString(value)) return false
  const match = isoTimestampPattern.exec(value)
  return Boolean(match && isCalendarDate(match[1]) && !Number.isNaN(Date.parse(value)))
}

const isHttpUrl = (value: unknown): value is string => {
  if (!nonEmptyString(value) || value !== value.trim()) return false
  try {
    const parsed = new URL(value)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0
  } catch {
    return false
  }
}

const httpUrlArray = (value: unknown): value is string[] => Array.isArray(value) && value.length > 0 && value.every(isHttpUrl)
const isSafeRelativePath = (value: unknown): value is string => nonEmptyString(value)
  && value === value.trim()
  && !value.startsWith('/')
  && !value.includes('..')
  && !/^[a-z][a-z\d+.-]*:/i.test(value)
const optionalRelativePaths = (value: unknown): value is string[] => value === undefined || (Array.isArray(value) && value.every(isSafeRelativePath))

const confidenceFrom = (value: unknown): Confidence => {
  const label = nonEmptyString(value) ? value.toLowerCase() : ''
  if (label.startsWith('high')) return 'high'
  if (label.includes('medium')) return 'medium'
  return 'low'
}

const evidenceSummary = (evidence: RecordValue, risks: string[], localArtifacts: string[], nextAction: string) => {
  const sections = [
    ...optionalStrings(evidence.verified_platform_facts).map((item) => `Verified: ${item}`),
    ...optionalStrings(evidence.third_party_observations).map((item) => `Observed: ${item}`),
    ...(nonEmptyString(evidence.account_specific_hypothesis) ? [`Hypothesis: ${evidence.account_specific_hypothesis}`] : []),
    ...localArtifacts.map((item) => `Local proof lead: ${item}`),
    ...risks.map((item) => `Boundary: ${item}`),
    `Next verification/action: ${nextAction}`,
  ]
  return sections.join('\n')
}

export const importRadarPacket = (existing: ResearchPacket[], input: unknown, importedAt = new Date().toISOString()): RadarImportResult => {
  const errors: string[] = []
  if (!isRecord(input)) return { ok: false, errors: ['Radar packet must be a JSON object.'] }
  if (input.packet_type !== 'daily_market_radar') errors.push('packet_type must equal daily_market_radar.')
  if (!nonEmptyString(input.packet_date)) errors.push('packet_date is required.')
  else if (!isCalendarDate(input.packet_date)) errors.push('packet_date must be a valid YYYY-MM-DD calendar date.')
  if (!nonEmptyString(input.generated_at)) errors.push('generated_at is required.')
  else if (!isIsoTimestamp(input.generated_at)) errors.push('generated_at must be a valid ISO 8601 timestamp with a timezone.')
  if (!Array.isArray(input.candidate_wedges) || input.candidate_wedges.length === 0) errors.push('candidate_wedges must contain at least one wedge.')

  const wedges = Array.isArray(input.candidate_wedges) ? input.candidate_wedges : []
  wedges.forEach((value, index) => {
    const prefix = `candidate_wedges[${index}]`
    if (!isRecord(value)) { errors.push(`${prefix} must be an object.`); return }
    if (!nonEmptyString(value.id)) errors.push(`${prefix}.id is required.`)
    if (!nonEmptyString(value.thesis)) errors.push(`${prefix}.thesis is required.`)
    if (!httpUrlArray(value.source_urls)) errors.push(`${prefix}.source_urls must contain at least one valid HTTP(S) source URL.`)
    if (!optionalRelativePaths(value.local_artifact_paths)) errors.push(`${prefix}.local_artifact_paths must contain only safe workspace-relative paths.`)
    if (!nonEmptyString(value.why_now)) errors.push(`${prefix}.why_now is required.`)
    if (!isRecord(value.evidence)) errors.push(`${prefix}.evidence is required.`)
    if (!nonEmptyString(value.expiry_review_date)) errors.push(`${prefix}.expiry_review_date is required.`)
    else if (!isCalendarDate(value.expiry_review_date)) errors.push(`${prefix}.expiry_review_date must be a valid YYYY-MM-DD calendar date.`)
    if (!nonEmptyString(value.exact_next_research_or_creation_action)) errors.push(`${prefix}.exact_next_research_or_creation_action is required.`)
  })
  if (errors.length) return { ok: false, errors }

  const next = [...existing]
  let acceptedCount = 0
  let updatedCount = 0
  let skippedCount = 0
  for (const raw of wedges as RecordValue[]) {
    const evidence = raw.evidence as RecordValue
    const id = `radar-inbox:${String(raw.id)}`
    const priorIndex = next.findIndex((item) => item.id === id)
    const prior = priorIndex >= 0 ? next[priorIndex] : null
    const reviewDate = String(raw.expiry_review_date)
    const packet: ResearchPacket = {
      id,
      question: String(raw.thesis),
      audienceProblem: String(raw.why_now),
      sources: [...(raw.source_urls as string[])],
      claimsEvidence: evidenceSummary(evidence, optionalStrings(raw.risks), optionalStrings(raw.local_artifact_paths), String(raw.exact_next_research_or_creation_action)),
      confidence: confidenceFrom(evidence.confidence_label),
      reviewDate,
      connectedContentIds: prior?.connectedContentIds ?? [],
      status: reviewDate < importedAt.slice(0, 10) ? 'expired' : 'ready',
      label: 'real',
      environmentClass: 'real',
    }
    if (priorIndex < 0) {
      next.push(packet)
      acceptedCount += 1
    } else if (JSON.stringify(prior) === JSON.stringify(packet)) {
      skippedCount += 1
    } else {
      next[priorIndex] = packet
      updatedCount += 1
    }
  }

  const packetDate = String(input.packet_date)
  const generatedAt = String(input.generated_at)
  return {
    ok: true,
    researchPackets: next,
    receipt: {
      id: `radar-import:${packetDate}:${importedAt}`,
      packetDate,
      generatedAt,
      importedAt,
      acceptedCount,
      updatedCount,
      skippedCount,
      sourcePath: SOURCE_PATH,
      provenance: 'local_radar_inbox',
      errors: [],
      environmentClass: 'real',
    },
  }
}
