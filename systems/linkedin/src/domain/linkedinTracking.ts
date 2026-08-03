import type { AppState, Checkpoint, ContentPiece, Measurement, PostAnalyticsSnapshot, ProfileAnalyticsSnapshot, PublishedCreativeSnapshot } from './types'
import { approvalBlockers, contentApprovalDigest } from './personalBrand'
import { assetManifest, assetManifestHash, finalTextHash, p02ApprovalBlockers } from './ownerPolicy'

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
  const environmentClass = piece.environmentClass ?? piece.label
  if (environmentClass !== state.workspaceMode) throw new Error('Official analytics cannot cross DEMO/REAL publication lineage.')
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
    environmentClass,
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

export const importHistoricalPublication = (state: AppState, piece: ContentPiece, identity: PostedIdentity, confirmedAt: string): AppState => {
  const environmentClass = piece.environmentClass ?? piece.label
  if (environmentClass !== state.workspaceMode) throw new Error('Historical publication environment lineage does not match the active workspace.')
  if (piece.approvalStatus !== 'approved' || !piece.publicationApproval) throw new Error('Historical publication requires an exact P02 approval binding.')
  const policyBlockers = p02ApprovalBlockers(state, piece)
  if (policyBlockers.length) throw new Error(`Historical publication P02 approval is invalid: ${policyBlockers.join(' ')}`)
  const canonicalUrl = canonicalLinkedInPostUrl(identity.publicPostUrl)
  if (!canonicalUrl) throw new Error('A canonical public LinkedIn post URL is required for historical publication import.')
  if (!identity.publishedAt || Number.isNaN(Date.parse(identity.publishedAt)) || Number.isNaN(Date.parse(confirmedAt))) throw new Error('Historical publication and confirmation timestamps must be valid.')
  const platformPublicationId = identity.linkedinPostUrn?.trim() || null
  if (platformPublicationId && !/^urn:li:(activity|share|ugcPost):\d+$/.test(platformPublicationId)) throw new Error('Historical publication identity must be a retained activity, share or ugcPost URN.')
  if (state.publications.some((receipt) => receipt.contentPieceId === piece.id || receipt.canonicalUrl === canonicalUrl)) throw new Error('Historical publication identity already exists in the immutable ledger.')
  const publicationId = `publication-${crypto.randomUUID()}`
  const publishedAt = new Date(identity.publishedAt).toISOString()
  const receipt = {
    id: publicationId, contentPieceId: piece.id, platform: 'linkedin' as const, canonicalUrl, platformPublicationId,
    exactFinalCopy: piece.finalCopy, finalTextHash: finalTextHash(piece), assetManifest: [JSON.stringify(assetManifest(state, piece))], assetManifestHash: assetManifestHash(state, piece),
    publishedAt, creativeFrozenAt: publishedAt, environmentClass, approvalScopeHash: piece.publicationApproval.approvalScopeHash,
    confirmedAt: new Date(confirmedAt).toISOString(), supersedesPublicationId: null, correctionReason: null, correctionTimestamp: null,
  }
  const importedPiece = { ...piece, publicPostUrl: canonicalUrl, linkedinPostUrn: platformPublicationId ?? undefined, publishedAt, publicationReceiptId: publicationId, trackingStatus: 'awaiting_connection' as const, nextTrackingAt: nextDailySync(publishedAt), trackingMessage: 'Historical publication identity, exact copy and P02 approval were validated during import.' }
  return { ...state, contentPieces: [...state.contentPieces.filter((item) => item.id !== piece.id), importedPiece], publications: [...state.publications, receipt] }
}

