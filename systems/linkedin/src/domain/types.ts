export const APP_STATE_VERSION = 12 as const

export type WorkspaceMode = 'demo' | 'real'
export type EnvironmentClass = WorkspaceMode
export type InputStatus = 'needs_input' | 'set'
export type PaceStatus = 'ahead' | 'on_pace' | 'at_risk' | 'no_data'
export type ExperimentStage = 'backlog' | 'planned' | 'drafting' | 'approved' | 'published' | 'measuring' | 'concluded'
export type ExperimentDecision = 'undecided' | 'scale' | 'iterate' | 'hold' | 'kill'
export type Checkpoint = '1h' | '6h' | '24h' | '72h' | '7d' | 'manual'
export type Provenance = 'manual' | 'csv' | 'screenshot' | 'official_api' | 'owner_export'
export type Confidence = 'low' | 'medium' | 'high'
export type ContentFormat = 'text' | 'image' | 'document' | 'video' | 'poll' | 'article' | 'link'
export type ApprovalStatus = 'draft' | 'ready' | 'approved' | 'rejected'
export type FunnelStage = 'tofu' | 'mofu' | 'bofu'
export type CandidateArchetype = 'contrarian_mechanism' | 'first_person_scar' | 'artifact_proof' | 'framework' | 'market_teardown' | 'prediction' | 'operator_rule' | 'identity_belief' | 'before_after' | 'evidence_invitation'
export type CandidateStatus = 'standalone' | 'candidate' | 'champion' | 'challenger' | 'archived'
export type HookMechanism = 'reversal' | 'costly_mistake' | 'specific_observation' | 'open_loop' | 'operator_rule' | 'proof_first'
export type CtaIntent = 'conversation' | 'save_send' | 'proof_inspection' | 'qualified_reply' | 'none'
export type CandidatePerspective = 'contrarian' | 'first_person' | 'builder' | 'operator' | 'teacher' | 'market_observer'
export type DeliveryStyle = 'compressed_text' | 'story' | 'artifact_caption' | 'teardown' | 'document_outline' | 'direct_argument'
export type AgentProvider = 'codex-chatgpt' | 'local'
export type AgentTool = 'dystopia' | 'content-studio' | 'carousel-factory'
export type AgentModel = 'gpt-5.6-sol' | 'gpt-5.6-terra'
export type AgentMessageDensity = 'comfortable' | 'compact'
export type AgentResponseWidth = 'standard' | 'wide'
export type CarouselTheme = 'war-room-ledger' | 'signal-dark' | 'editorial-bone' | 'proof-light'
export type CarouselSlideType = 'cover' | 'statement' | 'proof' | 'list' | 'payoff' | 'cta'

export interface AgentCarouselSlide {
  number: number
  title: string
  body: string
  eyebrow?: string
  type?: CarouselSlideType
  bullets?: string[]
  stats?: Array<{ value: string; label: string }>
}

export interface AgentArtifact {
  kind: 'post' | 'carousel' | 'answer'
  title: string
  format: ContentFormat
  copy: string
  theme?: CarouselTheme
  slides: AgentCarouselSlide[]
  sourceIds: string[]
  sourceLabels: string[]
  stages: Array<{ label: string; detail: string }>
}

export interface AgentMessage {
  id: string
  role: 'assistant' | 'user'
  text: string
  createdAt: string
  provider: AgentProvider | null
  model: string | null
  artifact?: AgentArtifact
  error?: string
  savedContentId?: string
  feedback?: 'right' | 'wrong'
}

export interface AgentThread {
  id: string
  title: string
  provider: AgentProvider
  model: string
  toolIds: AgentTool[]
  messages: AgentMessage[]
  createdAt: string
  updatedAt: string
}

export interface AgentSettings {
  defaultModel: AgentModel
  showThinking: boolean
  enterToSend: boolean
  autoScroll: boolean
  messageDensity: AgentMessageDensity
  responseWidth: AgentResponseWidth
  reduceMotion: boolean
}

