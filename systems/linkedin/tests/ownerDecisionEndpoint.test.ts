// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { handler } from '../vite.config'

const invoke = async (url: string, method = 'GET', remoteAddress = '127.0.0.1', requestHeaders: Record<string, string> = {}) => {
  let body = ''
  const response = { statusCode: 0, setHeader: vi.fn(), end: (value = '') => { body = value } }
  const next = vi.fn()
  await handler({ url, method, on: vi.fn(), socket: { remoteAddress }, headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'sec-fetch-site': 'same-origin', ...requestHeaders } }, response, next)
  return { status: response.statusCode, body: body ? JSON.parse(body) : null, next }
}

describe('fixed Dystopia owner yes/no endpoint', () => {
  it('returns the canonical 27-row packet with the owner-completed YES/NO ledger', async () => {
    const result = await invoke('/api/owner-decisions/latest')
    expect(result.status).toBe(200)
    expect(result.body).toMatchObject({ packet_type: 'vedant_owner_yes_no_decisions', decision_authority: 'explicit_answers_only' })
    expect(result.body.questions).toHaveLength(27)
    expect(result.body.questions.filter((item: { answer: string | null }) => item.answer !== null)).toHaveLength(27)
    expect(result.body.questions.filter((item: { answer: string | null }) => item.answer === 'YES')).toHaveLength(24)
    expect(result.body.questions.filter((item: { answer: string | null }) => item.answer === 'NO')).toHaveLength(3)
    expect(result.next).not.toHaveBeenCalled()
  })

  it('rejects writes, query parameters, remote clients, and untrusted origins', async () => {
    expect((await invoke('/api/owner-decisions/latest', 'POST')).status).toBe(405)
    expect((await invoke('/api/owner-decisions/latest?path=../../.env')).status).toBe(400)
    expect((await invoke('/api/owner-decisions/latest', 'GET', '192.168.1.50')).status).toBe(403)
    expect((await invoke('/api/owner-decisions/latest', 'GET', '127.0.0.1', { origin: 'https://attacker.example', 'sec-fetch-site': 'cross-site' })).status).toBe(403)
  })
})
