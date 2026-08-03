import type { AnalyticsImportReceipt, AppState, Checkpoint, ContentPiece, FunnelStage, Measurement, PublicationReceipt } from './types'
import { importHistoricalPublication } from './linkedinTracking'
import { approveExactPublication, p02ApprovalBlockers } from './ownerPolicy'

const key = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
const text = (value: unknown) => String(value ?? '').trim()
const numeric = (value: unknown) => {
  if (value === null || value === undefined || text(value) === '') return null
  const parsed = Number(String(value).replaceAll(',', ''))
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : Number.NaN
}
const id = (prefix: string) => `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`

const aliases: Record<string, string[]> = {
  post_url: ['post_url', 'url', 'post_link', 'linkedin_post_url', 'link', 'link_to_post', 'permalink'],
  post_id: ['post_id', 'id', 'content_id'],
  title: ['title', 'post_title', 'content_title', 'post', 'hook'],
  published_at: ['published_at', 'published_date', 'date', 'posted_at', 'created_at', 'post_date'],
  captured_at: ['captured_at', 'analytics_date', 'snapshot_at', 'snapshot_date'],
  checkpoint: ['checkpoint', 'measurement_checkpoint', 'age_checkpoint'],
  funnel_stage: ['funnel_stage', 'funnel', 'stage'],
  brand_pillar: ['brand_pillar', 'pillar', 'brand_pillar_id'],
  exact_final_copy: ['exact_final_copy', 'final_copy', 'caption'],
  publication_approved: ['publication_approved', 'approved'],
  approved_by: ['approved_by', 'approver'],
  approved_at: ['approved_at', 'approval_timestamp'],
  environment_class: ['environment_class', 'environment'],
  platform_publication_id: ['platform_publication_id', 'linkedin_post_urn', 'post_urn'],
  impressions: ['impressions', 'views', 'post_impressions', 'impression_count'],
  members_reached: ['members_reached', 'reach', 'unique_viewers', 'unique_impressions'],
  reactions: ['reactions', 'likes'],
  comments: ['comments'],
  substantive_comments: ['substantive_comments', 'qualified_comments'],
  reposts: ['reposts', 'shares', 'reshares'],
  saves: ['saves', 'post_saves'],
  sends: ['sends', 'post_sends'],
  link_clicks: ['link_clicks', 'visits_to_links', 'external_link_clicks', 'clicks'],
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

export const importPostRegistryRows = (state: AppState, rows: unknown[][], fileName: string, sheet: string): { posts: ContentPiece[]; publications: PublicationReceipt[]; measurements: Measurement[]; receipt: AnalyticsImportReceipt | null; errors: string[] } => {
  if (state.workspaceMode !== 'real') return { posts: [], publications: [], measurements: [], receipt: null, errors: ['Historical publication imports are accepted only inside the isolated REAL workspace.'] }
  if (rows.length < 2) return { posts: [], publications: [], measurements: [], receipt: null, errors: ['Workbook has no data rows.'] }
  const headers = rows[0].map(key)
  if (!aliases.post_url.some((name) => headers.includes(name))) return { posts: [], publications: [], measurements: [], receipt: null, errors: ['Missing post_url (or URL/post_link) column.'] }
  const errors: string[] = []
  const posts: ContentPiece[] = []
  const publications: PublicationReceipt[] = []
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

    const currentState = { ...state, contentPieces: [...state.contentPieces, ...posts], publications: [...state.publications, ...publications] }
    const existing = currentState.contentPieces.find((piece) => canonicalPostUrl(piece.publicPostUrl) === postUrl)
    const postId = existing?.id ?? (text(find(record, 'post_id')) || id('registry-post'))
    const publishedAt = rawPublished ? new Date(rawPublished).toISOString() : null
    if (existing) {
      const publication = currentState.publications.find((item) => item.id === existing.publicationReceiptId && item.contentPieceId === existing.id && item.canonicalUrl === postUrl)
      if ((existing.environmentClass ?? existing.label) !== 'real' || !publication || publication.exactFinalCopy !== existing.finalCopy || p02ApprovalBlockers(currentState, existing).length) {
        errors.push(`Row ${index + 2}: existing post is missing matching REAL publication identity and exact P02 approval.`)
        return
      }
    } else {
      const exactFinalCopy = String(find(record, 'exact_final_copy') ?? '')
      const approvedBy = text(find(record, 'approved_by'))
      const approvedAt = text(find(record, 'approved_at'))
      if (!publishedAt) errors.push(`Row ${index + 2}: published_at is required for a new historical publication.`)
      if (!exactFinalCopy.trim()) errors.push(`Row ${index + 2}: exact_final_copy is required for a new historical publication.`)
      if (!['true', 'yes', 'approved'].includes(key(find(record, 'publication_approved')))) errors.push(`Row ${index + 2}: publication_approved must explicitly be true/yes/approved.`)
      if (!approvedBy || !approvedAt || Number.isNaN(Date.parse(approvedAt))) errors.push(`Row ${index + 2}: approved_by and a valid approved_at are required.`)
      if (key(find(record, 'environment_class')) !== 'real') errors.push(`Row ${index + 2}: environment_class must be REAL.`)
      if (errors.some((error) => error.startsWith(`Row ${index + 2}:`))) return
      const draft: ContentPiece = {
        id: postId, title: text(find(record, 'title')) || `Imported LinkedIn post ${index + 1}`, personaId: state.personas[0]?.id,
        narrative: 'Imported from the owner-maintained post registry.', patternIds: [], draft: exactFinalCopy, finalCopy: exactFinalCopy,
        sourceMaterialIds: [], icpId: '', valuePropositionId: '', format: 'text', imageReferences: [], assetBrief: '', claimChecks: [],
        feedback: 'Historical publication imported through exact identity, P02 approval and environment validation.', approvalStatus: 'ready', approvalAuditNote: '',
        scheduledAt: publishedAt, publishedAt: null, publicPostUrl: '', label: 'real', environmentClass: 'real', trackingStatus: 'not_posted',
        funnelStage: (rawStage || 'tofu') as FunnelStage, brandPillarId: text(find(record, 'brand_pillar')) || state.brandPillars[0]?.id,
        distributionGoal: '', candidateBatchId: null, archetype: null, candidateStatus: 'standalone', championScore: null, formatRationale: '',
      }
      try {
        const approved = approveExactPublication(currentState, draft, approvedBy, new Date(approvedAt).toISOString())
        const imported = importHistoricalPublication(currentState, approved, { publicPostUrl: postUrl, publishedAt: publishedAt!, linkedinPostUrn: text(find(record, 'platform_publication_id')) || undefined }, approvedAt)
        const importedPiece = imported.contentPieces.find((item) => item.id === postId)!
        posts.push(importedPiece)
        publications.push(imported.publications.find((item) => item.id === importedPiece.publicationReceiptId)!)
      } catch (error) {
        errors.push(`Row ${index + 2}: ${error instanceof Error ? error.message : 'historical publication validation failed.'}`)
        return
      }
    }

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
      else measurements.push({ id: id('registry-measurement'), postId, experimentId: state.experiments.find((experiment) => experiment.contentPieceId === postId)?.id ?? null, capturedAt: normalizedCaptured, checkpoint: rawCheckpoint as Checkpoint, ...values, provenance: 'owner_export', evidenceNote: `Owner-authorized import from ${fileName} · ${sheet}.`, qualityFlag: 'verified', environmentClass: 'real' })
    }
  })

  if (errors.length) return { posts: [], publications: [], measurements: [], receipt: null, errors }
  const receipt: AnalyticsImportReceipt = { id: id('import'), fileName, sheet, mappedColumns: headers, rowCount: rows.length - 1, acceptedCount: rows.length - 1, rejectedCount: 0, importedAt: new Date().toISOString(), provenance: fileName.toLowerCase().endsWith('.xlsx') ? 'xlsx' : 'csv', errors: [], createdPostCount: posts.length, createdMeasurementCount: measurements.length, skippedCount, environmentClass: 'real' }
  return { posts, publications, measurements, receipt, errors: [] }
}
