import type { AnalyticsImportReceipt, AppState, Checkpoint, ContentPiece, FunnelStage, Measurement } from './types'

const key = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
const text = (value: unknown) => String(value ?? '').trim()
const numeric = (value: unknown) => {
  if (value === null || value === undefined || text(value) === '') return null
  const parsed = Number(String(value).replaceAll(',', ''))
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : Number.NaN
}
const id = (prefix: string) => `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`

const aliases: Record<string, string[]> = {
  post_url: ['post_url', 'url', 'post_link', 'linkedin_post_url', 'link'],
  post_id: ['post_id', 'id', 'content_id'],
  title: ['title', 'post_title', 'hook'],
  published_at: ['published_at', 'published_date', 'date', 'posted_at'],
  captured_at: ['captured_at', 'analytics_date', 'snapshot_at'],
  checkpoint: ['checkpoint', 'measurement_checkpoint', 'age_checkpoint'],
  funnel_stage: ['funnel_stage', 'funnel', 'stage'],
  brand_pillar: ['brand_pillar', 'pillar', 'brand_pillar_id'],
  impressions: ['impressions', 'views', 'post_impressions'],
  members_reached: ['members_reached', 'reach', 'unique_viewers'],
  reactions: ['reactions', 'likes'],
  comments: ['comments'],
  substantive_comments: ['substantive_comments', 'qualified_comments'],
  reposts: ['reposts', 'shares'],
  saves: ['saves'],
  sends: ['sends'],
  link_clicks: ['link_clicks', 'visits_to_links', 'external_link_clicks'],
  profile_views: ['profile_views', 'profile_views_from_content'],
  followers_gained: ['followers_gained', 'followers_gained_from_content', 'new_followers'],
  video_plays: ['video_plays', 'video_views'],
  video_viewers: ['video_viewers', 'unique_video_viewers'],
  video_watch_ms: ['video_watch_ms', 'watch_time_ms'],
  non_follower_reach: ['non_follower_reach', 'out_of_network_reach'],
}

const find = (record: Record<string, unknown>, canonical: string) => aliases[canonical].map((name) => record[name]).find((value) => value !== undefined)
const checkpoints = new Set<Checkpoint>(['1h', '6h', '24h', '72h', '7d', 'manual'])
const metricFields = ['impressions', 'members_reached', 'reactions', 'comments', 'substantive_comments', 'reposts', 'saves', 'sends', 'link_clicks', 'profile_views', 'followers_gained', 'video_plays', 'video_viewers', 'video_watch_ms', 'non_follower_reach'] as const

const canonicalPostUrl = (value: string) => {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || !/^(www\.)?linkedin\.com$/i.test(url.hostname)) return null
    if (!/^\/(posts\/|feed\/update\/|pulse\/|newsletter\/)/i.test(url.pathname)) return null
    return `${url.origin}${url.pathname.replace(/\/$/, '')}`
  } catch {
    return null
  }
}

export const parseRegistryCsv = (input: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index]
    if (character === '"') {
      if (quoted && input[index + 1] === '"') { cell += '"'; index += 1 } else quoted = !quoted
    } else if (character === ',' && !quoted) { row.push(cell); cell = '' }
    else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && input[index + 1] === '\n') index += 1
      row.push(cell)
      if (row.some((value) => value.trim())) rows.push(row)
      row = []; cell = ''
    } else cell += character
  }
  row.push(cell)
  if (row.some((value) => value.trim())) rows.push(row)
  return rows
}