export interface ProfileAccountConfig {
  canonicalUrl: string
  capability: 'identity_configured' | 'authwall' | 'export_available' | 'api_approval_required' | 'connected'
  observedFollowerCount: number | null
  observedPostCount: number | null
  observedAt: string | null
  observationSource: 'indexed_snippet' | 'authenticated_capture' | 'official_api' | 'owner_export' | 'unknown'
  verificationStatus: 'unverified' | 'partial' | 'verified'
}
export interface ProfileConversionAudit {
  indexedObservation: string
  observationSource: 'indexed_snippet' | 'authenticated_capture' | 'owner_supplied' | 'unknown'
  verificationStatus: 'unverified' | 'partial' | 'verified'
  currentHeadline: string
  proposedHeadline: string
  currentAbout: string
  proposedAbout: string
  currentExperience: string
  proposedExperience: string
  currentFeatured: string
  proposedFeatured: string
  currentCta: string
  proposedCta: string
}
export interface BrandPillar { id: string; name: string; description: string; label: WorkspaceMode }
export interface VoiceInterviewQuestion { id: string; dimension: string; prompt: string; answer: string | null; answerSourceId: string | null; correctedAt: string | null }
export interface ChampionScoreBreakdown { sourceIntegrity: number; voiceCoverage: number; marketEvidence: number; funnelPillarFit: number; valueClarity: number; novelty: number; formatProofFit: number; riskClaimClarity: number; rawTotal: number; normalizedTotal: number; total: number; methodology: 'legacy_heuristic'; provisional: true; authoritative: false; confidence: Confidence; missingEvidence: string[] }
export interface CandidateBatch { id: string; referenceId: string; vedantSourceIds: string[]; brandPillarId: string; promisedValue: string; icpId: string | null; desiredFunnelMix: Record<FunnelStage, number>; candidateIds: string[]; championId: string | null; createdAt: string; environmentClass?: EnvironmentClass }
export interface AnalyticsImportReceipt {
  id: string
  fileName: string
  sheet: string
  mappedColumns: string[]
  rowCount: number
  acceptedCount: number
  rejectedCount: number
  importedAt: string
  provenance: 'csv' | 'xlsx'
  errors: string[]
  createdPostCount?: number
  createdMeasurementCount?: number
  skippedCount?: number
  environmentClass?: EnvironmentClass
}
export interface RadarImportReceipt {
  id: string
  packetDate: string
  generatedAt: string
  importedAt: string
  acceptedCount: number
  updatedCount: number
  skippedCount: number
  sourcePath: 'data/inbox/latest-market-radar.json'
  provenance: 'local_radar_inbox'
  errors: string[]
  environmentClass?: EnvironmentClass
}

export interface GoalConfig {
  sprintName: string
  startDate: string
  deadline: string
  impressionTarget: number
  startingFollowerCount: number | null
  startingFollowerStatus: InputStatus
  targetTotalFollowerCount: number
  currentFollowerCount: number | null
  currentFollowerStatus: InputStatus
  timezone: string
  postingCapacity: number
}

export interface Persona {
  id: string
  name: string
  positioningContext: string
  label: WorkspaceMode
  environmentClass?: EnvironmentClass
}

export interface ICP {
  id: string
  name: string
  subsegments: string[]
  description: string
  targetSignals: string[]
  label: WorkspaceMode
  environmentClass?: EnvironmentClass
}

export interface Touchpoint {
  id: string
  name: string
  description: string
  icpId: string
  label: WorkspaceMode
  environmentClass?: EnvironmentClass
}

export interface ValueProposition {
  id: string
  name: string
  promise: string
  icpId: string
  label: WorkspaceMode
  environmentClass?: EnvironmentClass
}

export type KnowledgeKind = 'raw_thought' | 'proof' | 'claim_allowed' | 'claim_banned' | 'voice_principle' | 'feedback_decision'

export interface KnowledgeItem {
  id: string
  kind: KnowledgeKind
  title: string
  body: string
  sourceUrl: string
  proofStatus: 'not_applicable' | 'verified' | 'requires_proof'
  label: WorkspaceMode
  sourceOrigin?: 'manual' | 'interview' | 'owner_voice_packet'
  sourcePacketId?: string
  sourceQuestionNumber?: number
  privacyClass?: string
  evidenceStatus?: string
  coverage?: string
  mappedAppQuestionIds?: string[]
  contentApproved?: boolean
  contentApprovedAt?: string | null
  contentApprovalDigest?: string | null
  importedAt?: string
  environmentClass?: EnvironmentClass
}

export interface WorkingContentExample {
  id: string
  url: string
  authorLabel: string
  capturedDate: string
  sourceType: string
  postNotes: string
  imageReference: string
  videoReference?: string
  visibleImpressions: number | null
  visibleReactions: number | null
  visibleComments: number | null
  visibleReposts: number | null
  format: ContentFormat
  hookPattern: string
  mechanism: string
  proofType: string
  icpId: string
  valueDelivered: string
  cta: string
  whyItWorks: string
  reusablePattern: string
  wordingCopyProhibited: boolean
  provenance: 'user_entered' | 'public_reference' | 'demo'
  confidence: Confidence
  label: WorkspaceMode
  authorProfileUrl?: string
  authorRole?: string
  publishedAt?: string
  postingContext?: string
  postText?: string
  mediaDescription?: string
  transcript?: string
  topics?: string[]
  analysisSummary?: string
  analysisSignals?: string[]
  analyzedAt?: string | null
  mediaAssetIds?: string[]
  sourceLocked?: boolean
  importStatus?: 'complete' | 'partial'
  visibleMembersReached?: number | null
  visibleSaves?: number | null
  visibleVideoViews?: number | null
  metricSnapshots?: ReferenceMetricSnapshot[]
  environmentClass?: EnvironmentClass
}

