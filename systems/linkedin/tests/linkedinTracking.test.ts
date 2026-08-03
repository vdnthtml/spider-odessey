import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { correctConfirmedPublication, exclusiveEndDate, isDailySyncDue, markContentPosted, measurementFromPostSnapshot, measurementsDue, nextDailySync, postsDueForAnalytics, syncLinkedInPost, syncLinkedInProfile, upsertPostMeasurement, upsertProfileSnapshot } from '../src/domain/linkedinTracking'
import { approveKnowledgeSource } from '../src/domain/sourceApproval'
import type { KnowledgeItem, PostAnalyticsSnapshot, ProfileAnalyticsSnapshot } from '../src/domain/types'

afterEach(() => vi.restoreAllMocks())

const profileSnapshot = (capturedAt: string, impressions: number): ProfileAnalyticsSnapshot => ({
  capturedAt, impressions, membersReached: null, reactions: null, comments: null, reposts: null, saves: null, sends: null,
  linkClicks: null, profileViews: null, followersGained: null, followerCount: null, followerError: null,
  dateRange: { start: '2026-07-18', end: '2026-08-18' }, scope: 'member_date_bound', metricErrors: {}, provenance: 'official_api', apiVersion: '202606',
})

describe('LinkedIn posted and tracking lifecycle', () => {
  const identity = { publicPostUrl: 'https://www.linkedin.com/posts/vedantswami_test-activity-123', linkedinPostUrn: 'urn:li:share:123' }

  it('logs one posted click and advances the linked experiment without asking for metrics', () => {
    const state = createDemoState()
    const next = markContentPosted(state, 'content-3', identity, new Date('2026-07-19T08:00:00.000Z'))
    const piece = next.contentPieces.find((item) => item.id === 'content-3')!
    expect(piece.publishedAt).toBe('2026-07-19T08:00:00.000Z')
    expect(piece.trackingStatus).toBe('awaiting_connection')
    expect(piece.nextTrackingAt).toBe('2026-07-20T08:00:00.000Z')
    expect(piece.publicPostUrl).toBe(identity.publicPostUrl)
    expect(piece.linkedinPostUrn).toBe(identity.linkedinPostUrn)
    expect(piece.publishedCreativeSnapshot?.finalCopy).toBe(state.contentPieces.find((item) => item.id === 'content-3')?.finalCopy)
    expect(piece.publishedCreativeSnapshot?.capturedAt).toBe('2026-07-19T08:00:00.000Z')
    expect(next.experiments.find((item) => item.contentPieceId === 'content-3')?.stage).toBe('measuring')
    expect(next.schedule.find((item) => item.contentPieceId === 'content-3')?.checklist.published).toBe(true)
  })

  it('rejects a second Posted action and preserves the immutable publication receipt', () => {
    const state = createDemoState()
    const first = markContentPosted(state, 'content-3', identity, new Date('2026-07-19T08:00:00.000Z'))
    const edited = { ...first, contentPieces: first.contentPieces.map((piece) => piece.id === 'content-3' ? { ...piece, finalCopy: 'Later mutable copy', ctaIntent: 'qualified_reply' as const } : piece) }
    expect(() => markContentPosted(edited, 'content-3', identity, new Date('2026-07-20T08:00:00.000Z'))).toThrow(/immutable|correction/i)
    expect(first.publications).toHaveLength(1)
    expect(first.publications[0].exactFinalCopy).not.toBe('Later mutable copy')
    expect(first.publications[0].publishedAt).toBe('2026-07-19T08:00:00.000Z')
  })

  it('records a correction as a new receipt that supersedes without mutating history', () => {
    const state = createDemoState()
    const first = markContentPosted(state, 'content-3', identity, new Date('2026-07-19T08:00:00.000Z'))
    const prior = first.publications[0]
    const corrected = correctConfirmedPublication(first, prior.id, {
      publicPostUrl: 'https://www.linkedin.com/posts/vedantswami_corrected-activity-456',
      linkedinPostUrn: 'urn:li:activity:456',
      publishedAt: '2026-07-19T08:01:00.000Z',
      reason: 'Corrected the platform identity supplied by the owner.',
      correctedAt: '2026-07-20T08:00:00.000Z',
    })
    expect(corrected.publications).toHaveLength(2)
    expect(corrected.publications[0]).toEqual(prior)
    expect(corrected.publications[1]).toMatchObject({ supersedesPublicationId: prior.id, platformPublicationId: 'urn:li:activity:456', correctionReason: 'Corrected the platform identity supplied by the owner.' })
    expect(corrected.contentPieces.find((piece) => piece.id === prior.contentPieceId)).toMatchObject({ publicationReceiptId: corrected.publications[1].id, publicPostUrl: 'https://www.linkedin.com/posts/vedantswami_corrected-activity-456', linkedinPostUrn: 'urn:li:activity:456', publishedAt: '2026-07-19T08:01:00.000Z' })
  })

  it('schedules daily tracking when the approved profile connection is active', () => {
    const state = createDemoState()
    state.linkedinConnection.status = 'connected'
    state.linkedinConnection.nextSyncAt = '2026-07-19T07:00:00.000Z'
    const next = markContentPosted(state, 'content-3', identity, new Date('2026-07-19T08:00:00.000Z'))
    expect(next.contentPieces.find((item) => item.id === 'content-3')?.trackingStatus).toBe('tracking')
    expect(isDailySyncDue({ ...next, linkedinConnection: { ...next.linkedinConnection, nextSyncAt: '2026-07-19T07:00:00.000Z' } }, new Date('2026-07-19T08:00:00.000Z'))).toBe(true)
    expect(nextDailySync('2026-07-19T08:00:00.000Z')).toBe('2026-07-20T08:00:00.000Z')
  })

  it('refuses to mark a post published without a canonical public post identity', () => {
    const state = createDemoState()
    expect(() => markContentPosted(state, 'content-3', { publicPostUrl: 'https://www.linkedin.com/in/vedantswami' })).toThrow(/post URL/i)
    expect(() => markContentPosted(state, 'content-3', { publicPostUrl: identity.publicPostUrl, linkedinPostUrn: '123' })).toThrow(/URN/i)
  })

  it('refuses Posted when an imported source was revoked after post approval', () => {
    const state = createDemoState()
    const revoked: KnowledgeItem = {
      id: 'owner-voice:test:q01', kind: 'claim_allowed', title: 'Revoked owner answer', body: 'No longer authorized.', sourceUrl: '', proofStatus: 'not_applicable', label: 'demo',
      sourceOrigin: 'owner_voice_packet', sourcePacketId: 'test', sourceQuestionNumber: 1, privacyClass: 'public_safe_source', evidenceStatus: 'not_applicable', coverage: 'strong', mappedAppQuestionIds: [], environmentClass: 'demo',
      contentApproved: false, contentApprovedAt: null, contentApprovalDigest: null,
    }
    const blocked = {
      ...state,
      knowledge: [...state.knowledge, revoked],
      contentPieces: state.contentPieces.map((piece) => piece.id === 'content-3' ? { ...piece, sourceMaterialIds: [revoked.id, state.workingContent[0].id], approvalStatus: 'approved' as const } : piece),
    }

    expect(() => markContentPosted(blocked, 'content-3', identity)).toThrow(/source.*approved|approved.*source/i)
  })

  it('refuses Posted when an approved owner-source post no longer matches its final approval digest', () => {
    const state = createDemoState()
    const ownerSource = approveKnowledgeSource({
      id: 'owner-voice:test:q01', kind: 'claim_allowed', title: 'Approved owner answer', body: 'Exact approved owner answer.', sourceUrl: '', proofStatus: 'not_applicable', label: 'demo',
      sourceOrigin: 'owner_voice_packet', sourcePacketId: 'test', sourceQuestionNumber: 1, privacyClass: 'public_safe_source', evidenceStatus: 'not_applicable', coverage: 'strong', mappedAppQuestionIds: [], environmentClass: 'demo',
      contentApproved: false, contentApprovedAt: null, contentApprovalDigest: null,
    }, '2026-07-20T10:00:00.000Z')
    const blocked = {
      ...state,
      knowledge: [...state.knowledge, ownerSource],
      contentPieces: state.contentPieces.map((piece) => piece.id === 'content-3' ? {
        ...piece,
        sourceMaterialIds: [ownerSource.id, state.workingContent[0].id],
        approvalStatus: 'approved' as const,
        contentApprovalDigest: 'v1:stale-final-approval',
      } : piece),
    }

    expect(() => markContentPosted(blocked, 'content-3', identity)).toThrow(/approval.*changed|changed.*approval/i)
  })

  it('refuses Posted when the approved post contains a dangling source reference', () => {
    const state = createDemoState()
    const blocked = {
      ...state,
      contentPieces: state.contentPieces.map((piece) => piece.id === 'content-3' ? { ...piece, sourceMaterialIds: ['owner-voice:deleted:q01', state.workingContent[0].id], approvalStatus: 'approved' as const } : piece),
    }

    expect(() => markContentPosted(blocked, 'content-3', identity)).toThrow(/source/i)
  })

  it('uses an exclusive API end date and replaces a same-day same-window snapshot', () => {
    expect(exclusiveEndDate('2026-08-17')).toBe('2026-08-18')
    const original = profileSnapshot('2026-07-19T08:00:00.000Z', 100)
    const corrected = profileSnapshot('2026-07-19T09:00:00.000Z', 120)
    expect(upsertProfileSnapshot([original], corrected)).toEqual([corrected])
  })

  it('requests date-bound member analytics rather than accepting lifetime totals', async () => {
    const snapshot = profileSnapshot('2026-07-19T09:00:00.000Z', 120)
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => snapshot } as Response)
    await expect(syncLinkedInProfile('2026-07-18', '2026-08-17')).resolves.toEqual(snapshot)
    expect(fetchMock).toHaveBeenCalledWith('/api/linkedin/sync?startDate=2026-07-18&endDate=2026-08-18', { method: 'POST' })
  })

  it('requests per-post analytics only through an explicit URN parameter', async () => {
    const snapshot = { ...profileSnapshot('2026-07-19T09:00:00.000Z', 120), scope: 'post_date_bound' as const, followerCount: null, postUrn: 'urn:li:share:123' }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => snapshot } as Response)
    await expect(syncLinkedInPost('urn:li:share:123', '2026-07-18', '2026-08-17')).resolves.toEqual(snapshot)
    expect(fetchMock).toHaveBeenCalledWith('/api/linkedin/post-sync?postUrn=urn%3Ali%3Ashare%3A123&startDate=2026-07-18&endDate=2026-08-18', { method: 'POST' })
  })

  it('turns an approved post snapshot into a verified per-post measurement and upserts the same daily checkpoint', () => {
    const state = createDemoState()
    const piece = state.contentPieces[0]
    piece.publishedAt = '2026-07-19T08:00:00.000Z'
    piece.linkedinPostUrn = 'urn:li:share:123'
    const snapshot: PostAnalyticsSnapshot = {
      ...profileSnapshot('2026-07-20T08:10:00.000Z', 1200), scope: 'post_date_bound', followerCount: null,
      postUrn: piece.linkedinPostUrn, membersReached: 900, saves: 12, sends: 4, linkClicks: 9,
      profileViews: 21, followersGained: 3, metricErrors: { COMMENT: 'Temporarily unavailable' },
    }
    const measurement = measurementFromPostSnapshot(state, piece, snapshot)
    expect(measurement).toMatchObject({
      postId: piece.id, experimentId: 'experiment-1', checkpoint: '24h', impressions: 1200,
      linkClicks: 9, profileViewsFromContent: 21, followersGainedFromContent: 3,
      provenance: 'official_api', qualityFlag: 'verified',
    })
    expect(measurement.evidenceNote).toContain('COMMENT unavailable')
    const corrected = { ...measurement, id: 'corrected', impressions: 1300 }
    expect(upsertPostMeasurement([measurement], corrected)).toEqual([corrected])
  })

  it('queues only due tracking posts with confirmed URNs and respects the daily request budget', () => {
    const state = createDemoState()
    state.contentPieces = Array.from({ length: 7 }, (_, index) => ({
      ...state.contentPieces[0], id: `post-${index}`, publishedAt: `2026-07-${String(10 + index).padStart(2, '0')}T08:00:00.000Z`,
      trackingStatus: 'tracking' as const, linkedinPostUrn: `urn:li:share:${100 + index}`, nextTrackingAt: '2026-07-19T07:00:00.000Z',
    }))
    state.contentPieces[0].linkedinPostUrn = undefined
    const due = postsDueForAnalytics(state, new Date('2026-07-19T08:00:00.000Z'), 5)
    expect(due).toHaveLength(5)
    expect(due.every((piece) => piece.linkedinPostUrn?.startsWith('urn:li:share:'))).toBe(true)
    expect(due[0].id).toBe('post-1')
  })

  it('surfaces the latest truthful owner checkpoint instead of asking for stale backfills', () => {
    const state = createDemoState()
    const piece = { ...state.contentPieces[0], publicPostUrl: 'https://www.linkedin.com/posts/vedantswami_measure-me', publishedAt: '2026-07-10T10:00:00.000Z' }
    state.contentPieces = [piece]
    state.measurements = state.measurements.filter((measurement) => measurement.postId !== piece.id)
    const due = measurementsDue(state, new Date('2026-07-19T12:00:00.000Z'))
    expect(due).toHaveLength(1)
    expect(due[0].checkpoint).toBe('7d')
    state.measurements.push({ ...createDemoState().measurements[0], id: 'captured-7d', postId: piece.id, checkpoint: '7d' })
    expect(measurementsDue(state, new Date('2026-07-19T12:00:00.000Z'))).toEqual([])
  })
})
