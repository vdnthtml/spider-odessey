import type { AgentArtifact, AgentCarouselSlide, AgentMessage, AppState, CarouselSlideType, CarouselTheme, ContentPiece, KnowledgeItem, WorkingContentExample } from './types'

const CAROUSEL_THEMES: CarouselTheme[] = ['war-room-ledger', 'signal-dark', 'editorial-bone', 'proof-light']
const SLIDE_TYPES: CarouselSlideType[] = ['cover', 'statement', 'proof', 'list', 'payoff', 'cta']

const words = (value: string) => value.toLowerCase().match(/[a-z0-9]+/g) ?? []
const overlap = (query: string, value: string) => {
  const terms = new Set(words(query).filter((word) => word.length > 3))
  return words(value).reduce((score, word) => score + (terms.has(word) ? 1 : 0), 0)
}

const chooseSources = (state: AppState, prompt: string) => {
  const knowledge = state.knowledge
    .filter((item) => (item.environmentClass ?? item.label) === state.workspaceMode && item.kind !== 'claim_banned' && item.contentApproved !== false)
    .map((item) => ({ item, score: overlap(prompt, `${item.title} ${item.body}`) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map(({ item }) => item)
  const reference = state.workingContent
    .filter((item) => (item.environmentClass ?? item.label) === state.workspaceMode)
    .map((item) => ({ item, score: overlap(prompt, `${item.postText ?? ''} ${item.topics?.join(' ') ?? ''} ${item.analysisSummary ?? ''}`) }))
    .sort((a, b) => b.score - a.score)[0]?.item
  return { knowledge, reference }
}

const topicFrom = (prompt: string) => prompt
  .replace(/\b(make|create|write|generate|build|draft|me|a|an|the|linkedin|post|carousel|about|on|for)\b/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim() || 'a connected content system'

const sourceLine = (knowledge: KnowledgeItem[], reference?: WorkingContentExample) => {
  const ownerIdea = knowledge[0]?.body.replace(/^DEMO source thought:\s*/i, '') ?? 'Start from explicit owner knowledge, not a blank prompt.'
  const pattern = reference?.reusablePattern ?? 'Show the mechanism, the boundary and the next decision.'
  return { ownerIdea, pattern }
}

export const generateAgentArtifact = (state: AppState, prompt: string): AgentArtifact => {
  const kind = /carousel|slides?|document/i.test(prompt) ? 'carousel' : 'post'
  const topic = topicFrom(prompt)
  const { knowledge, reference } = chooseSources(state, prompt)
  const { ownerIdea, pattern } = sourceLine(knowledge, reference)
  const title = topic.charAt(0).toUpperCase() + topic.slice(1)
  const hook = `The hard part of ${topic} is not creating more. It is deciding what the system should remember.`
  const body = `${hook}\n\n${ownerIdea}\n\nHere is the operating rule:\n\n1. Start with a source you can point to.\n2. Turn it into one clear mechanism.\n3. Keep the human in control of the final claim.\n4. Measure what happened and feed it into the next draft.\n\n${pattern}\n\nWhat part of this loop still lives in your head?`
  const slides = kind === 'carousel' ? [
    { number: 1, title: hook, body: 'A source-to-learning carousel' },
    { number: 2, title: 'Most content starts from zero', body: 'The idea, evidence and performance are stored in different places.' },
    { number: 3, title: 'Start with retained evidence', body: knowledge[0]?.title ?? 'Use an explicit owner source.' },
    { number: 4, title: 'Extract one mechanism', body: reference?.mechanism ?? 'Turn the source into a decision the reader can reuse.' },
    { number: 5, title: 'Draft with a boundary', body: 'No invented proof. No copied wording. Final claims stay human-controlled.' },
    { number: 6, title: 'Publish, measure, learn', body: 'Connect the result to the next experiment instead of starting over.' },
    { number: 7, title: 'The system should remember', body: 'What would your next post know if your last post could teach it?' },
  ] : []
  const sourceIds = [...knowledge.map((item) => item.id), ...(reference ? [reference.id] : [])]
  const sourceLabels = [...knowledge.map((item) => item.title), ...(reference ? [`${reference.authorLabel} · ${reference.hookPattern}`] : [])]
  return {
    kind,
    title,
    format: kind === 'carousel' ? 'document' : 'text',
    copy: body,
    theme: 'war-room-ledger',
    slides: slides.map((slide, index) => ({ ...slide, eyebrow: index === 0 ? 'VEDANT OS / FIELD NOTE' : `SYSTEM / ${String(index + 1).padStart(2, '0')}`, type: index === 0 ? 'cover' : index === slides.length - 1 ? 'cta' : 'statement' } as AgentCarouselSlide)),
    sourceIds,
    sourceLabels,
    stages: [
      { label: 'Intent', detail: `${kind === 'carousel' ? 'Carousel' : 'Post'} about ${topic}` },
      { label: 'Dystopia retrieval', detail: `${sourceIds.length} matching owner/reference sources selected` },
      { label: 'Structure', detail: reference?.reusablePattern ?? 'Mechanism-first operator narrative' },
      { label: 'Draft', detail: kind === 'carousel' ? `${slides.length} slides plus LinkedIn caption` : `${body.split(/\s+/).length} words` },
      { label: 'Human gate', detail: 'Saved as draft; approval and publishing remain manual' },
    ],
  }
}

export const buildAgentContext = (state: AppState, prompt: string) => {
  const { knowledge, reference } = chooseSources(state, prompt)
  const patterns = state.contentPatterns
    .map((item) => ({ item, score: overlap(prompt, `${item.title} ${item.summary} ${item.principle ?? ''}`) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ item }) => ({ id: item.id, title: item.title, summary: item.summary, principle: item.principle ?? '', nextMove: item.nextMove ?? '' }))
  return {
    ownerKnowledge: knowledge.map((item) => ({ id: item.id, title: item.title, body: item.body, kind: item.kind, proofStatus: item.proofStatus })),
    references: reference ? [{ id: reference.id, author: reference.authorLabel, hook: reference.hookPattern, mechanism: reference.mechanism, reusablePattern: reference.reusablePattern, summary: reference.analysisSummary ?? '' }] : [],
    patterns,
    audience: state.icps.slice(0, 4).map((item) => ({ id: item.id, name: item.name, description: item.description })),
    valuePropositions: state.valuePropositions.slice(0, 4).map((item) => ({ id: item.id, name: item.name, promise: item.promise })),
    recentPosts: state.contentPieces.slice(-5).map((item) => ({ id: item.id, title: item.title, format: item.format, approvalStatus: item.approvalStatus })),
  }
}

export const mergeModelArtifact = (state: AppState, prompt: string, payload: unknown, previousArtifact?: AgentArtifact): { message: string; artifact?: AgentArtifact } => {
  const generatedFallback = generateAgentArtifact(state, prompt)
  const fallback = previousArtifact ?? generatedFallback
  const expectsArtifact = Boolean(previousArtifact) || /post|carousel|slides?|draft|write|create|rewrite|revise|change|edit/i.test(prompt)
  if (!payload || typeof payload !== 'object') return { message: String(payload || fallback.copy), artifact: expectsArtifact ? fallback : undefined }
  const value = payload as Record<string, unknown>
  const message = typeof value.message === 'string' && value.message.trim() ? value.message.trim() : fallback.copy
  const requestedArtifact = value.artifact && typeof value.artifact === 'object' ? value.artifact as Record<string, unknown> : null
  if (!requestedArtifact) return { message }
  const kind = requestedArtifact.kind === 'carousel' ? 'carousel' : requestedArtifact.kind === 'answer' ? 'answer' : requestedArtifact.kind === 'post' ? 'post' : fallback.kind
  const rawSlides = Array.isArray(requestedArtifact.slides) ? requestedArtifact.slides : []
  const slides = rawSlides.slice(0, 12).map((slide, index) => {
    const item = slide && typeof slide === 'object' ? slide as Record<string, unknown> : {}
    const stats = Array.isArray(item.stats) ? item.stats.slice(0, 3).map((stat) => {
      const value = stat && typeof stat === 'object' ? stat as Record<string, unknown> : {}
      return { value: String(value.value ?? ''), label: String(value.label ?? '') }
    }).filter((stat) => stat.value || stat.label) : undefined
    const slideType = SLIDE_TYPES.includes(item.type as CarouselSlideType) ? item.type as CarouselSlideType : index === 0 ? 'cover' : index === rawSlides.length - 1 ? 'cta' : 'statement'
    return {
      number: index + 1,
      title: String(item.title ?? `Slide ${index + 1}`).slice(0, 220),
      body: String(item.body ?? '').slice(0, 1200),
      eyebrow: typeof item.eyebrow === 'string' ? item.eyebrow.slice(0, 90) : undefined,
      type: slideType,
      bullets: Array.isArray(item.bullets) ? item.bullets.map(String).map((bullet) => bullet.slice(0, 240)).slice(0, 6) : undefined,
      stats,
    }
  })
  const requestedTheme = requestedArtifact.theme as CarouselTheme
  const theme = CAROUSEL_THEMES.includes(requestedTheme) ? requestedTheme : fallback.theme ?? 'war-room-ledger'
  const previousStages = previousArtifact?.stages ?? generatedFallback.stages
  return {
    message,
    artifact: {
      ...fallback,
      kind,
      format: kind === 'carousel' ? 'document' : 'text',
      theme,
      title: typeof requestedArtifact.title === 'string' && requestedArtifact.title.trim() ? requestedArtifact.title.trim() : fallback.title,
      copy: typeof requestedArtifact.copy === 'string' && requestedArtifact.copy.trim() ? requestedArtifact.copy.trim() : fallback.copy,
      slides: kind === 'carousel' && slides.length ? slides : kind === 'carousel' ? fallback.slides : [],
      stages: previousStages.map((stage) => stage.label === 'Draft' ? { ...stage, detail: `${previousArtifact ? 'Revised' : 'Generated'} by Codex · ${kind === 'carousel' ? `${slides.length || fallback.slides.length} slides` : 'LinkedIn draft'}` } : stage),
    },
  }
}

export const threadTitle = (message: string) => {
  const compact = message.replace(/\s+/g, ' ').trim()
  return compact.length > 48 ? `${compact.slice(0, 47).trim()}…` : compact || 'New conversation'
}

export const agentHistoryForRequest = (messages: AgentMessage[]) => messages.slice(-10).map((item) => ({
  role: item.role,
  text: item.text.slice(0, 6000),
  feedback: item.feedback,
  artifact: item.artifact ? {
    kind: item.artifact.kind,
    title: item.artifact.title,
    theme: item.artifact.theme,
    copy: item.artifact.copy.slice(0, 6000),
    slides: item.artifact.slides,
  } : undefined,
}))

export const artifactToContentPiece = (state: AppState, artifact: AgentArtifact, id: string): ContentPiece => ({
  id,
  title: artifact.title,
  personaId: state.personas[0]?.id,
  narrative: `Generated in chat from ${artifact.sourceLabels.join(', ')}.`,
  patternIds: [],
  draft: artifact.copy,
  finalCopy: artifact.copy,
  sourceMaterialIds: artifact.sourceIds,
  icpId: state.icps[0]?.id ?? '',
  valuePropositionId: state.valuePropositions[0]?.id ?? '',
  format: artifact.format,
  imageReferences: [],
  assetBrief: artifact.kind === 'carousel' ? [`Theme: ${artifact.theme ?? 'war-room-ledger'}`, ...artifact.slides.map((slide) => `${slide.number}. [${slide.type ?? 'statement'}] ${slide.title} — ${slide.body}${slide.bullets?.length ? ` | ${slide.bullets.join(' · ')}` : ''}`)].join('\n') : '',
  claimChecks: [],
  feedback: 'Generated in Dystopia chat. Review the voice, evidence and final claims before approval.',
  approvalStatus: 'draft',
  approvalAuditNote: '',
  scheduledAt: null,
  publishedAt: null,
  publicPostUrl: '',
  label: state.workspaceMode,
  environmentClass: state.workspaceMode,
  requiresClaimReview: true,
  publicationApproval: null,
  publicationReceiptId: null,
  trackingStatus: 'not_posted',
  funnelStage: 'mofu',
  brandPillarId: state.brandPillars[0]?.id ?? '',
  distributionGoal: state.valuePropositions[0]?.promise ?? '',
  candidateBatchId: null,
  archetype: artifact.kind === 'carousel' ? 'framework' : 'operator_rule',
  candidateStatus: 'standalone',
  championScore: null,
  formatRationale: artifact.kind === 'carousel' ? 'A document format makes the operating sequence saveable.' : 'Text keeps the mechanism direct and conversational.',
})