export const markContentPosted = (state: AppState, contentId: string, identity: PostedIdentity, now = new Date()): AppState => {
  const content = state.contentPieces.find((piece) => piece.id === contentId)
  if (!content) throw new Error('Content was not found.')
  if (content.publicationReceiptId || content.publishedAt || state.publications.some((receipt) => receipt.contentPieceId === contentId)) throw new Error('Confirmed publication identity is immutable. Create an explicit superseding correction instead of using Posted again.')
  if (content.approvalStatus !== 'approved') throw new Error('Content must retain human approval before it can be marked Posted.')
  const knownSourceIds = new Set([...state.knowledge.map((source) => source.id), ...state.workingContent.map((source) => source.id)])
  if (content.sourceMaterialIds.some((sourceId) => !knownSourceIds.has(sourceId))) throw new Error('Every attached source must still resolve before content can be marked Posted.')
  const blockers = approvalBlockers(state, content)
  if (blockers.length) throw new Error(`Content is no longer publishable: ${blockers.join(' ')}`)
  const policyBlockers = p02ApprovalBlockers(state, content)
  if (policyBlockers.length) throw new Error(`P02 exact publication approval is invalid: ${policyBlockers.join(' ')}`)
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
  const environmentClass = content.environmentClass ?? content.label
  if (environmentClass !== state.workspaceMode) throw new Error('Publication environment lineage does not match the active workspace.')
  const approval = content.publicationApproval!
  const manifest = assetManifest(state, content)
  const publicationId = `publication-${crypto.randomUUID()}`
  const receipt = {
    id: publicationId,
    contentPieceId: content.id,
    platform: 'linkedin' as const,
    canonicalUrl: publicPostUrl,
    platformPublicationId: linkedinPostUrn ?? null,
    exactFinalCopy: content.finalCopy,
    finalTextHash: finalTextHash(content),
    assetManifest: [JSON.stringify(manifest)],
    assetManifestHash: assetManifestHash(state, content),
    publishedAt: postedAt,
    creativeFrozenAt: postedAt,
    environmentClass,
    approvalScopeHash: approval.approvalScopeHash,
    confirmedAt: now.toISOString(),
    supersedesPublicationId: null,
    correctionReason: null,
    correctionTimestamp: null,
  }
  const experiments = state.experiments.map((experiment) => experiment.contentPieceId === contentId ? { ...experiment, stage: experiment.stage === 'concluded' ? experiment.stage : 'measuring' as const } : experiment)
  return {
    ...state,
    contentPieces: state.contentPieces.map((piece) => piece.id === contentId ? { ...piece, publicPostUrl, linkedinPostUrn, publishedAt: postedAt, publicationReceiptId: publicationId, publishedCreativeSnapshot: snapshotPublishedCreative({ ...piece, publicPostUrl, linkedinPostUrn }, postedAt), trackingStatus: connected ? 'tracking' : 'awaiting_connection', nextTrackingAt, lastTrackedAt: null, trackingMessage: connected ? 'Posted identity confirmed. Exact per-post analytics will refresh within 24 hours.' : linkedinPostUrn ? 'Posted identity confirmed. Tracking will start when the approved LinkedIn connection is active.' : 'Posted identity confirmed. Import owner checkpoints until an approved post URN mapping is available.' } : piece),
    publications: [...state.publications, receipt],
    experiments,
    schedule: state.schedule.map((item) => item.contentPieceId === contentId ? { ...item, checklist: { ...item.checklist, published: true } } : item),
  }
}

export const correctConfirmedPublication = (state: AppState, priorPublicationId: string, correction: { publicPostUrl: string; linkedinPostUrn?: string; publishedAt: string; reason: string; correctedAt: string }) => {
  const prior = state.publications.find((receipt) => receipt.id === priorPublicationId)
  if (!prior) throw new Error('Publication receipt was not found.')
  if (state.publications.some((receipt) => receipt.supersedesPublicationId === prior.id)) throw new Error('Only the effective publication head can be superseded.')
  if (!correction.reason.trim()) throw new Error('A correction reason is required.')
  const canonicalUrl = canonicalLinkedInPostUrl(correction.publicPostUrl)
  if (!canonicalUrl) throw new Error('A canonical public LinkedIn post URL is required for the correction.')
  const platformPublicationId = correction.linkedinPostUrn?.trim() || null
  if (platformPublicationId && !/^urn:li:(activity|share|ugcPost):\d+$/.test(platformPublicationId)) throw new Error('Correction platform identity must be a retained activity, share or ugcPost URN.')
  if (Number.isNaN(Date.parse(correction.publishedAt)) || Number.isNaN(Date.parse(correction.correctedAt))) throw new Error('Correction timestamps must be valid.')
  const next = {
    ...prior,
    id: `publication-${crypto.randomUUID()}`,
    canonicalUrl,
    platformPublicationId,
    publishedAt: new Date(correction.publishedAt).toISOString(),
    confirmedAt: new Date(correction.correctedAt).toISOString(),
    supersedesPublicationId: prior.id,
    correctionReason: correction.reason.trim(),
    correctionTimestamp: new Date(correction.correctedAt).toISOString(),
  }
  return {
    ...state,
    publications: [...state.publications, next],
    contentPieces: state.contentPieces.map((piece) => piece.id === prior.contentPieceId ? {
      ...piece,
      publicPostUrl: next.canonicalUrl,
      linkedinPostUrn: next.platformPublicationId ?? undefined,
      publishedAt: next.publishedAt,
      publicationReceiptId: next.id,
      nextTrackingAt: nextDailySync(next.publishedAt),
      trackingStatus: state.linkedinConnection.status === 'connected' && /^urn:li:(share|ugcPost):\d+$/.test(next.platformPublicationId ?? '') ? 'tracking' as const : 'awaiting_connection' as const,
      trackingMessage: 'Superseding publication correction is now the effective identity; prior receipts remain immutable history.',
    } : piece),
  }
}

export const effectivePublicationHead = (state: AppState, contentPieceId: string) => {
  const receipts = state.publications.filter((receipt) => receipt.contentPieceId === contentPieceId)
  const superseded = new Set(receipts.map((receipt) => receipt.supersedesPublicationId).filter((id): id is string => Boolean(id)))
  const heads = receipts.filter((receipt) => !superseded.has(receipt.id))
  if (heads.length > 1) throw new Error('Publication history has multiple effective heads.')
  return heads[0] ?? null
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
