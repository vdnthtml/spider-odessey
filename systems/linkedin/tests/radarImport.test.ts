import { describe, expect, it } from 'vitest'
import { importRadarPacket } from '../src/domain/radarImport'
import type { ResearchPacket } from '../src/domain/types'

const validPacket = () => ({
  schema_version: 1,
  packet_type: 'daily_market_radar',
  packet_date: '2026-07-19',
  generated_at: '2026-07-19T05:44:11+05:30',
  candidate_wedges: [{
    id: 'radar-2026-07-19-01',
    thesis: 'The agent bottleneck is operator control.',
    source_urls: ['https://example.com/source-a', 'https://example.com/source-b'],
    local_artifact_paths: ['docs/PERSONAL_BRAND_DISTRIBUTION_ENGINE_V2.md'],
    why_now: 'Independent product and user signals converged this week.',
    target_outcome: 'Useful conversations with AI operators.',
    evidence: {
      classification: 'cross-source trend',
      verified_platform_facts: ['A bounded workflow launched.'],
      third_party_observations: ['Users discussed isolation.'],
      account_specific_hypothesis: 'This framing may fit Vedant.',
      confidence_label: 'high',
    },
    risks: ['Do not claim universal adoption.'],
    expiry_review_date: '2026-07-26',
    exact_next_research_or_creation_action: 'Verify the implementation before drafting.',
  }],
})

describe('daily radar inbox import', () => {
  it('maps a valid wedge to a bounded real research packet and durable receipt', () => {
    const result = importRadarPacket([], validPacket(), '2026-07-19T12:00:00.000Z')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.researchPackets).toEqual([expect.objectContaining({
      id: 'radar-inbox:radar-2026-07-19-01',
      question: 'The agent bottleneck is operator control.',
      audienceProblem: 'Independent product and user signals converged this week.',
      sources: ['https://example.com/source-a', 'https://example.com/source-b'],
      confidence: 'high',
      reviewDate: '2026-07-26',
      status: 'ready',
      label: 'real',
      connectedContentIds: [],
    })])
    expect(result.researchPackets[0].claimsEvidence).toContain('Verified: A bounded workflow launched.')
    expect(result.researchPackets[0].claimsEvidence).toContain('Hypothesis: This framing may fit Vedant.')
    expect(result.researchPackets[0].claimsEvidence).toContain('Local proof lead: docs/PERSONAL_BRAND_DISTRIBUTION_ENGINE_V2.md')
    expect(result.receipt).toEqual(expect.objectContaining({
      packetDate: '2026-07-19',
      generatedAt: '2026-07-19T05:44:11+05:30',
      importedAt: '2026-07-19T12:00:00.000Z',
      acceptedCount: 1,
      updatedCount: 0,
      skippedCount: 0,
      sourcePath: 'data/inbox/latest-market-radar.json',
      provenance: 'local_radar_inbox',
      errors: [],
    }))
  })

  it('rejects an invalid packet atomically without changing existing research', () => {
    const existing: ResearchPacket[] = [{
      id: 'manual-1', question: 'Keep me', audienceProblem: 'Existing work', sources: ['owner note'],
      claimsEvidence: 'Manual evidence', confidence: 'medium', reviewDate: '2026-08-01', connectedContentIds: [], status: 'open', label: 'real',
    }]
    const packet = validPacket()
    packet.candidate_wedges[0].source_urls = []
    const result = importRadarPacket(existing, packet, '2026-07-19T12:00:00.000Z')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.join(' ')).toContain('source_urls')
    expect(existing).toHaveLength(1)
    expect(existing[0].id).toBe('manual-1')
  })

  it('rejects unsafe source schemes and malformed dates', () => {
    const unsafe = validPacket()
    unsafe.candidate_wedges[0].source_urls = ['javascript:alert(1)']
    unsafe.candidate_wedges[0].expiry_review_date = 'tomorrow'
    const result = importRadarPacket([], unsafe, '2026-07-19T12:00:00.000Z')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.join(' ')).toContain('source_urls')
    expect(result.errors.join(' ')).toContain('expiry_review_date')
  })

  it('rejects malformed packet dates and generated timestamps', () => {
    const malformed = validPacket()
    malformed.packet_date = '2026-02-30'
    malformed.generated_at = '2026-07-19 05:44:11'
    const result = importRadarPacket([], malformed, '2026-07-19T12:00:00.000Z')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.join(' ')).toContain('packet_date')
    expect(result.errors.join(' ')).toContain('generated_at')
  })

  it('is idempotent and updates an imported wedge without duplicating manual packets', () => {
    const first = importRadarPacket([], validPacket(), '2026-07-19T12:00:00.000Z')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const manual: ResearchPacket = {
      id: 'manual-1', question: 'Keep me', audienceProblem: 'Existing work', sources: ['owner note'],
      claimsEvidence: 'Manual evidence', confidence: 'medium', reviewDate: '2026-08-01', connectedContentIds: [], status: 'open', label: 'real',
    }
    const changed = validPacket()
    changed.candidate_wedges[0].thesis = 'Updated control-plane thesis.'
    const second = importRadarPacket([manual, ...first.researchPackets], changed, '2026-07-20T12:00:00.000Z')
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.researchPackets).toHaveLength(2)
    expect(second.researchPackets.find((item) => item.id === 'manual-1')?.question).toBe('Keep me')
    expect(second.researchPackets.find((item) => item.id.startsWith('radar-inbox:'))?.question).toBe('Updated control-plane thesis.')
    expect(second.receipt.acceptedCount).toBe(0)
    expect(second.receipt.updatedCount).toBe(1)
    expect(second.receipt.skippedCount).toBe(0)
  })
})
