import type { Measurement, Checkpoint, Provenance } from './types'

export const MEASUREMENT_CSV_HEADERS = [
  'post_id', 'experiment_id', 'captured_at', 'checkpoint', 'impressions', 'members_reached', 'reactions', 'comments',
  'substantive_comments', 'reposts', 'saves', 'sends', 'link_clicks', 'profile_views_from_content',
  'followers_gained_from_content', 'video_plays', 'video_viewers', 'video_watch_ms', 'non_follower_reach',
  'provenance', 'evidence_note',
] as const

const numericFields = [
  'impressions', 'members_reached', 'reactions', 'comments', 'substantive_comments', 'reposts', 'saves', 'sends',
  'link_clicks', 'profile_views_from_content', 'followers_gained_from_content', 'video_plays', 'video_viewers',
  'video_watch_ms', 'non_follower_reach',
] as const

const checkpoints = new Set<Checkpoint>(['1h', '6h', '24h', '72h', '7d', 'manual'])
const provenances = new Set<Provenance>(['manual', 'csv', 'screenshot', 'official_api', 'owner_export'])

export interface CsvError {
  row: number
  message: string
}

const parseCsvRows = (input: string) => {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index]
    if (character === '"') {
      if (quoted && input[index + 1] === '"') {
        cell += '"'
        index += 1
      } else {
        quoted = !quoted
      }
    } else if (character === ',' && !quoted) {
      row.push(cell)
      cell = ''
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && input[index + 1] === '\n') index += 1
      row.push(cell)
      if (row.some((value) => value.length)) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += character
    }
  }
  row.push(cell)
  if (row.some((value) => value.length)) rows.push(row)
  return rows
}

const numberOrNull = (value: string) => value.trim() === '' ? null : Number(value)

export const parseMeasurementCsv = (input: string): { rows: Measurement[]; errors: CsvError[] } => {
  const parsed = parseCsvRows(input.trim())
  if (!parsed.length) return { rows: [], errors: [{ row: 1, message: 'CSV is empty.' }] }
  const headers = parsed[0].map((header) => header.trim())
  const missing = MEASUREMENT_CSV_HEADERS.filter((header) => !headers.includes(header))
  if (missing.length) return { rows: [], errors: [{ row: 1, message: `Missing headers: ${missing.join(', ')}` }] }

  const errors: CsvError[] = []
  const output: Measurement[] = []
  const collisions = new Set<string>()

  for (let index = 1; index < parsed.length; index += 1) {
    const source = Object.fromEntries(headers.map((header, position) => [header, parsed[index][position]?.trim() ?? '']))
    const rowNumber = index + 1
    for (const required of ['post_id', 'captured_at', 'checkpoint', 'provenance']) {
      if (!source[required]) errors.push({ row: rowNumber, message: `${required} is required.` })
    }
    if (source.captured_at && Number.isNaN(Date.parse(source.captured_at))) errors.push({ row: rowNumber, message: 'captured_at must be a valid timestamp.' })
    if (source.checkpoint && !checkpoints.has(source.checkpoint as Checkpoint)) errors.push({ row: rowNumber, message: 'checkpoint must be 1h, 6h, 24h, 72h, 7d, or manual.' })
    if (source.provenance && !provenances.has(source.provenance as Provenance)) errors.push({ row: rowNumber, message: 'provenance must be manual, csv, screenshot, official_api, or owner_export.' })
    for (const field of numericFields) {
      const value = source[field]
      if (value !== '' && (!/^\d+$/.test(value) || Number(value) < 0)) errors.push({ row: rowNumber, message: `${field} must be blank or a non-negative integer.` })
    }
    const collision = `${source.post_id}|${source.captured_at}|${source.checkpoint}`
    if (collisions.has(collision)) errors.push({ row: rowNumber, message: 'Duplicate post_id, captured_at, and checkpoint collision.' })
    collisions.add(collision)

    const rowHasError = errors.some((error) => error.row === rowNumber)
    if (!rowHasError) {
      output.push({
        id: `csv-${rowNumber}-${source.post_id}-${source.checkpoint}`,
        postId: source.post_id,
        experimentId: source.experiment_id || null,
        capturedAt: new Date(source.captured_at).toISOString(),
        checkpoint: source.checkpoint as Checkpoint,
        impressions: numberOrNull(source.impressions),
        membersReached: numberOrNull(source.members_reached),
        reactions: numberOrNull(source.reactions),
        comments: numberOrNull(source.comments),
        substantiveComments: numberOrNull(source.substantive_comments),
        reposts: numberOrNull(source.reposts),
        saves: numberOrNull(source.saves),
        sends: numberOrNull(source.sends),
        linkClicks: numberOrNull(source.link_clicks),
        profileViewsFromContent: numberOrNull(source.profile_views_from_content),
        followersGainedFromContent: numberOrNull(source.followers_gained_from_content),
        videoPlays: numberOrNull(source.video_plays),
        videoViewers: numberOrNull(source.video_viewers),
        videoWatchMs: numberOrNull(source.video_watch_ms),
        nonFollowerReach: numberOrNull(source.non_follower_reach),
        provenance: source.provenance as Provenance,
        evidenceNote: source.evidence_note,
        qualityFlag: 'unverified',
      })
    }
  }
  return errors.length ? { rows: [], errors } : { rows: output, errors: [] }
}

const csvCell = (value: string | number | null) => {
  if (value === null) return ''
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export const measurementsToCsv = (measurements: Measurement[]) => {
  const rows = measurements.map((measurement) => [
    measurement.postId, measurement.experimentId ?? '', measurement.capturedAt, measurement.checkpoint, measurement.impressions,
    measurement.membersReached, measurement.reactions, measurement.comments, measurement.substantiveComments, measurement.reposts,
    measurement.saves, measurement.sends, measurement.linkClicks, measurement.profileViewsFromContent,
    measurement.followersGainedFromContent, measurement.videoPlays, measurement.videoViewers, measurement.videoWatchMs,
    measurement.nonFollowerReach, measurement.provenance, measurement.evidenceNote,
  ].map(csvCell).join(','))
  return [MEASUREMENT_CSV_HEADERS.join(','), ...rows].join('\n')
}

export const measurementCsvTemplate = () => `${MEASUREMENT_CSV_HEADERS.join(',')}\n`