export const importPostRegistryRows = (state: AppState, rows: unknown[][], fileName: string, sheet: string): { posts: ContentPiece[]; measurements: Measurement[]; receipt: AnalyticsImportReceipt | null; errors: string[] } => {
  if (rows.length < 2) return { posts: [], measurements: [], receipt: null, errors: ['Workbook has no data rows.'] }
  const headers = rows[0].map(key)
  if (!aliases.post_url.some((name) => headers.includes(name))) return { posts: [], measurements: [], receipt: null, errors: ['Missing post_url (or URL/post_link) column.'] }
  const errors: string[] = []
  const posts: ContentPiece[] = []
  const measurements: Measurement[] = []
  const seen = new Set<string>()
  let skippedCount = 0

  rows.slice(1).forEach((row, index) => {
    if (!row.some((value) => text(value))) return
    const record = Object.fromEntries(headers.map((header, column) => [header, row[column]]))
    const suppliedPostUrl = text(find(record, 'post_url'))
    const postUrl = canonicalPostUrl(suppliedPostUrl)
    if (!postUrl) errors.push(`Row ${index + 2}: post_url must be a public LinkedIn post URL.`)
    const rawPublished = text(find(record, 'published_at'))
    if (rawPublished && Number.isNaN(Date.parse(rawPublished))) errors.push(`Row ${index + 2}: published_at is invalid.`)
    const rawCaptured = text(find(record, 'captured_at'))
    const hasMetrics = metricFields.some((metric) => text(find(record, metric)) !== '')
    if (hasMetrics && !rawCaptured) errors.push(`Row ${index + 2}: captured_at is required when metrics are supplied.`)
    if (rawCaptured && Number.isNaN(Date.parse(rawCaptured))) errors.push(`Row ${index + 2}: captured_at is invalid.`)
    const rawCheckpoint = key(find(record, 'checkpoint')) || 'manual'
    if (!checkpoints.has(rawCheckpoint as Checkpoint)) errors.push(`Row ${index + 2}: checkpoint must be 1h, 6h, 24h, 72h, 7d, or manual.`)
    const normalizedCaptured = rawCaptured && !Number.isNaN(Date.parse(rawCaptured)) ? new Date(rawCaptured).toISOString() : ''
    const rowIdentity = `${postUrl ?? suppliedPostUrl}|${normalizedCaptured}|${rawCheckpoint}`
    if (seen.has(rowIdentity)) errors.push(`Row ${index + 2}: duplicate post_url, captured_at, and checkpoint.`)
    seen.add(rowIdentity)
    const rawStage = key(find(record, 'funnel_stage'))
    if (rawStage && !['tofu', 'mofu', 'bofu'].includes(rawStage)) errors.push(`Row ${index + 2}: funnel_stage must be tofu, mofu, or bofu.`)
    for (const metric of metricFields) {
      if (Number.isNaN(numeric(find(record, metric)))) errors.push(`Row ${index + 2}: ${metric} must be blank or a non-negative number.`)
    }
    if (errors.some((error) => error.startsWith(`Row ${index + 2}:`))) return
    if (!postUrl) return

    const existing = state.contentPieces.find((piece) => canonicalPostUrl(piece.publicPostUrl) === postUrl) ?? posts.find((piece) => piece.publicPostUrl === postUrl)
    const postId = existing?.id ?? (text(find(record, 'post_id')) || id('registry-post'))
    const publishedAt = rawPublished ? new Date(rawPublished).toISOString() : null
    if (!existing) posts.push({
      id: postId,
      title: text(find(record, 'title')) || `Imported LinkedIn post ${index + 1}`,
      personaId: state.personas[0]?.id,
      narrative: 'Imported from the owner-maintained post registry.',
      patternIds: [],
      draft: '',
      finalCopy: '',
      sourceMaterialIds: [],
      icpId: '',
      valuePropositionId: '',
      format: 'text',
      imageReferences: [],
      assetBrief: '',
      claimChecks: [],
      feedback: 'Copy and source ledger require owner review after registry import.',
      approvalStatus: 'draft',
      approvalAuditNote: '',
      scheduledAt: publishedAt,
      publishedAt,
      publicPostUrl: postUrl,
      label: state.workspaceMode,
      trackingStatus: publishedAt ? 'awaiting_connection' : 'not_posted',
      funnelStage: (rawStage || 'tofu') as FunnelStage,
      brandPillarId: text(find(record, 'brand_pillar')) || state.brandPillars[0]?.id,
      distributionGoal: '',
      candidateBatchId: null,
      archetype: null,
      candidateStatus: 'standalone',
      championScore: null,
      formatRationale: '',
    })

    const values = {
      impressions: numeric(find(record, 'impressions')),
      membersReached: numeric(find(record, 'members_reached')),
      reactions: numeric(find(record, 'reactions')),
      comments: numeric(find(record, 'comments')),
      substantiveComments: numeric(find(record, 'substantive_comments')),
      reposts: numeric(find(record, 'reposts')),
      saves: numeric(find(record, 'saves')),
      sends: numeric(find(record, 'sends')),
      linkClicks: numeric(find(record, 'link_clicks')),
      profileViewsFromContent: numeric(find(record, 'profile_views')),
      followersGainedFromContent: numeric(find(record, 'followers_gained')),
      videoPlays: numeric(find(record, 'video_plays')),
      videoViewers: numeric(find(record, 'video_viewers')),
      videoWatchMs: numeric(find(record, 'video_watch_ms')),
      nonFollowerReach: numeric(find(record, 'non_follower_reach')),
    }
    if (Object.values(values).some((value) => value !== null)) {
      const duplicate = state.measurements.some((measurement) => measurement.postId === postId && measurement.capturedAt === normalizedCaptured && measurement.checkpoint === rawCheckpoint)
        || measurements.some((measurement) => measurement.postId === postId && measurement.capturedAt === normalizedCaptured && measurement.checkpoint === rawCheckpoint)
      if (duplicate) skippedCount += 1
      else measurements.push({ id: id('registry-measurement'), postId, experimentId: state.experiments.find((experiment) => experiment.contentPieceId === postId)?.id ?? null, capturedAt: normalizedCaptured, checkpoint: rawCheckpoint as Checkpoint, ...values, provenance: 'owner_export', evidenceNote: `Owner-authorized import from ${fileName} · ${sheet}.`, qualityFlag: 'verified' })
    }
  })

  if (errors.length) return { posts: [], measurements: [], receipt: null, errors }
  const receipt: AnalyticsImportReceipt = { id: id('import'), fileName, sheet, mappedColumns: headers, rowCount: rows.length - 1, acceptedCount: rows.length - 1, rejectedCount: 0, importedAt: new Date().toISOString(), provenance: fileName.toLowerCase().endsWith('.xlsx') ? 'xlsx' : 'csv', errors: [], createdPostCount: posts.length, createdMeasurementCount: measurements.length, skippedCount }
  return { posts, measurements, receipt, errors: [] }
}
