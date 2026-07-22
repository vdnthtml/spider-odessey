import type { AudienceReaction, Measurement, PaceStatus } from './types'

const DAY_MS = 86_400_000

export const rate = (numerator: number | null | undefined, denominator: number | null | undefined): number | null => {
  if (numerator === null || numerator === undefined || denominator === null || denominator === undefined || denominator === 0) return null
  return numerator / denominator
}

export const sumKnown = (values: Array<number | null | undefined>): number | null => {
  const known = values.filter((value): value is number => value !== null && value !== undefined)
  return known.length ? known.reduce((sum, value) => sum + value, 0) : null
}

export const paceStatus = (ratio: number | null): PaceStatus => {
  if (ratio === null || !Number.isFinite(ratio)) return 'no_data'
  if (ratio >= 1.1) return 'ahead'
  if (ratio >= 0.9) return 'on_pace'
  return 'at_risk'
}

interface GoalMetricInput {
  target: number
  actual: number | null
  startDate: string
  deadline: string
  now?: Date
}

export const calculateGoalMetrics = ({ target, actual, startDate, deadline, now = new Date() }: GoalMetricInput) => {
  const start = new Date(`${startDate}T00:00:00Z`).getTime()
  const end = new Date(`${deadline}T00:00:00Z`).getTime()
  const totalDays = Math.max(1, (end - start) / DAY_MS)
  const elapsedDays = Math.min(totalDays, Math.max(0, (now.getTime() - start) / DAY_MS))
  const daysRemaining = Math.max(0, totalDays - elapsedDays)
  const expected = target * (elapsedDays / totalDays)
  const paceRatio = actual === null ? null : expected === 0 ? null : actual / expected
  const requiredDaily = actual === null || daysRemaining === 0 ? null : Math.max(0, target - actual) / daysRemaining
  return {
    totalDays,
    elapsedDays,
    daysRemaining,
    expected,
    paceRatio,
    requiredDaily,
    progress: actual === null ? null : rate(actual, target),
    status: actual === null ? 'no_data' as const : paceStatus(paceRatio),
  }
}

export const aggregateLatestSnapshots = (measurements: Measurement[]) => {
  const byPost = new Map<string, Measurement>()
  for (const measurement of measurements) {
    const existing = byPost.get(measurement.postId)
    if (!existing || new Date(measurement.capturedAt).getTime() > new Date(existing.capturedAt).getTime()) {
      byPost.set(measurement.postId, measurement)
    }
  }
  const latestByPost = [...byPost.values()]
  const aggregateField = (field: keyof Measurement) => sumKnown(latestByPost.map((row) => row[field] as number | null))
  return {
    latestByPost,
    impressions: aggregateField('impressions'),
    membersReached: aggregateField('membersReached'),
    reactions: aggregateField('reactions'),
    comments: aggregateField('comments'),
    substantiveComments: aggregateField('substantiveComments'),
    reposts: aggregateField('reposts'),
    saves: aggregateField('saves'),
    sends: aggregateField('sends'),
    linkClicks: aggregateField('linkClicks'),
    profileViewsFromContent: aggregateField('profileViewsFromContent'),
    followersGainedFromContent: aggregateField('followersGainedFromContent'),
    videoPlays: aggregateField('videoPlays'),
    videoViewers: aggregateField('videoViewers'),
    videoWatchMs: aggregateField('videoWatchMs'),
    nonFollowerReach: aggregateField('nonFollowerReach'),
  }
}

export const engagementRate = (measurement: Measurement) => {
  const engagement = sumKnown([measurement.reactions, measurement.comments, measurement.reposts])
  return rate(engagement, measurement.impressions)
}

export const saveRate = (measurement: Measurement) => rate(measurement.saves, measurement.impressions)
export const sendRate = (measurement: Measurement) => rate(measurement.sends, measurement.impressions)
export const commentRate = (measurement: Measurement) => rate(measurement.comments, measurement.impressions)
export const repostRate = (measurement: Measurement) => rate(measurement.reposts, measurement.impressions)
export const profileViewRate = (measurement: Measurement) => rate(measurement.profileViewsFromContent, measurement.impressions)
export const followConversion = (measurement: Measurement) => rate(measurement.followersGainedFromContent, measurement.impressions)
export const profileToFollowConversion = (measurement: Measurement) => rate(measurement.followersGainedFromContent, measurement.profileViewsFromContent)
export const reachFrequency = (measurement: Measurement) => rate(measurement.impressions, measurement.membersReached)

export const tailRatio = (measurements: Measurement[]) => {
  const at24h = measurements.find((measurement) => measurement.checkpoint === '24h')?.impressions ?? null
  const at72h = measurements.find((measurement) => measurement.checkpoint === '72h')?.impressions ?? null
  return rate(at72h, at24h)
}

export const qualifiedReactionRate = (reactions: AudienceReaction[]) => {
  const reviewedAudienceReactions = reactions.filter((reaction) => !reaction.ownerAuthored && reaction.icpMatch !== 'unknown')
  if (!reviewedAudienceReactions.length) return null
  return rate(reviewedAudienceReactions.filter((reaction) => reaction.icpMatch === 'yes').length, reviewedAudienceReactions.length)
}

export const followerDelta = (current: number | null, baseline: number | null) => {
  if (current === null || baseline === null) return null
  return current - baseline
}

export const requiredDailyImpressions = (target: number, actual: number | null, daysRemaining: number) => {
  if (actual === null || daysRemaining <= 0) return null
  return Math.max(0, target - actual) / daysRemaining
}

export const requiredDailyFollowerGrowth = (targetTotal: number, currentFollowers: number | null, daysRemaining: number) => {
  if (currentFollowers === null || daysRemaining <= 0) return null
  return Math.max(0, targetTotal - currentFollowers) / daysRemaining
}

export const trailingVelocity = (measurements: Measurement[], days: 3 | 7, now = new Date()) => {
  const cutoff = now.getTime() - days * DAY_MS
  const relevant = measurements.filter((measurement) => new Date(measurement.capturedAt).getTime() >= cutoff)
  const latest = aggregateLatestSnapshots(relevant).impressions
  return latest === null ? null : latest / days
}

export const forecastTotal = (current: number | null, dailyVelocity: number | null, daysRemaining: number) => {
  if (current === null || dailyVelocity === null) return null
  return current + dailyVelocity * daysRemaining
}

export interface RollupInput {
  key: string
  impressions: number | null
  engagements: number | null
}

export const rollupBy = (inputs: RollupInput[]) => {
  const groups = new Map<string, RollupInput[]>()
  for (const input of inputs) groups.set(input.key, [...(groups.get(input.key) ?? []), input])
  return [...groups.entries()]
    .map(([key, values]) => {
      const impressions = sumKnown(values.map((value) => value.impressions))
      const engagements = sumKnown(values.map((value) => value.engagements))
      return { key, sampleSize: values.length, impressions, engagements, normalizedRate: rate(engagements, impressions) }
    })
    .sort((a, b) => (b.impressions ?? -1) - (a.impressions ?? -1))
}

export const cumulativeByDay = (measurements: Measurement[]) => {
  const latest = aggregateLatestSnapshots(measurements).latestByPost
  const byDay = new Map<string, number>()
  for (const measurement of latest) {
    if (measurement.impressions === null) continue
    const day = measurement.capturedAt.slice(0, 10)
    byDay.set(day, (byDay.get(day) ?? 0) + measurement.impressions)
  }
  let cumulative = 0
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, impressions]) => ({
    date,
    daily: impressions,
    cumulative: (cumulative += impressions),
  }))
}
