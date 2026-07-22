import { describe, expect, it } from 'vitest'
import { createDemoState } from '../src/domain/seed'
import {
  assessHumanity,
  assessValue,
  buildContentRewardMap,
  buildCtaOptions,
  classifyComment,
  generateHookOptions,
  humanizePreservingRetention,
  proposeHumanization,
} from '../src/domain/contentJudgment'

describe('content judgment engine', () => {
  it('separates verified platform behavior, reference evidence, and account-local proof', () => {
    const state = createDemoState()
    const map = buildContentRewardMap(state)
    expect(map.platform.verified.some((item) => item.includes('long dwell'))).toBe(true)
    expect(map.platform.boundary).toContain('360Brew')
    expect(map.platform.boundary).toContain('not confirmed')
    expect(map.referenceSignals).toHaveLength(0)
    expect(map.accountSignals.sampleSize).toBe(0)
    expect(map.accountSignals.status).toBe('missing')

    state.workingContent[0].label = 'real'
    state.contentPieces[0].label = 'real'
    const existingSnapshotCount = state.measurements.filter((item) => item.postId === state.contentPieces[0].id && item.impressions !== null).length
    const original = state.measurements.find((item) => item.postId === state.contentPieces[0].id)!
    state.measurements.push({ ...original, id: 'later-checkpoint', capturedAt: '2026-07-20T10:00:00.000Z', impressions: (original.impressions ?? 0) + 100 })
    const ownerMap = buildContentRewardMap(state)
    expect(ownerMap.referenceSignals).toHaveLength(1)
    expect(ownerMap.accountSignals.sampleSize).toBe(1)
    expect(ownerMap.accountSignals.snapshotCount).toBe(existingSnapshotCount + 1)
    expect(ownerMap.accountSignals.caveat).toContain('account-local')
  })

  it('creates source-bound hook options with different mechanisms and retention bridges', () => {
    const state = createDemoState()
    const hooks = generateHookOptions({
      reference: state.workingContent[0],
      sources: [state.knowledge[0]],
      promisedValue: 'A preflight sequence that catches context failure before execution.',
    })
    expect(hooks).toHaveLength(6)
    expect(new Set(hooks.map((item) => item.mechanism)).size).toBe(6)
    expect(hooks.every((item) => item.text.trim() && item.retentionBridge.trim())).toBe(true)
    expect(hooks.every((item) => item.sourceBasis.length > 0)).toBe(true)
  })

  it('does not invent first-person ownership when the Vedant source is not first-person', () => {
    const state = createDemoState()
    const source = { ...state.knowledge[0], kind: 'raw_thought' as const, body: 'Inspectable preflight checks expose a stale workspace before execution.' }
    const hooks = generateHookOptions({ reference: state.workingContent[0], sources: [source], promisedValue: 'a preflight check' })
    expect(hooks.map((item) => `${item.text} ${item.retentionBridge}`).join(' ')).not.toMatch(/\b(I|my)\b/)
    expect(hooks.find((item) => item.mechanism === 'costly_mistake')?.risk).toContain('No first-person scar')
  })

  it('blocks half-assed value and raises readiness when lived detail and proof exist', () => {
    const state = createDemoState()
    const weak = assessValue({ sources: [state.knowledge[0]], reference: state.workingContent[0], promisedValue: 'Value', draft: 'AI is changing everything.' })
    const strong = assessValue({
      sources: [{ ...state.knowledge[0], kind: 'proof', proofStatus: 'verified', body: 'I ran the preflight on 12 repository tasks. It caught 3 wrong-workspace attempts before any file changed.' }],
      reference: state.workingContent[0],
      promisedValue: 'A five-step preflight checklist operators can use before an agent touches a repository.',
      draft: 'I ran this on 12 repository tasks. Three were pointed at the wrong workspace. The preflight stopped them before a file changed. Here is the exact five-step check.',
    })
    expect(weak.ready).toBe(false)
    expect(weak.blockers.length).toBeGreaterThan(0)
    expect(strong.score).toBeGreaterThan(weak.score)
    expect(strong.ready).toBe(true)
  })

  it('does not award proof because the draft merely says artifact or repository', () => {
    const state = createDemoState()
    const source = { ...state.knowledge[0], kind: 'raw_thought' as const, proofStatus: 'not_applicable' as const }
    const result = assessValue({ sources: [source], reference: state.workingContent[0], promisedValue: 'A concrete workflow an operator can apply before execution.', draft: 'I have an artifact, repository and test. Because the system works, use it.' })
    expect(result.components.proof).toBe(0)
    expect(result.ready).toBe(false)
  })

  it('flags polished AI structure without deleting source-specific density', () => {
    const generic = assessHumanity('In today’s rapidly evolving landscape, it is important to note that AI is not just a tool—it is a game-changer. Here are three key insights. What do you think?')
    const specific = assessHumanity('I pointed an agent at the wrong repository last week. It passed its own checks because I had never made workspace identity part of the check. That was the bug.')
    expect(generic.aiTells.length).toBeGreaterThan(2)
    expect(specific.score).toBeGreaterThan(generic.score)
    expect(specific.preservedStrengths).toContain('first-person ownership')
  })

  it('humanizes by removing AI scaffolding while preserving the hook and concrete proof', () => {
    const result = humanizePreservingRetention('I ran this on 12 repository tasks.\n\nIn today’s rapidly evolving landscape, it is important to note that this is not just a prompt problem—it is a game-changer.\n\nHere are three key insights. The preflight caught 3 wrong workspaces before any file changed.')
    expect(result.text).toContain('I ran this on 12 repository tasks.')
    expect(result.text).toContain('caught 3 wrong workspaces')
    expect(result.text).not.toMatch(/rapidly evolving|important to note|game-changer|three key insights/i)
    expect(result.preservedOpening).toBe(true)
  })

  it('audits every number, hook, promised value and CTA before a humanization can apply', () => {
    const state = createDemoState()
    const piece = { ...state.contentPieces[2], hookText: 'I ran 12 checks before the deployment.', distributionGoal: 'A preflight rule operators can inspect.', ctaText: 'Inspect the receipt.', finalCopy: 'I ran 12 checks before the deployment.\n\nIn today’s rapidly evolving landscape, the receipt caught 3 failures. A preflight rule operators can inspect.\n\nInspect the receipt.' }
    const proposal = proposeHumanization(piece, state)
    expect(proposal.retention.passed).toBe(true)
    expect(proposal.output).toContain('12')
    expect(proposal.output).toContain('3')
    expect(proposal.output).toContain('Inspect the receipt.')
  })

  it('creates CTAs for different response jobs instead of repeating a generic question', () => {
    const options = buildCtaOptions('mofu', 'a reusable preflight checklist')
    expect(options.length).toBeGreaterThanOrEqual(4)
    expect(new Set(options.map((item) => item.intent)).size).toBeGreaterThanOrEqual(4)
    expect(options.some((item) => item.intent === 'save_send')).toBe(true)
    expect(options.some((item) => item.intent === 'qualified_reply')).toBe(true)
  })

  it('classifies owner-supplied comments for learning without pretending sentiment is certain', () => {
    expect(classifyComment('Can you share the checklist?').reactionType).toBe('requests_artifact')
    expect(classifyComment('We hit this exact failure in our repo last month.').reactionType).toBe('shares_experience')
    expect(classifyComment('I disagree. The model is the bottleneck.').reactionType).toBe('disagrees')
    expect(classifyComment('Interesting')).toMatchObject({ reactionType: 'unknown', confidence: 'low' })
  })
})