export interface ReferenceMetricSnapshot {
  id: string
  capturedAt: string
  checkpoint: Checkpoint
  impressions: number | null
  membersReached: number | null
  reactions: number | null
  comments: number | null
  reposts: number | null
  saves: number | null
  videoViews: number | null
  provenance: 'manual' | 'screenshot'
}

export interface MediaAsset {
  id: string
  resourceId: string
  name: string
  mimeType: string
  kind: 'image' | 'video' | 'document' | 'other'
  size: number
  contentSha256?: string
  createdAt: string
  environmentClass?: EnvironmentClass
}

export interface ContentPattern {
  id: string
  title: string
  summary: string
  signals: string[]
  resourceIds: string[]
  experimentIds: string[]
  contentPieceIds: string[]
  origin: 'derived' | 'user'
  principle?: string
  whyItMatters?: string
  nextMove?: string
  confidence?: Confidence
  recommendedFormats?: ContentFormat[]
  status?: 'emerging' | 'validated' | 'watch'
  createdAt: string
  updatedAt: string
  environmentClass?: EnvironmentClass
}

export interface VaultSyncState {
  folderName: string
  connectedAt: string | null
  lastSyncedAt: string | null
}

export interface ResearchPacket {
  id: string
  question: string
  audienceProblem: string
  sources: string[]
  claimsEvidence: string
  confidence: Confidence
  reviewDate: string
  connectedContentIds: string[]
  status: 'open' | 'ready' | 'expired'
  label: WorkspaceMode
  environmentClass?: EnvironmentClass
}

export interface ClaimCheck {
  id: string
  claim: string
  evidence: string
  verified: boolean
  supportingSourceIds?: string[]
  entailmentResult?: 'entailed' | 'not_entailed' | 'uncertain'
  confidence?: number
  checkerVersion?: string
  checkedAt?: string
  blockers?: string[]
  environmentClass?: EnvironmentClass
}

export interface PublicationApprovalBinding {
  policyVersion: 'owner-p02-v1'
  contentPieceId: string
  finalTextHash: string
  assetManifestHash: string
  approvalScopeHash: string
  approver: string
  approvedAt: string
  environmentClass: EnvironmentClass
}

export interface PublicationReceipt {
  id: string
  contentPieceId: string
  platform: 'linkedin'
  canonicalUrl: string
  platformPublicationId: string | null
  exactFinalCopy: string
  finalTextHash: string
  assetManifest: string[]
  assetManifestHash: string
  publishedAt: string
  creativeFrozenAt: string
  environmentClass: EnvironmentClass
  approvalScopeHash: string
  confirmedAt: string
  supersedesPublicationId: string | null
  correctionReason: string | null
  correctionTimestamp: string | null
}

export interface RetentionAnchor {
  id: string
  kind: 'hook' | 'claim' | 'proof' | 'number' | 'promised_value' | 'cta'
  text: string
  sourceId: string | null
  required: boolean
}

export interface RetentionAudit {
  passed: boolean
  missingAnchorIds: string[]
  changedNumbers: Array<{ before: string; after: string | null }>
}

export interface HumanizationProposal {
  input: string
  output: string
  changes: string[]
  beforeScore: number
  afterScore: number
  retention: RetentionAudit
  provider: 'deterministic_local'
}

export interface PublishedCreativeSnapshot {
  capturedAt: string
  finalCopy: string
  funnelStage: FunnelStage
  brandPillarId: string
  icpId: string | null
  valuePropositionId: string | null
  promisedValue: string
  format: ContentFormat
  perspective: CandidatePerspective | 'unclassified'
  deliveryStyle: DeliveryStyle | 'unclassified'
  hookText: string | null
  hookMechanism: HookMechanism | null
  retentionBridge: string | null
  ctaText: string | null
  ctaIntent: CtaIntent | null
}

