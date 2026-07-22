// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { handler } from '../vite.config'

const invoke = async (url: string, method = 'GET') => {
  let body = ''
  const response = {
    statusCode: 0,
    setHeader: vi.fn(),
    end: (value = '') => { body = value },
  }
  const next = vi.fn()
  await handler({ url, method, on: vi.fn() }, response, next)
  return { status: response.statusCode, body: body ? JSON.parse(body) : null, next, headers: response.setHeader }
}

describe('fixed local Evidence Radar endpoint', () => {
  it('returns the fixed latest inbox packet without accepting a caller path', async () => {
    const result = await invoke('/api/radar/latest')
    expect(result.status).toBe(200)
    expect(result.body.packet_type).toBe('daily_market_radar')
    expect(result.body.candidate_wedges.length).toBeGreaterThan(0)
    expect(result.next).not.toHaveBeenCalled()
    expect(result.headers).toHaveBeenCalledWith('Content-Type', 'application/json')
  })

  it('rejects writes and query-string path injection', async () => {
    const write = await invoke('/api/radar/latest', 'POST')
    expect(write.status).toBe(405)
    expect(write.body.error).toContain('GET')

    const injected = await invoke('/api/radar/latest?path=../../.env')
    expect(injected.status).toBe(400)
    expect(injected.body.error).toContain('does not accept query parameters')
  })
})
