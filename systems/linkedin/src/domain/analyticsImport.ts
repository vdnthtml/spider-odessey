import type { AnalyticsImportReceipt, AppState, ContentPiece, Measurement } from './types'

export type ImportProvenance = AnalyticsImportReceipt['provenance']
export interface ImportOutcome { state: AppState; receipt: AnalyticsImportReceipt; warnings: string[] }

const normalizeHeader = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
const aliases: Record<string, string[]> = {
  postUrl: ['post_url', 'post_link', 'link_to_post', 'url', 'permalink'],
  title: ['title', 'post_title', 'content_title', 'post'],
  publishedAt: ['published_at', 'published_date', 'date', 'created_at', 'post_date'],
  capturedAt: ['captured_at', 'snapshot_date', 'analytics_date'],
  impressions: ['impressions', 'impression_count'],
  membersReached: ['members_reached', 'unique_impressions', 'reach'],
  reactions: ['reactions', 'likes'],
  comments: ['comments'],
  reposts: ['reposts', 'reshares', 'shares'],
  saves: ['saves', 'post_saves'],
  sends: ['sends', 'post_sends'],
  linkClicks: ['link_clicks', 'clicks'],
  profileViews: ['profile_views_from_content', 'profile_views'],
  followersGained: ['followers_gained_from_content', 'followers_gained', 'new_followers'],
}

const numberOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(String(value).replaceAll(',', '').replace('%', '').trim())
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

const isoOrNull = (value: unknown) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const findHeader = (rows: unknown[][]) => {
  for (let rowIndex = 0; rowIndex < Math.min(rows.length, 15); rowIndex += 1) {
    const normalized = rows[rowIndex].map(normalizeHeader)
    const hasUrl = aliases.postUrl.some((alias) => normalized.includes(alias))
    const hasMetric = aliases.impressions.some((alias) => normalized.includes(alias))
    if (hasUrl || hasMetric) return { rowIndex, normalized }
  }
  return null
}

const column = (headers: string[], key: keyof typeof aliases) => {
  const candidates = aliases[key]
  return headers.findIndex((header) => candidates.includes(header))
}
const cell = (row: unknown[], index: number) => index >= 0 ? row[index] : null

const importedPost = (state: AppState, url: string, title: string, publishedAt: string | null): ContentPiece => ({
  id: `imported-${crypto.randomUUID()}`,
  title: title || 'Imported LinkedIn post',
  draft: '',
  finalCopy: '',
  sourceMaterialIds: [],
  icpId: '',
  valuePropositionId: '',
  format: 'text',
  imageReferences: [],
  assetBrief: '',
  claimChecks: [],
  feedback: 'Owner-authorized analytics import. Attach sources before reusing this post as proof.',
  approvalStatus: 'approved',
  approvalAuditNote: 'Imported as a historical published record; not approved as a reusable claim source.',
  scheduledAt: publishedAt,
  publishedAt,
  publicPostUrl: url,
  label: 'real',
  trackingStatus: 'tracking',
  lastTrackedAt: null,
  nextTrackingAt: null,
  funnelStage: 'mofu',
  brandPillarId: state.brandPillars[0]?.id ?? '',
  distributionGoal: 'Historical account learning',
  candidateBatchId: null,
  archetype: null,
  candidateStatus: 'standalone',
  championScore: null,
  formatRationale: 'Imported history; classify after source review.',
})

export const parseCsvRows = (text: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []; let value = ''; let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { value += '"'; index += 1 }
      else if (char === '"') quoted = false
      else value += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(value); value = '' }
    else if (char === '\n') { row.push(value.replace(/\r$/, '')); rows.push(row); row = []; value = '' }
    else value += char
  }
  if (value || row.length) { row.push(value.replace(/\r$/, '')); rows.push(row) }
  return rows.filter((entry) => entry.some((item) => item.trim()))
}

