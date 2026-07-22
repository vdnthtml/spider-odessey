// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { handler } from '../vite.config'

const invoke = async (url: string, payload: unknown, headers: Record<string, string> = {}) => {
  let body = ''
  const raw = JSON.stringify(payload)
  const response = { statusCode: 0, setHeader: vi.fn(), end: (value = '') => { body = value } }
  const next = vi.fn()
  await handler({
    url,
    method: 'POST',
    socket: { remoteAddress: '127.0.0.1' },
    headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'sec-fetch-site': 'same-origin', ...headers },
    on: (event, listener) => {
      if (event === 'data') queueMicrotask(() => listener(raw))
      if (event === 'end') queueMicrotask(() => listener())
    },
  }, response, next)
  return { status: response.statusCode, body: JSON.parse(body), next }
}

describe('local Codex agent controls', () => {
  it('requires a bounded request ID before starting Codex', async () => {
    const result = await invoke('/api/agent/chat', { message: 'Hello', requestId: '../../bad-id' })
    expect(result.status).toBe(400)
    expect(result.body.error).toContain('request ID')
    expect(result.next).not.toHaveBeenCalled()
  })

  it('rejects models outside the explicit Codex allowlist', async () => {
    const result = await invoke('/api/agent/chat', { message: 'Hello', requestId: 'valid-run', model: 'made-up-model' })
    expect(result.status).toBe(400)
    expect(result.body.error).toContain('selected model')
  })

  it('accepts an idempotent stop for a run that has already finished', async () => {
    const result = await invoke('/api/agent/stop', { requestId: 'finished-run' })
    expect(result.status).toBe(200)
    expect(result.body).toEqual({ stopped: false })
  })

  it('rejects cross-origin stop attempts', async () => {
    const result = await invoke('/api/agent/stop', { requestId: 'active-run' }, { origin: 'https://attacker.example', 'sec-fetch-site': 'cross-site' })
    expect(result.status).toBe(403)
  })
})
