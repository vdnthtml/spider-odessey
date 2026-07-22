import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import { importPostRegistryRows } from '../src/domain/postRegistry'

describe('post registry workbook import', () => {
  it('imports canonical public post rows and owner analytics with provenance', () => {
    const state = createDemoState()
    const result = importPostRegistryRows(state, [
      ['post_url', 'title', 'published_at', 'captured_at', 'checkpoint', 'funnel_stage', 'brand_pillar', 'impressions', 'members_reached', 'reactions', 'comments', 'substantive_comments', 'reposts', 'saves', 'sends', 'link_clicks', 'profile_views', 'followers_gained', 'video_plays', 'video_viewers', 'video_watch_ms', 'non_follower_reach'],
      ['https://www.linkedin.com/posts/vedantswami_test-activity-1', 'A real post', '2026-07-19T10:00:00+05:30', '2026-07-20T10:00:00+05:30', '24h', 'tofu', state.brandPillars[0].id, 1200, 900, 30, 8, 4, 2, 5, 3, 14, 12, 2, 80, 65, 42000, 510],
    ], 'vedant-posts.xlsx', 'Posts')
    expect(result.errors).toEqual([])
    expect(result.posts).toHaveLength(1)
    expect(result.measurements[0]).toMatchObject({
      capturedAt: '2026-07-20T04:30:00.000Z', checkpoint: '24h', impressions: 1200, membersReached: 900,
      substantiveComments: 4, sends: 3, linkClicks: 14, videoPlays: 80, videoViewers: 65,
      videoWatchMs: 42000, nonFollowerReach: 510, provenance: 'owner_export', qualityFlag: 'verified',
    })
    expect(result.receipt?.rowCount).toBe(1)
    expect(result.receipt?.createdMeasurementCount).toBe(1)
  })

  it('rejects the full workbook when a row lacks a LinkedIn post URL', () => {
    const result = importPostRegistryRows(createDemoState(), [['post_url', 'title'], ['', 'Broken']], 'bad.csv', 'CSV')
    expect(result.posts).toEqual([])
    expect(result.errors[0]).toContain('Row 2')
  })

  it('requires an exact capture timestamp for metrics and rejects non-post LinkedIn URLs', () => {
    const result = importPostRegistryRows(createDemoState(), [
      ['post_url', 'impressions'],
      ['https://www.linkedin.com/in/vedantswami', 1200],
    ], 'bad.csv', 'CSV')
    expect(result.posts).toEqual([])
    expect(result.measurements).toEqual([])
    expect(result.errors.join(' ')).toContain('LinkedIn post URL')
    expect(result.errors.join(' ')).toContain('captured_at')
  })

  it('skips a repeated post snapshot instead of inflating account results', () => {
    const state = createDemoState()
    const existingPost = state.contentPieces[0]
    existingPost.publicPostUrl = 'https://www.linkedin.com/posts/vedantswami_existing-activity-1'
    const capturedAt = '2026-07-20T04:30:00.000Z'
    state.measurements.push({
      ...state.measurements[0], id: 'existing-exact-snapshot', postId: existingPost.id, capturedAt, checkpoint: '24h', provenance: 'owner_export',
    })
    const result = importPostRegistryRows(state, [
      ['post_url', 'captured_at', 'checkpoint', 'impressions'],
      [existingPost.publicPostUrl, '2026-07-20T10:00:00+05:30', '24h', 1200],
    ], 'repeat.xlsx', 'Posts')
    expect(result.errors).toEqual([])
    expect(result.posts).toEqual([])
    expect(result.measurements).toEqual([])
    expect(result.receipt?.skippedCount).toBe(1)
  })
})