export const importAnalyticsRows = (state: AppState, rows: unknown[][], fileName: string, provenance: ImportProvenance, now = new Date()): ImportOutcome => {
  const header = findHeader(rows)
  if (!header) throw new Error('No post URL or analytics header was found. Use the template or a LinkedIn combined-post export.')
  const headers = header.normalized
  const indexes = Object.fromEntries(Object.keys(aliases).map((key) => [key, column(headers, key as keyof typeof aliases)])) as Record<keyof typeof aliases, number>
  const contentPieces = [...state.contentPieces]
  const measurements = [...state.measurements]
  const warnings: string[] = []
  let acceptedCount = 0; let rejectedCount = 0

  for (const row of rows.slice(header.rowIndex + 1)) {
    if (!row.some((value) => String(value ?? '').trim())) continue
    const url = String(cell(row, indexes.postUrl) ?? '').trim()
    if (!url || !/^https:\/\/(www\.)?linkedin\.com\/(posts|feed\/update)\//i.test(url)) { rejectedCount += 1; warnings.push('Rejected a row without a valid LinkedIn post URL.'); continue }
    const title = String(cell(row, indexes.title) ?? '').trim()
    const publishedAt = isoOrNull(cell(row, indexes.publishedAt))
    let post = contentPieces.find((piece) => piece.publicPostUrl === url)
    if (!post) { post = importedPost(state, url, title, publishedAt); contentPieces.push(post) }
    else if (!post.publishedAt && publishedAt) { post = { ...post, publishedAt, trackingStatus: 'tracking' }; contentPieces[contentPieces.findIndex((piece) => piece.id === post?.id)] = post }

    const metrics = {
      impressions: numberOrNull(cell(row, indexes.impressions)),
      membersReached: numberOrNull(cell(row, indexes.membersReached)),
      reactions: numberOrNull(cell(row, indexes.reactions)),
      comments: numberOrNull(cell(row, indexes.comments)),
      reposts: numberOrNull(cell(row, indexes.reposts)),
      saves: numberOrNull(cell(row, indexes.saves)),
      sends: numberOrNull(cell(row, indexes.sends)),
      linkClicks: numberOrNull(cell(row, indexes.linkClicks)),
      profileViewsFromContent: numberOrNull(cell(row, indexes.profileViews)),
      followersGainedFromContent: numberOrNull(cell(row, indexes.followersGained)),
    }
    if (Object.values(metrics).some((value) => value !== null)) {
      const capturedAt = isoOrNull(cell(row, indexes.capturedAt)) ?? now.toISOString()
      const duplicate = measurements.some((measurement) => measurement.postId === post.id && measurement.capturedAt === capturedAt && measurement.provenance === 'owner_export')
      if (!duplicate) measurements.push({
        id: `measurement-${crypto.randomUUID()}`, postId: post.id, experimentId: null, capturedAt, checkpoint: 'manual',
        impressions: metrics.impressions, membersReached: metrics.membersReached, reactions: metrics.reactions, comments: metrics.comments,
        substantiveComments: null, reposts: metrics.reposts, saves: metrics.saves, sends: metrics.sends, linkClicks: metrics.linkClicks,
        profileViewsFromContent: metrics.profileViewsFromContent, followersGainedFromContent: metrics.followersGainedFromContent,
        videoPlays: null, videoViewers: null, videoWatchMs: null, nonFollowerReach: null, provenance: 'owner_export',
        evidenceNote: `${fileName} · owner-authorized import`, qualityFlag: 'verified',
      } satisfies Measurement)
    }
    acceptedCount += 1
  }

  const receipt: AnalyticsImportReceipt = { id: `import-${crypto.randomUUID()}`, fileName, sheet: 'first-sheet', mappedColumns: headers.filter(Boolean), importedAt: now.toISOString(), rowCount: acceptedCount + rejectedCount, acceptedCount, rejectedCount, provenance, errors: warnings }
  return { state: { ...state, contentPieces, measurements, analyticsImportReceipts: [...state.analyticsImportReceipts, receipt] }, receipt, warnings: [...new Set(warnings)] }
}
