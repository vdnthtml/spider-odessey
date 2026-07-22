// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { handler } from '../vite.config'

const invoke = async (url: string, method = 'GET', remoteAddress = '127.0.0.1', requestHeaders: Record<string, string> = {}) => {
  let body = ''
  const response = {
    statusCode: 0,
    setHeader: vi.fn(),
    end: (value = '') => { body = value },
  }
  const next = vi.fn()
  await handler({
    url,
    method,
    on: vi.fn(),
    socket: { remoteAddress },
    headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'sec-fetch-site': 'same-origin', ...requestHeaders },
  }, response, next)
  return { status: response.statusCode, body: body ? JSON.parse(body) : null, next, headers: response.setHeader }
}

describe('fixed Dystopia owner voice endpoint', () => {
  it('returns the canonical 44-answer packet without copying private owner data into the app repository', async () => {
    process.env.VEDANT_OWNER_VOICE_PACKET_PATH = '/tmp/attacker-selected-packet.json'
    const result = await invoke('/api/owner-voice/latest')
    delete process.env.VEDANT_OWNER_VOICE_PACKET_PATH
    expect(result.status).toBe(200)
    expect(result.body).toMatchObject({ packet_type: 'vedant_owner_voice_answers', content_authorized: false, publication_authorized: false })
    expect(result.body.answers).toHaveLength(44)
    expect(result.body.identity_corrections).toBeUndefined()
    expect(result.body.transcription_uncertainties).toBeUndefined()
    expect(result.body.remaining_direct_questions).toBeUndefined()
    expect(result.body.external_verifications).toBeUndefined()
    expect(result.body.content_authorized).toBe(false)
    expect(result.next).not.toHaveBeenCalled()
    expect(result.headers).toHaveBeenCalledWith('Content-Type', 'application/json')
    expect(result.headers).toHaveBeenCalledWith('Cache-Control', 'no-store')
  })

  it('rejects writes, caller-controlled paths, and non-loopback clients', async () => {
    const write = await invoke('/api/owner-voice/latest', 'POST')
    expect(write.status).toBe(405)
    expect(write.body.error).toContain('GET')

    const injected = await invoke('/api/owner-voice/latest?path=../../.env')
    expect(injected.status).toBe(400)
    expect(injected.body.error).toContain('does not accept query parameters')

    const remote = await invoke('/api/owner-voice/latest', 'GET', '192.168.1.50')
    expect(remote.status).toBe(403)
    expect(remote.body.error).toContain('loopback')
  })

  it('rejects loopback requests from untrusted browser hosts and origins', async () => {
    const rebound = await invoke('/api/owner-voice/latest', 'GET', '127.0.0.1', { host: 'attacker.example' })
    expect(rebound.status).toBe(403)
    expect(rebound.body.error).toMatch(/host|origin/i)

    const crossOrigin = await invoke('/api/owner-voice/latest', 'GET', '127.0.0.1', { origin: 'https://attacker.example', 'sec-fetch-site': 'cross-site' })
    expect(crossOrigin.status).toBe(403)
    expect(crossOrigin.body.error).toMatch(/host|origin/i)
  })
})
