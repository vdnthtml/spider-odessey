import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppContent } from '../src/App'
import { AppStateProvider } from '../src/state/AppStateContext'
import { createDemoState } from '../src/domain/seed'
import { APP_STORAGE_KEY } from '../src/domain/persistence'
import type { AppState, KnowledgeItem } from '../src/domain/types'

const renderAt = (path: string, initialState: AppState = createDemoState()) => render(
  <AppStateProvider initialState={initialState}>
    <MemoryRouter initialEntries={[path]}>
      <AppContent />
    </MemoryRouter>
  </AppStateProvider>,
)

const radarPacket = () => ({
  packet_type: 'daily_market_radar',
  packet_date: '2026-07-19',
  generated_at: '2026-07-19T05:44:11+05:30',
  candidate_wedges: [{
    id: 'radar-2026-07-19-ui',
    thesis: 'A tested radar thesis.',
    source_urls: ['https://example.com/source'],
    why_now: 'Fresh public evidence converged.',
    evidence: { verified_platform_facts: ['One fact.'], third_party_observations: [], account_specific_hypothesis: 'Test locally.', confidence_label: 'high' },
    risks: ['Do not overclaim.'],
    expiry_review_date: '2026-08-01',
    exact_next_research_or_creation_action: 'Verify before drafting.',
  }],
})

const ownerVoicePacket = () => ({
  schema_version: 1,
  packet_type: 'vedant_owner_voice_answers',
  packet_id: 'vedant-owner-voice-ui-test',
  captured_at: '2026-07-19',
  source_type: 'owner_supplied_voice_transcript',
  source_bank: 'assistant-returned-ambition-identity-44',
  canonical_app_bank_match: 'partial_only',
  content_authorized: false,
  publication_authorized: false,
  answers: Array.from({ length: 44 }, (_, index) => ({
    source_question_number: index + 1,
    label: index === 0 ? 'Desired reputation' : `Owner answer ${index + 1}`,
    coverage: 'strong',
    cleaned_answer: index === 0 ? 'Known for high agency, judgment and execution.' : `Owner answer body ${index + 1}.`,
    privacy_class: index === 0 ? 'public_safe_source' : 'approval_gated',
    evidence_status: 'not_applicable',
    mapped_app_question_ids: index === 0 ? ['interview-2'] : [],
    content_authorized: false,
  })),
})

