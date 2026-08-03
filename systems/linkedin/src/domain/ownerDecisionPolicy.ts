import { digestObject } from './digest'
import type { OwnerDecision } from './types'

export interface CompiledOwnerDecision {
  decisionId: string
  questionId: string
  answer: 'YES' | 'NO'
  enforcement: 'executable' | 'informational'
  policyKey: 'exact-publication-approval' | null
  policyVersion: string
  sourcePacketId: string
  compiledDigest: string
}

const EXECUTABLE_ALLOWLIST: Record<string, CompiledOwnerDecision['policyKey']> = { P02: 'exact-publication-approval' }

export const compileOwnerDecisionPolicy = (decisions: OwnerDecision[], policyVersion = 'owner-decisions-p00-v1'): CompiledOwnerDecision[] => decisions
  .filter((decision): decision is OwnerDecision & { answer: 'YES' | 'NO' } => decision.answer === 'YES' || decision.answer === 'NO')
  .sort((a, b) => a.questionId.localeCompare(b.questionId))
  .map((decision) => {
    const policyKey = EXECUTABLE_ALLOWLIST[decision.questionId] ?? null
    const payload = { decisionId: decision.id, questionId: decision.questionId, answer: decision.answer, enforcement: policyKey ? 'executable' : 'informational', policyKey, policyVersion, sourcePacketId: decision.packetId }
    return { ...payload, enforcement: payload.enforcement as CompiledOwnerDecision['enforcement'], compiledDigest: digestObject(payload) }
  })
