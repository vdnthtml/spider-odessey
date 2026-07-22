import type { AppState, Checkpoint, ContentPiece, Measurement, PostAnalyticsSnapshot, ProfileAnalyticsSnapshot, PublishedCreativeSnapshot } from './types'
import { approvalBlockers, contentApprovalDigest } from './personalBrand'

const DAY_MS = 24 * 60 * 60 * 1000
const MEASUREMENT_CHECKPOINTS = [
  { checkpoint: '1h', hours: 1 },
  { checkpoint: '24h', hours: 24 },
  { checkpoint: '72h', hours: 72 },
  { checkpoint: '7d', hours: 168 },
] as const satisfies ReadonlyArray<{ checkpoint: Checkpoint; hours: number }>

export interface ConnectorStatus {
  configured: boolean
  analyticsApproved: boolean
  connected: boolean
  profileName: string
  scopes: string[]
  profileAnalyticsApproved?: boolean
  supportsPostAnalytics?: boolean
  supportsFollowerAnalytics?: boolean
  message: string
}

export const nextDailySync = (from: string | Date) => new Date(new Date(from).getTime() + DAY_MS).toISOString()

export const exclusiveEndDate = (inclusiveEndDate: string) => {
  const date = new Date(`${inclusiveEndDate}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) throw new Error('A valid sprint deadline is required for LinkedIn analytics.')
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

export const upsertProfileSnapshot = (snapshots: ProfileAnalyticsSnapshot[], incoming: ProfileAnalyticsSnapshot) => {
  const key = `${incoming.capturedAt.slice(0, 10)}:${incoming.dateRange.start}:${incoming.dateRange.end}`
  return [...snapshots.filter((snapshot) => `${snapshot.capturedAt.slice(0, 10)}:${snapshot.dateRange?.start ?? 'legacy'}:${snapshot.dateRange?.end ?? 'legacy'}` !== key), incoming]
}

const checkpointFor = (publishedAt: string | null, capturedAt: string): Checkpoint => {
  if (!publishedAt) return 'manual'
  const elapsedHours = Math.max(0, (new Date(capturedAt).getTime() - new Date(publishedAt).getTime()) / 3_600_000)
  if (elapsedHours <= 2) return '1h'
  if (elapsedHours <= 9) return '6h'
  if (elapsedHours <= 48) return '24h'
  if (elapsedHours <= 120) return '72h'
  return '7d'
}

export const measurementFromPostSnapshot = (state: AppState, piece: ContentPiece, snapshot: PostAnalyticsSnapshot): Measurement => {
  const checkpoint = checkpointFor(piece.publishedAt, snapshot.capturedAt)
  const unavailable = Object.keys(snapshot.metricErrors).map((metric) => `${metric} unavailable`).join(', ')
  return {
    id: `linkedin:${piece.id}:${snapshot.capturedAt.slice(0, 10)}:${checkpoint}`,
    postId: piece.id,
    experimentId: state.experiments.find((experiment) => experiment.contentPieceId === piece.id)?.id ?? null,
    capturedAt: snapshot.capturedAt,
    checkpoint,
    impressions: snapshot.impressions,
    membersReached: snapshot.membersReached,
    reactions: snapshot.reactions,
    comments: snapshot.comments,
    substantiveComments: null,
    reposts: snapshot.reposts,
    saves: snapshot.saves,
    sends: snapshot.sends,
    linkClicks: snapshot.linkClicks,
    profileViewsFromContent: snapshot.profileViews,
    followersGainedFromContent: snapshot.followersGained,
    videoPlays: null,
    videoViewers: null,
    videoWatchMs: null,
    nonFollowerReach: null,
    provenance: 'official_api',
    evidenceNote: `LinkedIn ${snapshot.apiVersion} · ${snapshot.dateRange.start} to ${snapshot.dateRange.end}${unavailable ? ` · ${unavailable}` : ''}`,
    qualityFlag: 'verified',
  }
}

export const upsertPostMeasurement = (measurements: Measurement[], incoming: Measurement) => {
  const identity = `${incoming.postId}:${incoming.capturedAt.slice(0, 10)}:${incoming.checkpoint}:${incoming.provenance}`
  return [...measurements.filter((measurement) => `${measurement.postId}:${measurement.capturedAt.slice(0, 10)}:${measurement.checkpoint}:${measurement.provenance}` !== identity), incoming]
}

export const postsDueForAnalytics = (state: AppState, now = new Date(), limit = 5) => state.contentPieces
  .filter((piece) => piece.trackingStatus === 'tracking'
    && Boolean(piece.publishedAt)
    && /^urn:li:(share|ugcPost):\d+$/.test(piece.linkedinPostUrn ?? '')
    && (!piece.nextTrackingAt || new Date(piece.nextTrackingAt).getTime() <= now.getTime()))
  .sort((a, b) => new Date(a.nextTrackingAt ?? a.publishedAt ?? 0).getTime() - new Date(b.nextTrackingAt ?? b.publishedAt ?? 0).getTime())
  .slice(0, limit)

export const measurementsDue = (state: AppState, now = new Date(), limit = 8) => state.contentPieces
  .flatMap((piece) => {
    if (!piece.publishedAt || !piece.publicPostUrl) return []
    const elapsedHours = Math.max(0, (now.getTime() - new Date(piece.publishedAt).getTime()) / 3_600_000)
    const captured = new Set(state.measurements.filter((measurement) => measurement.postId === piece.id).map((measurement) => measurement.checkpoint))
    const latestCapturedHours = Math.max(0, ...MEASUREMENT_CHECKPOINTS.filter((item) => captured.has(item.checkpoint)).map((item) => item.hours))
    const due = MEASUREMENT_CHECKPOINTS.filter((item) => item.hours <= elapsedHours && item.hours > latestCapturedHours).at(-1)
    return due ? [{ piece, checkpoint: due.checkpoint, dueAt: new Date(new Date(piece.publishedAt).getTime() + due.hours * 3_600_000).toISOString() }] : []
  })
  .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
  .slice(0, limit)

export const snapshotPublishedCreative = (piece: ContentPiece, capturedAt: string): PublishedCreativeSnapshot => piece.publishedCreativeSnapshot ?? ({
  capturedAt,
  finalCopy: piece.finalCopy,
  funnelStage: piece.funnelStage ?? 'mofu',
  brandPillarId: piece.brandPillarId ?? '',
  icpId: piece.icpId || null,
  valuePropositionId: piece.valuePropositionId || null,
  promisedValue: piece.distributionGoal ?? '',
  format: piece.format,
  perspective: piece.perspective ?? 'unclassified',
  deliveryStyle: piece.deliveryStyle ?? 'unclassified',
  hookText: piece.hookText ?? null,
  hookMechanism: piece.hookMechanism ?? null,
  retentionBridge: piece.retentionBridge ?? null,
  ctaText: piece.ctaText ?? null,
  ctaIntent: piece.ctaIntent ?? null,
})

export interface PostedIdentity {
  publicPostUrl: string
  publishedAt?: string
  linkedinPostUrn?: string
}

const canonicalLinkedInPostUrl = (value: string) => {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || !/^(www\.)?linkedin\.com$/i.test(url.hostname) || !/^\/(posts\/|feed\/update\/|pulse\/|newsletter\/)/i.test(url.pathname)) return null
    return `${url.origin}${url.pathname.replace(/\/$/, '')}`
  } catch {
    return null
  }
}

export const markContentPosted = (state: AppState, contentId: string, identity: PostedIdentity, now = new Date()): AppState => {
  const content = state.contentPieces.find((piece) => piece.id === contentId)
  if (!content) throw new Error('Content was not found.')
  if (content.approvalStatus !== 'approved') throw new Error('Content must retain human approval before it can be marked Posted.')
  const knownSourceIds = new Set([...state.knowledge.map((source) => source.id), ...state.workingContent.map((source) => source.id)])
  if (content.sourceMaterialIds.some((sourceId) => !knownSourceIds.has(sourceId))) throw new Error('Every attached source must still resolve before content can be marked Posted.')
  const blockers = approvalBlockers(state, content)
  if (blockers.length) throw new Error(`Content is no longer publishable: ${blockers.join(' ')}`)
  const ownerSources = state.knowledge.filter((source) => content.sourceMaterialIds.includes(source.id) && source.sourceOrigin === 'owner_voice_packet')
  const requiresBoundApproval = content.label === 'real' || ownerSources.length > 0
  if (requiresBoundApproval && content.contentApprovalDigest !== contentApprovalDigest(state, content)) throw new Error('Content approval no longer matches the current post or source lineage; approve the changed post again.')
  const publicPostUrl = canonicalLinkedInPostUrl(identity.publicPostUrl)
  if (!publicPostUrl) throw new Error('A canonical public LinkedIn post URL is required before marking content Posted.')
  const linkedinPostUrn = identity.linkedinPostUrn?.trim() || undefined
  if (linkedinPostUrn && !/^urn:li:(share|ugcPost):\d+$/.test(linkedinPostUrn)) throw new Error('LinkedIn post URN must be a confirmed urn:li:share:* or urn:li:ugcPost:* value.')
  const requestedPublishedAt = identity.publishedAt?.trim()
  if (requestedPublishedAt && Number.isNaN(Date.parse(requestedPublishedAt))) throw new Error('Published time must be a valid timestamp.')
  const postedAt = requestedPublishedAt ? new Date(requestedPublishedAt).toISOString() : now.toISOString()
  const connected = state.linkedinConnection.status === 'connected' && Boolean(linkedinPostUrn)
  const nextTrackingAt = nextDailySync(postedAt)
  const experiments = state.experiments.map((experiment) => experiment.contentPieceId === contentId ? { ...experiment, stage: experiment.stage === 'concluded' ? experiment.stage : 'measuring' as const } : experiment)
  return {
    ...state,
    contentPieces: state.contentPieces.map((piece) => piece.id === contentId ? { ...piece, publicPostUrl, linkedinPostUrn, publishedAt: piece.publishedAt ?? postedAt, publishedCreativeSnapshot: snapshotPublishedCreative({ ...piece, publicPostUrl, linkedinPostUrn }, piece.publishedAt ?? postedAt), trackingStatus: connected ? 'tracking' : 'awaiting_connection', nextTrackingAt, lastTrackedAt: null, trackingMessage: connected ? 'Posted identity confirmed. Exact per-post analytics will refresh within 24 hours.' : linkedinPostUrn ? 'Posted identity confirmed. Tracking will start when the approved LinkedIn connection is active.' : 'Posted identity confirmed. Import owner checkpoints until an approved post URN mapping is available.' } : piece),
    experiments,
    schedule: state.schedule.map((item) => item.contentPieceId === contentId ? { ...item, checklist: { ...item.checklist, published: true } } : item),
  }
}

export const isDailySyncDue = (state: AppState, now = new Date()) => state.linkedinConnection.status === 'connected'
  && (!state.linkedinConnection.nextSyncAt || new Date(state.linkedinConnection.nextSyncAt).getTime() <= now.getTime())
  && state.contentPieces.some((piece) => piece.trackingStatus === 'tracking')

export const getLinkedInConnectorStatus = async (): Promise<ConnectorStatus> => {
  const response = await fetch('/api/linkedin/status')
  const result = await response.json() as ConnectorStatus & { error?: string }
  if (!response.ok) throw new Error(result.error || 'LinkedIn connection status is unavailable.')
  return result
}

export const syncLinkedInProfile = async (startDate: string, inclusiveEndDate: string): Promise<ProfileAnalyticsSnapshot> => {
  const params = new URLSearchParams({ startDate, endDate: exclusiveEndDate(inclusiveEndDate) })
  const response = await fetch(`/api/linkedin/sync?${params}`, { method: 'POST' })
  const result = await response.json() as ProfileAnalyticsSnapshot & { error?: string }
  if (!response.ok) throw new Error(result.error || 'LinkedIn analytics sync failed.')
  return result
}

export const syncLinkedInPost = async (postUrn: string, startDate: string, inclusiveEndDate: string): Promise<PostAnalyticsSnapshot> => {
  const params = new URLSearchParams({ postUrn, startDate, endDate: exclusiveEndDate(inclusiveEndDate) })
  const response = await fetch(`/api/linkedin/post-sync?${params}`, { method: 'POST' })
  const result = await response.json() as PostAnalyticsSnapshot & { error?: string }
  if (!response.ok) throw new Error(result.error || 'LinkedIn post analytics sync failed.')
  return result
}