const ownerDecisionPacket = () => ({
  schema_version: 1,
  packet_type: 'vedant_owner_yes_no_decisions',
  packet_id: 'vedant-owner-decisions-ui-test',
  captured_at: '2026-07-22',
  source_type: 'owner_maintained_learning_loop_workbook',
  source_workbook: 'LinkedIn V1 Manual Learning Loop.xlsx',
  decision_authority: 'explicit_answers_only',
  questions: [
    ...Array.from({ length: 13 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`),
    ...Array.from({ length: 14 }, (_, index) => `C${String(index + 1).padStart(2, '0')}`),
  ].map((questionId, index) => ({
    question_id: questionId,
    category: questionId.startsWith('P') ? 'Permission' : 'Operating policy',
    question: `Decision question ${questionId}?`,
    why_needed: 'Required for an explicit boundary.',
    answer: index >= 13 && index < 16 ? 'NO' : null,
    answered_at: index >= 13 && index < 16 ? '2026-07-20T19:59:45+05:30' : null,
    if_yes: 'Apply the yes consequence.',
    if_no: 'Apply the no consequence.',
    source_basis: 'Owner-maintained ledger.',
  })),
})

describe('critical product flows', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ url: 'https://www.linkedin.com/posts/new', title: 'A useful post', author: 'New source', description: 'Useful mechanism notes with a visible artifact.', imageUrl: 'https://example.com/artifact.jpg', videoUrl: '', publishedAt: '2026-07-19T10:00:00Z', siteName: 'LinkedIn' }) }))
  })

  it('updates the Command Center after sprint targets and baseline change', async () => {
    const user = userEvent.setup()
    renderAt('/settings')
    await user.clear(screen.getByLabelText('Impression target'))
    await user.type(screen.getByLabelText('Impression target'), '2000000')
    await user.type(screen.getByLabelText('Starting follower baseline'), '5000')
    await user.type(screen.getByLabelText('Current followers'), '5100')
    await user.click(screen.getByRole('button', { name: 'Save sprint settings' }))
    await user.click(screen.getByRole('link', { name: /Command Center/ }))
    expect(screen.getByText('2,000,000')).toBeInTheDocument()
    expect(screen.queryByText(/Enter baseline/)).not.toBeInTheDocument()
    expect(screen.getByText('+100')).toBeInTheDocument()
  })

  it('syncs the fixed Evidence Radar inbox into real research packets with a receipt', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => radarPacket() }))
    renderAt('/settings')
    expect(screen.getByText('0 radar packets')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sync latest radar' }))
    expect(await screen.findByText(/Imported 1 new packet/)).toBeInTheDocument()
    expect(screen.getByText('1 radar packet')).toBeInTheDocument()
    expect(screen.getByText(/No drafts or posts were created/)).toBeInTheDocument()
  })

  it('shows radar validation errors without mutating research state', async () => {
    const user = userEvent.setup()
    const invalid = radarPacket()
    invalid.candidate_wedges[0].source_urls = []
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => invalid }))
    renderAt('/settings')
    await user.click(screen.getByRole('button', { name: 'Sync latest radar' }))
    expect(await screen.findByText(/source_urls/)).toBeInTheDocument()
    expect(screen.getByText('0 radar packets')).toBeInTheDocument()
  })

  it('logs a human-supplied working-content reference without scraping LinkedIn', async () => {
    const user = userEvent.setup()
    renderAt('/working-content')
    await user.click(screen.getByRole('button', { name: 'Add reference' }))
    await user.type(screen.getByLabelText('LinkedIn post URL'), 'https://www.linkedin.com/posts/new')
    await user.type(screen.getByLabelText('Author as shown'), 'New source')
    await user.type(screen.getByLabelText('Original post text'), 'Useful mechanism notes with a visible artifact.')
    await user.click(screen.getByRole('button', { name: 'Log source' }))
    expect(await screen.findByRole('heading', { name: 'New source', level: 2 })).toBeInTheDocument()
    expect(screen.getByText('Read-only')).toBeInTheDocument()
    expect(screen.queryByLabelText('Author label')).not.toBeInTheDocument()
  })


  it('creates an experiment and moves it to another stage', async () => {
    const user = userEvent.setup()
    renderAt('/experiments')
    await user.click(screen.getByRole('button', { name: 'New experiment' }))
    await user.type(screen.getByLabelText('Experiment title'), 'Test one variable')
    await user.type(screen.getByLabelText('Hypothesis'), 'A concrete artifact increases qualified visits.')
    await user.selectOptions(screen.getByLabelText('Stage'), 'backlog')
    await user.click(screen.getByRole('button', { name: 'Create experiment' }))
    const card = screen.getByTestId(/experiment-card-Test-one-variable/)
    expect(within(card).getByText('Backlog')).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'Move to planned' }))
    expect(within(screen.getByTestId(/experiment-card-Test-one-variable/)).getByText('Planned')).toBeInTheDocument()
  })

  it('edits, approves, and copies final content when checks pass', async () => {
    const user = userEvent.setup()
    renderAt('/content')
    await user.selectOptions(screen.getByLabelText('Content piece'), 'content-3')
    await user.clear(screen.getByLabelText('Final copy'))
    await user.type(screen.getByLabelText('Final copy'), 'Human edited final copy.')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await user.click(screen.getByRole('button', { name: 'Approve content' }))
    expect(screen.queryByRole('button', { name: 'Approve content' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy final copy' }))
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })

  it('clears final-post approval when attached source lineage changes', async () => {
    const user = userEvent.setup()
    renderAt('/content?post=content-3')
    expect(screen.queryByRole('button', { name: 'Approve content' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Manage source ledger' }))
    const dialog = screen.getByRole('dialog', { name: 'Manage source ledger' })
    await user.click(within(dialog).getByLabelText('Attach Direct and specific'))
    await user.click(within(dialog).getByRole('button', { name: 'Save source ledger' }))

    expect(screen.getByRole('button', { name: 'Approve content' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Posted' })).toBeDisabled()
  })

  it('visibly blocks approval without sources or verified claims', async () => {
    const user = userEvent.setup()
    renderAt('/content')
    await user.selectOptions(screen.getByLabelText('Content piece'), 'content-4')
    expect(screen.getByText(/Approval blocked/)).toBeInTheDocument()
    expect(screen.getByText(/Explicit Vedant source is missing/i)).toBeInTheDocument()
    expect(screen.getByText(/External evidence or verified first-party proof is missing/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve content' })).toBeDisabled()
  })

  it('disables Posted when a previously approved post has a revoked imported source', () => {
    const state = createDemoState()
    const revoked: KnowledgeItem = {
      id: 'owner-voice:ui:q01', kind: 'claim_allowed', title: 'Revoked answer', body: 'No longer authorized.', sourceUrl: '', proofStatus: 'not_applicable', label: 'demo',
      sourceOrigin: 'owner_voice_packet', sourcePacketId: 'ui', sourceQuestionNumber: 1, privacyClass: 'public_safe_source', evidenceStatus: 'not_applicable', coverage: 'strong', mappedAppQuestionIds: [], environmentClass: 'demo',
      contentApproved: false, contentApprovedAt: null, contentApprovalDigest: null,
    }
    const blocked = {
      ...state,
      knowledge: [...state.knowledge, revoked],
      contentPieces: state.contentPieces.map((piece) => piece.id === 'content-3' ? { ...piece, sourceMaterialIds: [revoked.id, state.workingContent[0].id], approvalStatus: 'approved' as const } : piece),
    }

    renderAt('/content?post=content-3', blocked)
    expect(screen.getByRole('button', { name: 'Posted' })).toBeDisabled()
    expect(screen.getByText(/Selected owner source is not approved/)).toBeInTheDocument()
  })

  it('creates a genuinely blank post and blocks approval until Vedant supplies an explicit source', async () => {
    const user = userEvent.setup()
    renderAt('/content')
    await user.click(screen.getByRole('button', { name: 'New post' }))
    const dialog = screen.getByRole('dialog', { name: 'Create from intelligence' })
    await user.click(within(dialog).getByRole('button', { name: 'Blank idea' }))
    await user.type(within(dialog).getByLabelText('Working title'), 'Unproven thought')
    await user.type(within(dialog).getByLabelText(/^Narrative direction/), 'Test one idea without inventing the source.')
    await user.click(within(dialog).getByRole('button', { name: /Create connected draft/ }))

    expect(screen.getByText(/Explicit Vedant source is missing/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve content' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Manage source ledger' }))
    const sourceDialog = screen.getByRole('dialog', { name: 'Manage source ledger' })
    await user.click(within(sourceDialog).getByLabelText('Attach Evidence-led growth'))
    await user.click(within(sourceDialog).getByLabelText('Attach Anika Patel'))
    await user.click(within(sourceDialog).getByRole('button', { name: 'Save source ledger' }))

    expect(screen.queryByText(/Explicit Vedant source is missing/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve content' })).toBeEnabled()
  })

  it('shows the post value contract and lets Vedant choose the promised value', async () => {
    const user = userEvent.setup()
    renderAt('/content')
    await user.selectOptions(screen.getByLabelText('Content piece'), 'content-1')

    expect(screen.getByLabelText('Value proposition')).toHaveValue('value-1')
    expect(screen.getByRole('heading', { name: 'LinkedIn distribution contract' })).toBeInTheDocument()
    expect(screen.getByText(/Semantic match/)).toBeInTheDocument()
    expect(screen.getByText('long dwell + saves + sends')).toBeInTheDocument()
  })

  it('shows the shortest source-to-value path on the Command Center', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { name: 'Shortest path to value' })).toBeInTheDocument()
    expect(screen.getByText('Understand the feed')).toBeInTheDocument()
    expect(screen.getByText('Capture Vedant')).toBeInTheDocument()
    expect(screen.getByText('Learn and compound')).toBeInTheDocument()
  })

  it('logs one Posted click and moves approved content into automatic tracking', async () => {
    const user = userEvent.setup()
    renderAt('/content')
    await user.selectOptions(screen.getByLabelText('Content piece'), 'content-3')
    await user.click(screen.getByRole('button', { name: 'Posted' }))
    await user.type(screen.getByLabelText('Public LinkedIn post URL'), 'https://www.linkedin.com/posts/vedantswami_test-activity-123')
    await user.click(screen.getByRole('button', { name: 'Confirm Posted' }))
    expect(screen.getByText(/Import owner checkpoints until an approved post URN mapping is available/)).toBeInTheDocument()
    expect(screen.getByText('First sync pending')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Posted' })).toBeDisabled()
    expect(screen.getByRole('heading', { name: 'Comment & conversion review' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Owner-visible comments'), 'Can you share the checklist?')
    await user.click(screen.getByRole('button', { name: 'Classify and retain comments' }))
    expect(screen.getByText('1 new comment retained for account-local learning.')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(/ICP match for comment-learning/), 'yes')
    await user.selectOptions(screen.getByLabelText(/Conversion for comment-learning/), 'repository_visit')
    expect(screen.getByText(/Reviewed/)).toBeInTheDocument()
  })

  it('edits ICP, value, and touchpoint terms from the Audience UI', async () => {
    const user = userEvent.setup()
    renderAt('/audience')
    await user.click(screen.getByRole('button', { name: 'Edit Technical founders' }))
    await user.clear(screen.getByLabelText('ICP name'))
    await user.type(screen.getByLabelText('ICP name'), 'Founder builders')
    await user.click(screen.getByRole('button', { name: 'Save ICP' }))
    expect(screen.getByRole('heading', { name: 'Founder builders' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit value Proof before prescription' }))
    await user.clear(screen.getByLabelText('Value proposition name'))
    await user.type(screen.getByLabelText('Value proposition name'), 'Evidence before advice')
    await user.click(screen.getByRole('button', { name: 'Save value proposition' }))
    expect(screen.getByText('Evidence before advice')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit touchpoint Feed discovery' }))
    await user.clear(screen.getByLabelText('Touchpoint name'))
    await user.type(screen.getByLabelText('Touchpoint name'), 'Qualified feed discovery')
    await user.click(screen.getByRole('button', { name: 'Save touchpoint' }))
    expect(screen.getByText('Qualified feed discovery')).toBeInTheDocument()
  })

  it('generates a source-bound candidate batch and requires champion selection', async () => {
    const user = userEvent.setup()
    renderAt('/content')
    expect(screen.getByRole('heading', { name: 'LinkedIn Content Reward Map' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Generate 3 routes/ }))
    const dialog = screen.getByRole('dialog', { name: 'Generate candidate batch' })
    await user.type(within(dialog).getByLabelText('Candidate promised value'), 'Give operators a concrete system they can inspect.')
    await user.click(within(dialog).getByRole('button', { name: 'Generate candidates' }))
    expect(screen.getByRole('heading', { name: 'Champion Lab' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hook Lab' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Value Gate' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Humanity Check' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'CTA Lab' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Select champion' })).toHaveLength(3)
    await user.click(screen.getAllByRole('button', { name: 'Select champion' })[0])
    expect(screen.getByText('Champion selected')).toBeInTheDocument()
    expect(screen.getByText('Selected champion · shown in full')).toBeInTheDocument()
  })

  it('saves an interview answer as explicit Vedant Brain source material', async () => {
    const user = userEvent.setup()
    renderAt('/knowledge')
    expect(screen.getByRole('heading', { name: 'Interview Vedant' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Interview answer'), 'I trust a system when I can reproduce the receipt and find the exact source.')
    await user.click(screen.getByRole('button', { name: 'Save to Vedant Brain' }))
    expect(screen.getByText(/I trust a system when I can reproduce/)).toBeInTheDocument()
  })

  it('imports the answered owner packet, keeps it separate from the app interview, and requires explicit content approval', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ownerVoicePacket() }))
    renderAt('/knowledge')

    expect(screen.getByText('0/44 imported')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Import my 44 answers' }))

    expect(await screen.findByText('44/44 imported')).toBeInTheDocument()
    expect(screen.getByText('Q1 · Desired reputation')).toBeInTheDocument()
    expect(screen.getByText('0 approved for content')).toBeInTheDocument()
    expect(screen.getByText('0/0 answered')).toBeInTheDocument()

    expect(screen.queryByRole('button', { name: 'Approve public-safe answers' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Approve Q1 · Desired reputation' }))
    expect(screen.getByText('1 approved for content')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Revoke Q1 · Desired reputation' })).toBeInTheDocument()
  })

  it('syncs the complete yes/no ledger while preserving the 24 unresolved answers', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ownerDecisionPacket() }))
    renderAt('/knowledge')

    expect(screen.getByText('0/27 decisions synced')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sync yes/no ledger' }))

    expect(await screen.findByText('3/27 answered')).toBeInTheDocument()
    expect(screen.getByText('24 unresolved')).toBeInTheDocument()
    expect(screen.getByText('Decision question C01?')).toBeInTheDocument()
    expect(screen.getAllByText('NO').length).toBeGreaterThanOrEqual(3)
    expect(screen.getByText('Decision question P01?')).toBeInTheDocument()
    expect(screen.getAllByText('UNRESOLVED').length).toBeGreaterThanOrEqual(1)
  })

  it('imports against current state so an interview answer saved during fetch is not lost', async () => {
    const user = userEvent.setup()
    let resolveFetch: ((value: { ok: boolean; status: number; json: () => Promise<ReturnType<typeof ownerVoicePacket>> }) => void) | undefined
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise((resolve) => { resolveFetch = resolve })))
    renderAt('/knowledge')

    await user.click(screen.getByRole('button', { name: 'Import my 44 answers' }))
    await user.type(screen.getByLabelText('Interview answer'), 'This answer was saved while the packet fetch was pending.')
    await user.click(screen.getByRole('button', { name: 'Save to Vedant Brain' }))
    expect(localStorage.getItem(APP_STORAGE_KEY)).toContain('saved while the packet fetch was pending')

    resolveFetch?.({ ok: true, status: 200, json: async () => ownerVoicePacket() })
    expect(await screen.findByText('44/44 imported')).toBeInTheDocument()
    expect(localStorage.getItem(APP_STORAGE_KEY)).toContain('saved while the packet fetch was pending')
  })

  it('editing an approved imported answer visibly revokes its content approval', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ownerVoicePacket() }))
    renderAt('/knowledge')
    await user.click(screen.getByRole('button', { name: 'Import my 44 answers' }))
    await screen.findByText('44/44 imported')
    await user.click(screen.getByRole('button', { name: 'Approve Q1 · Desired reputation' }))
    expect(screen.getByRole('button', { name: 'Revoke Q1 · Desired reputation' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Edit Q1 · Desired reputation' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit source record' })
    await user.clear(within(dialog).getByLabelText('Explicit source material / note'))
    await user.type(within(dialog).getByLabelText('Explicit source material / note'), 'Corrected owner answer after approval.')
    await user.click(within(dialog).getByRole('button', { name: 'Save source' }))

    expect(screen.getByRole('button', { name: 'Approve Q1 · Desired reputation' })).toBeInTheDocument()
    expect(screen.getByText('Corrected owner answer after approval.')).toBeInTheDocument()
  })
})
