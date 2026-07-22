import { describe, expect, it } from 'vitest'
import {
  aggregateLatestSnapshots,
  calculateGoalMetrics,
  engagementRate,
  paceStatus,
  qualifiedReactionRate,
  rate,
  requiredDailyFollowerGrowth,
  requiredDailyImpressions,
  rollupBy,
  tailRatio,
} from '../src/domain/metrics'
import type { Measurement } from '../src/domain/types'

const measurement = (overrides: Partial<Measurement>): Measurement => ({
  id: crypto.randomUUID(),
  postId: 'post-1',
  experimentId: 'experiment-1',
  capturedAt: '2026-07-19T12:00:00.000Z',
  checkpoint: '24h',
  impressions: 100,
  membersReached: 80,
  reactions: 5,
  comments: 2,
  substantiveComments: 1,
  reposts: 1,
  saves: 3,
  sends: 2,
  linkClicks: null,
  profileViewsFromContent: 4,
  followersGainedFromContent: 1,
  videoPlays: null,
  videoViewers: null,
  videoWatchMs: null,
  nonFollowerReach: null,
  provenance: 'manual',
  evidenceNote: '',
  qualityFlag: 'verified',
  ...overrides,
})

describe('goal pace math', () => {
  it('returns no data without measurements', () => {
    const result = calculateGoalMetrics({
      target: 1_000_000,
      actual: null,
      startDate: '2026-07-18',
      deadline: '2026-08-17',
      now: new Date('2026-07-20T00:00:00Z'),
    })
    expect(result.status).toBe('no_data')
    expect(result.paceRatio).toBeNull()
  })

  it.each([
    [120_000, 'ahead'],
    [65_000, 'on_pace'],
    [15_000, 'at_risk'],
  ])('classifies %i impressions as %s', (actual, status) => {
    const result = calculateGoalMetrics({
      target: 1_000_000,
      actual,
      startDate: '2026-07-18',
      deadline: '2026-08-17',
      now: new Date('2026-07-20T00:00:00Z'),
    })
    expect(result.status).toBe(status)
  })

  it('exposes mathematically useful pace figures', () => {
    const result = calculateGoalMetrics({
      target: 1_000_000,
      actual: 100_000,
      startDate: '2026-07-18',
      deadline: '2026-08-17',
      now: new Date('2026-07-20T00:00:00Z'),
    })
    expect(result.daysRemaining).toBe(28)
    expect(result.requiredDaily).toBeCloseTo(900_000 / 28)
    expect(result.expected).toBeCloseTo(2 / 30 * 1_000_000)
  })
})

describe('measurement math', () => {
  it('uses only the latest cumulative snapshot for each post', () => {
    const snapshots = [
      measurement({ id: '1', checkpoint: '1h', impressions: 100, capturedAt: '2026-07-19T09:00:00Z' }),
      measurement({ id: '2', checkpoint: '24h', impressions: 300, capturedAt: '2026-07-20T09:00:00Z' }),
      measurement({ id: '3', checkpoint: '72h', impressions: 500, capturedAt: '2026-07-22T09:00:00Z' }),
      measurement({ id: '4', postId: 'post-2', impressions: 200, capturedAt: '2026-07-21T09:00:00Z' }),
    ]
    const aggregate = aggregateLatestSnapshots(snapshots)
    expect(aggregate.impressions).toBe(700)
    expect(aggregate.latestByPost).toHaveLength(2)
  })

  it('returns null for zero denominators and missing values', () => {
    expect(rate(5, 0)).toBeNull()
    expect(rate(null, 10)).toBeNull()
    expect(rate(0, 10)).toBe(0)
    expect(engagementRate(measurement({ impressions: null }))).toBeNull()
  })

  it('calculates tail ratio from matching checkpoints', () => {
    expect(tailRatio([
      measurement({ checkpoint: '24h', impressions: 100 }),
      measurement({ checkpoint: '72h', impressions: 180 }),
    ])).toBe(1.8)
  })

  it('rolls up results with sample size', () => {
    const rows = rollupBy([
      { key: 'image', impressions: 100, engagements: 10 },
      { key: 'image', impressions: 200, engagements: 30 },
      { key: 'text', impressions: 50, engagements: 2 },
    ])
    expect(rows[0]).toMatchObject({ key: 'image', sampleSize: 2, impressions: 300 })
  })

  it('does not classify a zero expected denominator', () => {
    expect(paceStatus(null)).toBe('no_data')
  })

  it('calculates daily impression and follower requirements without inventing missing inputs', () => {
    expect(requiredDailyImpressions(1_000_000, 100_000, 30)).toBe(30_000)
    expect(requiredDailyFollowerGrowth(10_000, 5_500, 30)).toBe(150)
    expect(requiredDailyFollowerGrowth(10_000, null, 30)).toBeNull()
    expect(requiredDailyImpressions(1_000_000, 100_000, 0)).toBeNull()
  })

  it('calculates ICP quality only from reviewed audience reactions and excludes creator replies', () => {
    expect(qualifiedReactionRate([
      { id: 'yes', experimentId: null, publicInteraction: 'Qualified', reactionType: 'asks', icpMatch: 'yes', publicContextNote: '', conversionEvent: null, userEnteredValue: '', label: 'real' },
      { id: 'no', experimentId: null, publicInteraction: 'Wrong audience', reactionType: 'agrees', icpMatch: 'no', publicContextNote: '', conversionEvent: null, userEnteredValue: '', label: 'real' },
      { id: 'unknown', experimentId: null, publicInteraction: 'Unknown', reactionType: 'unknown', icpMatch: 'unknown', publicContextNote: '', conversionEvent: null, userEnteredValue: '', label: 'real' },
      { id: 'owner', experimentId: null, publicInteraction: 'Vedant reply', reactionType: 'agrees', icpMatch: 'yes', publicContextNote: '', conversionEvent: null, userEnteredValue: '', ownerAuthored: true, label: 'real' },
    ])).toBe(0.5)
  })
})
