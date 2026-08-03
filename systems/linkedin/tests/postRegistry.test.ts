import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { importPostRegistryRows } from '../src/domain/postRegistry'
import { projectEnvironment } from '../src/domain/environment'

const realState = () => projectEnvironment(createDemoState(), 'real')
const publicationHeaders = ['post_url', 'title', 'published_at', 'exact_final_copy', 'publication_approved', 'approved_by', 'approved_at', 'environment_class']

describe('post registry workbook import', () => {
  it('imports canonical public post rows and owner analytics with provenance', () => {
    const state = realState()
    const result = importPostRegistryRows(state, [
      [...publicationHeaders, 'captured_at', 'checkpoint', 'funnel_stage', 'impressions', 'members_reached', 'reactions', 'comments', 'substantive_comments', 'reposts', 'saves', 'sends', 'link_clicks', 'profile_views', 'followers_gained', 'video_plays', 'video_viewers', 'video_watch_ms', 'non_follower_reach'],
      ['https://www.linkedin.com/posts/vedantswami_test-activity-1', 'A real post', '2026-07-19T10:00:00+05:30', 'Exact historical caption.', 'yes', 'Vedant Swami', '2026-07-19T10:01:00+05:30', 'real', '2026-07-20T10:00:00+05:30', '24h', 'tofu', 1200, 900, 30, 8, 4, 2, 5, 3, 14, 12, 2, 80, 65, 42000, 510],
    ], 'vedant-posts.xlsx', 'Posts')
    expect(result.errors).toEqual([])
    expect(result.posts).toHaveLength(1)
    expect(result.publications).toHaveLength(1)
    expect(result.posts[0].publicationReceiptId).toBe(result.publications[0].id)
    expect(result.measurements[0]).toMatchObject({
      capturedAt: '2026-07-20T04:30:00.000Z', checkpoint: '24h', impressions: 1200, membersReached: 900,
      substantiveComments: 4, sends: 3, linkClicks: 14, videoPlays: 80, videoViewers: 65,
      videoWatchMs: 42000, nonFollowerReach: 510, provenance: 'owner_export', qualityFlag: 'verified',
    })
    expect(result.receipt?.rowCount).toBe(1)
    expect(result.receipt?.createdMeasurementCount).toBe(1)
  })

  it('rejects the full workbook when a row lacks a LinkedIn post URL', () => {
    const result = importPostRegistryRows(realState(), [['post_url', 'title'], ['', 'Broken']], 'bad.csv', 'CSV')
    expect(result.posts).toEqual([])
    expect(result.errors[0]).toContain('Row 2')
  })

  it('requires an exact capture timestamp for metrics and rejects non-post LinkedIn URLs', () => {
    const result = importPostRegistryRows(realState(), [
      ['post_url', 'impressions'],
      ['https://www.linkedin.com/in/vedantswami', 1200],
    ], 'bad.csv', 'CSV')
    expect(result.posts).toEqual([])
    expect(result.measurements).toEqual([])
    expect(result.errors.join(' ')).toContain('LinkedIn post URL')
    expect(result.errors.join(' ')).toContain('captured_at')
  })

  it('skips a repeated post snapshot instead of inflating account results', () => {
    const state = realState()
    const initial = importPostRegistryRows(state, [publicationHeaders, ['https://www.linkedin.com/posts/vedantswami_existing-activity-1', 'Existing', '2026-07-19T10:00:00+05:30', 'Exact existing caption.', 'yes', 'Vedant Swami', '2026-07-19T10:01:00+05:30', 'real']], 'initial.xlsx', 'Posts')
    const existingPost = initial.posts[0]
    const withPost = { ...state, contentPieces: initial.posts, publications: initial.publications }
    const capturedAt = '2026-07-20T04:30:00.000Z'
    withPost.measurements.push({ id: 'existing-exact-snapshot', postId: existingPost.id, experimentId: null, capturedAt, checkpoint: '24h', impressions: 1200, membersReached: null, reactions: null, comments: null, substantiveComments: null, reposts: null, saves: null, sends: null, linkClicks: null, profileViewsFromContent: null, followersGainedFromContent: null, videoPlays: null, videoViewers: null, videoWatchMs: null, nonFollowerReach: null, provenance: 'owner_export', evidenceNote: 'fixture', qualityFlag: 'verified', environmentClass: 'real' })
    const result = importPostRegistryRows(withPost, [
      ['post_url', 'captured_at', 'checkpoint', 'impressions'],
      [existingPost.publicPostUrl, '2026-07-20T10:00:00+05:30', '24h', 1200],
    ], 'repeat.xlsx', 'Posts')
    expect(result.errors).toEqual([])
    expect(result.posts).toEqual([])
    expect(result.measurements).toEqual([])
    expect(result.receipt?.skippedCount).toBe(1)
  })
})
