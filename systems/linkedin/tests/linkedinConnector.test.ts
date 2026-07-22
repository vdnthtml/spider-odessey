// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { handler } from '../vite.config'

const runtimeProcess = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process
const originalEnv = { ...runtimeProcess.env }

afterEach(() => {
  vi.restoreAllMocks()
  runtimeProcess.env = { ...originalEnv }
})

const invoke = async (url: string) => {
  let body = ''
  const response = {
    statusCode: 0,
    setHeader: vi.fn(),
    end: (value: string) => { body = value },
  }
  const next = vi.fn()
  await handler({ url, method: 'POST', on: vi.fn() }, response, next)
  return { status: response.statusCode, body: JSON.parse(body), next }
}

describe('official LinkedIn connector boundary', () => {
  it('requires a date range so lifetime totals cannot masquerade as sprint totals', async () => {
    runtimeProcess.env.LINKEDIN_ACCESS_TOKEN = 'test-token'
    runtimeProcess.env.LINKEDIN_ANALYTICS_APPROVED = 'true'
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    const result = await invoke('/api/linkedin/sync')
    expect(result.status).toBe(400)
    expect(result.body.error).toContain('lifetime aggregates')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('retains partial metric success, preserves empty responses as null, and requests link clicks', async () => {
    runtimeProcess.env.LINKEDIN_ACCESS_TOKEN = 'test-token'
    runtimeProcess.env.LINKEDIN_ANALYTICS_APPROVED = 'true'
    runtimeProcess.env.LINKEDIN_PROFILE_ANALYTICS_APPROVED = 'false'
    const requested: string[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      requested.push(url)
      if (url.includes('queryType=COMMENT')) return { ok: false, status: 500, text: async () => JSON.stringify({ message: 'comment metric failed' }) } as Response
      if (url.includes('queryType=LINK_CLICKS')) return { ok: true, status: 200, text: async () => JSON.stringify({ elements: [] }) } as Response
      return { ok: true, status: 200, text: async () => JSON.stringify({ elements: [{ count: 5 }] }) } as Response
    })
    const result = await invoke('/api/linkedin/sync?startDate=2026-07-18&endDate=2026-08-18')
    expect(result.status).toBe(200)
    expect(result.body.impressions).toBe(5)
    expect(result.body.comments).toBeNull()
    expect(result.body.linkClicks).toBeNull()
    expect(result.body.metricErrors.COMMENT).toContain('comment metric failed')
    expect(requested).toHaveLength(10)
    expect(requested.every((url) => url.includes('dateRange=(start:'))).toBe(true)
    expect(requested.some((url) => url.includes('queryType=LINK_CLICKS'))).toBe(true)
  })

  it('rejects fabricated or unconfirmed post identities before making a request', async () => {
    runtimeProcess.env.LINKEDIN_ACCESS_TOKEN = 'test-token'
    runtimeProcess.env.LINKEDIN_ANALYTICS_APPROVED = 'true'
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    const result = await invoke('/api/linkedin/post-sync?postUrn=123&startDate=2026-07-18&endDate=2026-08-18')
    expect(result.status).toBe(400)
    expect(result.body.error).toContain('confirmed urn:li:share')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fetches current followers only when the separate profile analytics capability is approved', async () => {
    runtimeProcess.env.LINKEDIN_ACCESS_TOKEN = 'test-token'
    runtimeProcess.env.LINKEDIN_ANALYTICS_APPROVED = 'true'
    runtimeProcess.env.LINKEDIN_PROFILE_ANALYTICS_APPROVED = 'true'
    const requested: string[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      requested.push(url)
      if (url.includes('memberFollowersCount')) return { ok: true, status: 200, text: async () => JSON.stringify({ elements: [{ memberFollowersCount: 2626 }] }) } as Response
      return { ok: true, status: 200, text: async () => JSON.stringify({ elements: [{ count: 5 }] }) } as Response
    })
    const result = await invoke('/api/linkedin/sync?startDate=2026-07-18&endDate=2026-08-18')
    expect(result.status).toBe(200)
    expect(result.body.followerCount).toBe(2626)
    expect(requested.some((url) => url.includes('memberFollowersCount?q=me'))).toBe(true)
  })
})