export interface ContentPiece {
  id: string
  title: string
  personaId?: string
  narrative?: string
  patternIds?: string[]
  draft: string
  finalCopy: string
  sourceMaterialIds: string[]
  icpId: string
  valuePropositionId: string
  format: ContentFormat
  imageReferences: string[]
  assetBrief: string
  claimChecks: ClaimCheck[]
  feedback: string
  approvalStatus: ApprovalStatus
  approvalAuditNote: string
  contentApprovalDigest?: string | null
  scheduledAt: string | null
  publishedAt: string | null
  publicPostUrl: string
  label: WorkspaceMode
  trackingStatus?: 'not_posted' | 'awaiting_connection' | 'tracking' | 'paused'
  linkedinPostUrn?: string
  lastTrackedAt?: string | null
  nextTrackingAt?: string | null
  trackingMessage?: string
  funnelStage?: FunnelStage
  brandPillarId?: string
  distributionGoal?: string
  candidateBatchId?: string | null
  archetype?: CandidateArchetype | null
  candidateStatus?: CandidateStatus
  championScore?: ChampionScoreBreakdown | null
  formatRationale?: string
  perspective?: CandidatePerspective
  deliveryStyle?: DeliveryStyle
  hookText?: string
  hookMechanism?: HookMechanism
  retentionBridge?: string
  ctaText?: string
  ctaIntent?: CtaIntent
  valueScore?: number
  valueBlockers?: string[]
  humanityScore?: number
  humanityTells?: string[]
  humanizationProposal?: HumanizationProposal | null
  publishedCreativeSnapshot?: PublishedCreativeSnapshot | null
  environmentClass?: EnvironmentClass
  requiresClaimReview?: boolean
  publicationApproval?: PublicationApprovalBinding | null
  publicationReceiptId?: string | null
}

export interface LinkedInConnectionState {
  status: 'not_configured' | 'approval_required' | 'connected' | 'error'
  profileName: string
  connectedAt: string | null
  lastSyncedAt: string | null
  nextSyncAt: string | null
  scopes: string[]
  message: string
}

export interface ProfileAnalyticsSnapshot {
  capturedAt: string
  impressions: number | null
  membersReached: number | null
  reactions: number | null
  comments: number | null
  reposts: number | null
  saves: number | null
  sends: number | null
  linkClicks: number | null
  profileViews: number | null
  followersGained: number | null
  followerCount: number | null
  followerError: string | null
  dateRange: { start: string; end: string }
  scope: 'member_date_bound'
  metricErrors: Record<string, string>
  provenance: 'official_api'
  apiVersion: string
  environmentClass?: EnvironmentClass
}

export interface PostAnalyticsSnapshot extends Omit<ProfileAnalyticsSnapshot, 'followerCount' | 'scope'> {
  followerCount: null
  scope: 'post_date_bound'
  postUrn: string
}

export interface Experiment {
  id: string
  title: string
  hypothesis: string
  primaryVariable: string
  controlledVariables: string[]
  confounders: string[]
  icpId: string
  useCase: string
  valueDelivered: string
  format: ContentFormat
  sourceReferenceIds: string[]
  researchPacketIds: string[]
  assetBrief: string
  contentPieceId: string | null
  scheduledAt: string | null
  metricCheckpoints: Checkpoint[]
  successThreshold: string
  stopContinueRule: string
  stage: ExperimentStage
  decision: ExperimentDecision
  algorithmOutcome: string
  audienceOutcome: string
  audienceQualityOutcome: string
  learning: string
  nextExperimentId: string | null
  label: WorkspaceMode
  environmentClass?: EnvironmentClass
}

export interface Measurement {
  id: string
  postId: string
  experimentId: string | null
  capturedAt: string
  checkpoint: Checkpoint
  impressions: number | null
  membersReached: number | null
  reactions: number | null
  comments: number | null
  substantiveComments: number | null
  reposts: number | null
  saves: number | null
  sends: number | null
  linkClicks: number | null
  profileViewsFromContent: number | null
  followersGainedFromContent: number | null
  videoPlays: number | null
  videoViewers: number | null
  videoWatchMs: number | null
  nonFollowerReach: number | null
  provenance: Provenance
  evidenceNote: string
  qualityFlag: 'verified' | 'unverified' | 'questionable'
  environmentClass?: EnvironmentClass
}

export interface AudienceReaction {
  id: string
  postId?: string | null
  experimentId: string | null
  publicInteraction: string
  reactionType: 'agrees' | 'disagrees' | 'asks' | 'shares_experience' | 'requests_artifact' | 'converts' | 'irrelevant' | 'unknown'
  icpMatch: 'yes' | 'no' | 'unknown'
  publicContextNote: string
  conversionEvent: 'profile_view' | 'follow' | 'dm' | 'repository_visit' | 'application_recruiter_signal' | 'founder_operator_conversation' | 'collaboration_request' | 'other' | null
  userEnteredValue: string
  capturedAt?: string
  provenance?: 'owner_paste' | 'owner_observation' | 'demo'
  ownerAuthored?: boolean
  reviewedAt?: string | null
  label: WorkspaceMode
  environmentClass?: EnvironmentClass
}

export interface ScheduleItem {
  id: string
  date: string
  contentPieceId: string | null
  experimentId: string | null
  researchPacketId: string | null
  phase: 'Wide Map' | 'Segment' | 'Niche' | 'Piece Together' | 'Wide Conquest'
  checklist: { brief: boolean; draft: boolean; evidence: boolean; asset: boolean; approval: boolean; published: boolean }
  note: string
  label: WorkspaceMode
  environmentClass?: EnvironmentClass
}

export type OwnerDecisionAnswer = 'YES' | 'NO'

export interface OwnerDecision {
  id: string
  questionId: string
  category: string
  question: string
  whyNeeded: string
  answer: OwnerDecisionAnswer | null
  answeredAt: string | null
  consequence: string | null
  ifYes: string
  ifNo: string
  sourceBasis: string
  packetId: string
  importedAt: string
  environmentClass?: EnvironmentClass
  policyEnforcement?: 'executable' | 'informational' | 'unresolved'
  policyKey?: 'exact-publication-approval' | null
  policyVersion?: string | null
  compiledDigest?: string | null
}

export type CapabilityStatus = 'verified' | 'implemented_unvalidated' | 'partial' | 'credential_blocked' | 'disabled_for_safety' | 'failing' | 'absent' | 'prohibited'
export interface CapabilityRecord { id: string; label: string; status: CapabilityStatus; statement: string; environmentClass: EnvironmentClass | 'all' }
export interface OwnerStateAuthority { version: string; effectiveDate: string; supersedesVersion: string | null; provenance: string; sourceDigest: string; currentPositioning: string; revokedClaims: string[] }
export interface LegacyAliasRecord { legacyId: string; canonicalId: string; entityKind: 'candidate' | 'artifact' | 'publication' | 'platform_identity'; version: string; slideCount: number | null; status: 'historical' | 'candidate' | 'published'; sourceDigest: string }
export interface EnvironmentWorkspaceSettings { goal: GoalConfig; profileAccount: ProfileAccountConfig; profileAudit: ProfileConversionAudit; funnelTargets: Record<FunnelStage, number> }

export interface AppState {
  version: typeof APP_STATE_VERSION
  workspaceMode: WorkspaceMode
  environmentSettings?: Record<EnvironmentClass, EnvironmentWorkspaceSettings>
  goal: GoalConfig
  personas: Persona[]
  icps: ICP[]
  touchpoints: Touchpoint[]
  valuePropositions: ValueProposition[]
  knowledge: KnowledgeItem[]
  workingContent: WorkingContentExample[]
  mediaAssets: MediaAsset[]
  contentPatterns: ContentPattern[]
  vaultSync: VaultSyncState
  linkedinConnection: LinkedInConnectionState
  profileAnalytics: ProfileAnalyticsSnapshot[]
  profileAccount: ProfileAccountConfig
  profileAudit: ProfileConversionAudit
  brandPillars: BrandPillar[]
  funnelTargets: Record<FunnelStage, number>
  interviewQuestions: VoiceInterviewQuestion[]
  ownerDecisions: OwnerDecision[]
  candidateBatches: CandidateBatch[]
  analyticsImportReceipts: AnalyticsImportReceipt[]
  radarImportReceipts: RadarImportReceipt[]
  agentThreads: AgentThread[]
  activeAgentThreadId: string | null
  agentSettings: AgentSettings
  researchPackets: ResearchPacket[]
  experiments: Experiment[]
  contentPieces: ContentPiece[]
  publications: PublicationReceipt[]
  measurements: Measurement[]
  audienceReactions: AudienceReaction[]
  schedule: ScheduleItem[]
  notices: string[]
  capabilities: CapabilityRecord[]
  ownerStateAuthority: OwnerStateAuthority
  legacyAliases: LegacyAliasRecord[]
  updatedAt: string
}

export interface OfficialMemberAnalyticsAdapter {
  readonly status: 'not_configured' | 'approval_required' | 'connected'
  syncProfileAnalytics(startDate: string, exclusiveEndDate: string): Promise<ProfileAnalyticsSnapshot>
  syncPostAnalytics(postUrn: string, startDate: string, exclusiveEndDate: string): Promise<PostAnalyticsSnapshot>
}
