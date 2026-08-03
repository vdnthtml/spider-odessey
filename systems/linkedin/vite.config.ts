import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { sanitizeOwnerVoicePacket } from './src/domain/ownerVoiceImport'
import { sanitizeOwnerDecisionPacket } from './src/domain/ownerDecisionImport'

interface RequestLike { url?: string; method?: string; on: (event: string, listener: (value?: unknown) => void) => void; socket?: { remoteAddress?: string }; headers?: Record<string, string | string[] | undefined> }
interface ResponseLike { statusCode: number; setHeader: (name: string, value: string) => void; write?: (value: string) => void; flushHeaders?: () => void; end: (value: string) => void }
const runtime = globalThis as unknown as {
  URL: new (value: string, base?: string) => { pathname: string; searchParams: { get: (name: string) => string | null } }
  fetch: (url: unknown, options: unknown) => Promise<{ ok: boolean; status: number; url: string; text: () => Promise<string> }>
  AbortSignal: { timeout: (milliseconds: number) => unknown }
  process?: { env?: Record<string, string | undefined> }
}

const POST_METRICS = ['IMPRESSION', 'MEMBERS_REACHED', 'REACTION', 'COMMENT', 'RESHARE', 'POST_SAVE', 'POST_SEND', 'LINK_CLICKS', 'PROFILE_VIEW_FROM_CONTENT', 'FOLLOWER_GAINED_FROM_CONTENT'] as const
const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const OWNER_VOICE_PACKET_PATH = '/Users/vedantswami/Projects/Dystopia/Dystopia/05_Data/LinkedIn 1M Sprint/vedant-voice-source-packet-2026-07-19.json'
const OWNER_DECISION_PACKET_PATH = '/Users/vedantswami/Projects/Dystopia/Dystopia/05_Data/LinkedIn 1M Sprint/vedant-owner-decisions-2026-07-22.json'
const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/
const LOOPBACK_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/
const execFileAsync = promisify(execFile)
const activeAgentRuns = new Map<string, ChildProcess>()
const CODEX_BIN = runtime.process?.env?.CODEX_BIN ?? '/Users/vedantswami/.local/bin/codex'
const AGENT_MODELS = [
  { id: 'gpt-5.6-sol', label: 'GPT-5.6 Sol', description: 'Highest quality for strategy and production content' },
  { id: 'gpt-5.6-terra', label: 'GPT-5.6 Terra', description: 'Faster everyday drafting and iteration' },
] as const
type AgentModelId = typeof AGENT_MODELS[number]['id']
const AGENT_MODEL: AgentModelId = 'gpt-5.6-sol'

type CodexStreamEvent = { type?: string; thread_id?: string; item?: { type?: string; text?: string; command?: string }; message?: string }

const streamCodexRun = (requestId: string, model: AgentModelId, prompt: string, emit: (event: Record<string, unknown>) => void) => new Promise<unknown>((resolve, reject) => {
  const args = ['exec', '--ephemeral', '--ignore-user-config', '--ignore-rules', '--sandbox', 'read-only', '--skip-git-repo-check', '--json', '-m', model, '-C', '/tmp', '-']
  const child = spawn(CODEX_BIN, args, { cwd: '/tmp', stdio: ['pipe', 'pipe', 'pipe'] })
  activeAgentRuns.set(requestId, child)
  let stdoutBuffer = ''
  let finalText = ''
  let stderr = ''
  let settled = false
  const timeout = setTimeout(() => {
    if (settled) return
    child.kill('SIGTERM')
    setTimeout(() => { if (!settled) child.kill('SIGKILL') }, 1_500)
    const error = new Error('Codex generation timed out.') as Error & { code?: string }
    error.code = 'ETIMEDOUT'
    reject(error)
  }, 180_000)

  const handleLine = (line: string) => {
    if (!line.trim()) return
    let event: CodexStreamEvent
    try { event = JSON.parse(line) as CodexStreamEvent } catch { return }
    if (event.type === 'thread.started') emit({ type: 'status', stage: 'connected', label: `Connected to ${model}` })
    if (event.type === 'turn.started') emit({ type: 'status', stage: 'thinking', label: 'Reviewing your request and workspace context' })
    if ((event.type === 'item.started' || event.type === 'item.updated') && event.item?.type === 'reasoning') {
      emit({ type: 'thinking', text: event.item.text || 'Planning the response' })
    }
    if (event.type === 'item.completed' && event.item?.type === 'reasoning') {
      emit({ type: 'thinking', text: event.item.text || 'Finished reasoning through the request' })
    }
    if (event.type === 'item.completed' && event.item?.type === 'agent_message') {
      finalText = event.item.text ?? ''
      const parsed = parseAgentJson(finalText)
      const message = parsed && typeof parsed === 'object' && 'message' in parsed ? String((parsed as { message?: unknown }).message ?? '') : finalText
      if (message) emit({ type: 'response', text: message })
      emit({ type: 'status', stage: 'finalizing', label: 'Preparing the editable result' })
    }
    if (event.type === 'turn.failed' || event.type === 'error') emit({ type: 'status', stage: 'error', label: event.message || 'Codex reported a generation error' })
  }

  child.stdout?.setEncoding('utf8')
  child.stdout?.on('data', (chunk: string) => {
    stdoutBuffer += chunk
    const lines = stdoutBuffer.split('\n')
    stdoutBuffer = lines.pop() ?? ''
    lines.forEach(handleLine)
  })
  child.stderr?.setEncoding('utf8')
  child.stderr?.on('data', (chunk: string) => { stderr = `${stderr}${chunk}`.slice(-16_000) })
  child.on('error', (error) => {
    if (settled) return
    settled = true
    clearTimeout(timeout)
    activeAgentRuns.delete(requestId)
    reject(error)
  })
  child.on('close', (code, signal) => {
    if (settled) return
    settled = true
    clearTimeout(timeout)
    activeAgentRuns.delete(requestId)
    if (stdoutBuffer.trim()) handleLine(stdoutBuffer)
    if (code === 0 && finalText) resolve(parseAgentJson(finalText))
    else {
      const error = new Error(signal ? 'Codex generation was stopped.' : stderr || `Codex exited with code ${code}.`) as Error & { code?: string; killed?: boolean }
      error.code = signal ? 'STOPPED' : String(code ?? 'UNKNOWN')
      error.killed = Boolean(signal)
      reject(error)
    }
  })
  child.stdin?.end(prompt)
})

const requestBody = (request: RequestLike, maxBytes = 96_000) => new Promise<string>((resolve, reject) => {
  let body = ''
  let size = 0
  let settled = false
  request.on('data', (chunk) => {
    if (settled) return
    const text = String(chunk ?? '')
    size += Buffer.byteLength(text)
    if (size > maxBytes) {
      settled = true
      reject(new Error('Request body is too large.'))
      return
    }
    body += text
  })
  request.on('end', () => { if (!settled) { settled = true; resolve(body) } })
  request.on('error', () => { if (!settled) { settled = true; reject(new Error('Request body could not be read.')) } })
})

const parseAgentJson = (value: string) => {
  const trimmed = value.trim()
  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try { return JSON.parse(unfenced) as unknown } catch { return { message: trimmed } }
}

const agentPrompt = (payload: Record<string, unknown>) => {
  const message = String(payload.message ?? '').slice(0, 12_000)
  const history = Array.isArray(payload.history) ? payload.history.slice(-10) : []
  const context = payload.context && typeof payload.context === 'object' ? payload.context : {}
  const activeArtifact = payload.activeArtifact && typeof payload.activeArtifact === 'object' ? payload.activeArtifact : null
  const tools = Array.isArray(payload.tools) ? payload.tools.map(String).slice(0, 8) : []
  return `You are the content operator inside Vedant OS, a LinkedIn content and learning dashboard.

Outcome:
- Answer the user's request directly.
- When they ask for a LinkedIn post, draft, carousel, slides, or content artifact, create it using the supplied workspace context.
- When an active artifact exists, interpret follow-up feedback as an edit to that artifact unless the user explicitly asks for a separate artifact. Return the complete revised artifact, not a patch.
- Preserve Vedant's direct, mechanism-first voice. Do not invent metrics, customer stories, proof, or source claims.
- You may revise the active draft. Publishing, scheduling, approval, upload and external engagement remain human-controlled. Never claim those external actions happened.

Available dashboard tools (descriptive context only; no external tools are enabled in this run): ${JSON.stringify(tools)}
Recent conversation: ${JSON.stringify(history)}
Workspace context from Dystopia and Vedant OS: ${JSON.stringify(context)}
Active generation artifact: ${JSON.stringify(activeArtifact)}
Current user request: ${JSON.stringify(message)}

Return ONLY valid JSON using this contract:
{
  "message": "A concise conversational response explaining the result or answering the user",
  "action": "answer" OR "create" OR "revise",
  "artifact": null OR {
    "kind": "post" OR "carousel",
    "title": "Working title",
    "theme": "war-room-ledger" OR "signal-dark" OR "editorial-bone" OR "proof-light",
    "copy": "Complete LinkedIn post/caption",
    "slides": [{
      "type":"cover" OR "statement" OR "proof" OR "list" OR "payoff" OR "cta",
      "eyebrow":"Short section label",
      "title":"Slide title",
      "body":"Slide body",
      "bullets":["Optional concise bullet"],
      "stats":[{"value":"Only when supported","label":"What it measures"}]
    }]
  }
}

Use artifact=null for ordinary questions that do not edit the active artifact. For carousels, create 6-10 materially useful slides with a clear cover, progression, payoff and CTA. Keep slide copy presentation-ready rather than essay-like. For posts, slides must be an empty array.`
}

const requestHeader = (request: RequestLike, name: string) => {
  const value = request.headers?.[name]
  return Array.isArray(value) ? value[0] : value ?? ''
}

const isTrustedLocalBrowserRequest = (request: RequestLike) => {
  const host = requestHeader(request, 'host')
  const origin = requestHeader(request, 'origin')
  const fetchSite = requestHeader(request, 'sec-fetch-site')
  return LOOPBACK_HOST.test(host)
    && (!origin || LOOPBACK_ORIGIN.test(origin))
    && fetchSite !== 'cross-site'
}

type PostMetric = typeof POST_METRICS[number]
type DateParts = { year: number; month: number; day: number }

const linkedInEnvironment = () => {
  const env = runtime.process?.env ?? {}
  const accessToken = env.LINKEDIN_ACCESS_TOKEN ?? ''
  const analyticsApproved = env.LINKEDIN_ANALYTICS_APPROVED === 'true'
  const profileAnalyticsApproved = env.LINKEDIN_PROFILE_ANALYTICS_APPROVED === 'true'
  return { accessToken, analyticsApproved, profileAnalyticsApproved, profileName: env.LINKEDIN_PROFILE_NAME ?? '', version: env.LINKEDIN_VERSION ?? '202606' }
}

const parseDate = (value: string | null): DateParts | null => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }
}

const dateRangeQuery = (startDate: string | null, endDate: string | null) => {
  const start = parseDate(startDate)
  const end = parseDate(endDate)
  if (!start || !end || Date.UTC(end.year, end.month - 1, end.day) <= Date.UTC(start.year, start.month - 1, start.day)) return null
  return `dateRange=(start:(day:${start.day},month:${start.month},year:${start.year}),end:(day:${end.day},month:${end.month},year:${end.year}))`
}

const metricUrl = (metric: PostMetric, dateRange: string, postUrn?: string) => {
  const finder = postUrn
    ? `q=entity&entity=(${postUrn.includes(':ugcPost:') ? 'ugcPost' : 'share'}:${encodeURIComponent(postUrn)})`
    : 'q=me'
  return `https://api.linkedin.com/rest/memberCreatorPostAnalytics?${finder}&queryType=${metric}&aggregation=TOTAL&${dateRange}`
}

const linkedInHeaders = (accessToken: string, version: string) => ({ Authorization: `Bearer ${accessToken}`, 'X-Restli-Protocol-Version': '2.0.0', 'Linkedin-Version': version, 'Content-Type': 'application/json' })

const syncLinkedInMetric = async (metric: PostMetric, accessToken: string, version: string, dateRange: string, postUrn?: string) => {
  const response = await runtime.fetch(metricUrl(metric, dateRange, postUrn), { headers: linkedInHeaders(accessToken, version), signal: runtime.AbortSignal.timeout(15_000) })
  const body = JSON.parse(await response.text()) as { elements?: Array<{ count?: number }>; message?: string }
  if (!response.ok) throw new Error(body.message || `LinkedIn returned ${response.status} for ${metric}.`)
  if (!Array.isArray(body.elements) || body.elements.length === 0) return null
  const counts = body.elements.map((element) => element.count).filter((count): count is number => typeof count === 'number' && Number.isFinite(count))
  return counts.length ? counts.reduce((total, count) => total + count, 0) : null
}

const syncFollowerCount = async (accessToken: string, version: string) => {
  const response = await runtime.fetch('https://api.linkedin.com/rest/memberFollowersCount?q=me', { headers: linkedInHeaders(accessToken, version), signal: runtime.AbortSignal.timeout(15_000) })
  const body = JSON.parse(await response.text()) as { elements?: Array<{ memberFollowersCount?: number }>; message?: string }
  if (!response.ok) throw new Error(body.message || `LinkedIn returned ${response.status} for follower count.`)
  const count = body.elements?.[0]?.memberFollowersCount
  return typeof count === 'number' && Number.isFinite(count) ? count : null
}

const collectPostMetrics = async (environment: ReturnType<typeof linkedInEnvironment>, dateRange: string, postUrn?: string) => {
  const settled = await Promise.allSettled(POST_METRICS.map((metric) => syncLinkedInMetric(metric, environment.accessToken, environment.version, dateRange, postUrn)))
  const values: Partial<Record<PostMetric, number | null>> = {}
  const metricErrors: Partial<Record<PostMetric, string>> = {}
  settled.forEach((result, index) => {
    const metric = POST_METRICS[index]
    if (result.status === 'fulfilled') values[metric] = result.value
    else {
      values[metric] = null
      metricErrors[metric] = result.reason instanceof Error ? result.reason.message : 'Metric request failed.'
    }
  })
  return { values, metricErrors }
}

const metricPayload = (values: Partial<Record<PostMetric, number | null>>) => ({
  impressions: values.IMPRESSION ?? null,
  membersReached: values.MEMBERS_REACHED ?? null,
  reactions: values.REACTION ?? null,
  comments: values.COMMENT ?? null,
  reposts: values.RESHARE ?? null,
  saves: values.POST_SAVE ?? null,
  sends: values.POST_SEND ?? null,
  linkClicks: values.LINK_CLICKS ?? null,
  profileViews: values.PROFILE_VIEW_FROM_CONTENT ?? null,
  followersGained: values.FOLLOWER_GAINED_FROM_CONTENT ?? null,
})

export const handler = async (request: RequestLike, response: ResponseLike, next: () => void) => {
  const requestUrl = new runtime.URL(request.url ?? '/', 'http://localhost')
  if (requestUrl.pathname === '/api/agent/status' && request.method === 'GET') {
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    if (!LOOPBACK_ADDRESSES.has(request.socket?.remoteAddress ?? '') || !isTrustedLocalBrowserRequest(request)) {
      response.statusCode = 403
      response.end(JSON.stringify({ error: 'The local agent bridge is restricted to this machine.' }))
      return
    }
    try {
      const [versionResult, codexResult] = await Promise.all([
        execFileAsync(CODEX_BIN, ['--version'], { timeout: 5_000, maxBuffer: 64_000 }),
        execFileAsync(CODEX_BIN, ['login', 'status'], { timeout: 5_000, maxBuffer: 64_000 }),
      ])
      const codexVersion = String(versionResult.stdout || versionResult.stderr).split('\n')[0].trim()
      const loginText = String(codexResult.stdout || codexResult.stderr).trim()
      const connected = /logged in using chatgpt/i.test(loginText)
      response.statusCode = 200
      response.end(JSON.stringify({ available: true, connected, provider: 'codex-chatgpt', model: AGENT_MODEL, models: AGENT_MODELS, codexVersion, authLabel: connected ? 'ChatGPT connected directly through Codex' : loginText || 'Codex login required', loginCommand: 'codex login --device-auth' }))
    } catch (error) {
      response.statusCode = 200
      response.end(JSON.stringify({ available: false, connected: false, provider: 'local', model: 'deterministic-local', authLabel: error instanceof Error ? error.message : 'Codex is not available.', loginCommand: 'codex login --device-auth' }))
    }
    return
  }
  if (requestUrl.pathname === '/api/agent/chat' && request.method === 'POST') {
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    if (!LOOPBACK_ADDRESSES.has(request.socket?.remoteAddress ?? '') || !isTrustedLocalBrowserRequest(request)) {
      response.statusCode = 403
      response.end(JSON.stringify({ error: 'The local agent bridge is restricted to this machine.' }))
      return
    }
    try {
      const raw = await requestBody(request)
      const payload = JSON.parse(raw) as Record<string, unknown>
      const message = typeof payload.message === 'string' ? payload.message.trim() : ''
      const requestId = typeof payload.requestId === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(payload.requestId) ? payload.requestId : ''
      if (!message || message.length > 12_000) {
        response.statusCode = 400
        response.end(JSON.stringify({ error: 'A message between 1 and 12,000 characters is required.' }))
        return
      }
      if (!requestId) {
        response.statusCode = 400
        response.end(JSON.stringify({ error: 'A valid generation request ID is required.' }))
        return
      }
      const requestedModel = typeof payload.model === 'string' ? payload.model : AGENT_MODEL
      const model = AGENT_MODELS.some((item) => item.id === requestedModel) ? requestedModel as AgentModelId : null
      if (!model) {
        response.statusCode = 400
        response.end(JSON.stringify({ error: 'The selected model is not supported by this local bridge.' }))
        return
      }
      response.statusCode = 200
      response.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
      response.setHeader('X-Accel-Buffering', 'no')
      response.flushHeaders?.()
      let buffered = ''
      const emit = (event: Record<string, unknown>) => {
        const line = `${JSON.stringify(event)}\n`
        if (response.write) response.write(line)
        else buffered += line
      }
      emit({ type: 'status', stage: 'queued', label: 'Starting Codex', model })
      const result = await streamCodexRun(requestId, model, agentPrompt(payload), emit)
      emit({ type: 'result', provider: 'codex-chatgpt', model, result })
      emit({ type: 'done' })
      response.end(buffered)
    } catch (error) {
      const details = error && typeof error === 'object' ? error as { killed?: boolean; code?: string | number } : {}
      const message = error instanceof SyntaxError ? 'The chat request was not valid JSON.' : details.code === 'STOPPED' ? 'Generation stopped.' : details.killed || details.code === 'ETIMEDOUT' ? 'Codex generation timed out. Your active draft was not changed.' : 'Codex could not complete this turn. Your active draft was not changed.'
      if (response.write) {
        response.write(`${JSON.stringify({ type: 'error', error: message })}\n`)
        response.end('')
      } else {
        response.statusCode = error instanceof SyntaxError ? 400 : details.code === 'STOPPED' ? 499 : 502
        response.end(JSON.stringify({ error: message }))
      }
    }
    return
  }
  if (requestUrl.pathname === '/api/agent/stop' && request.method === 'POST') {
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    if (!LOOPBACK_ADDRESSES.has(request.socket?.remoteAddress ?? '') || !isTrustedLocalBrowserRequest(request)) {
      response.statusCode = 403
      response.end(JSON.stringify({ error: 'The local agent bridge is restricted to this machine.' }))
      return
    }
    try {
      const payload = JSON.parse(await requestBody(request, 2_000)) as { requestId?: unknown }
      const requestId = typeof payload.requestId === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(payload.requestId) ? payload.requestId : ''
      if (!requestId) {
        response.statusCode = 400
        response.end(JSON.stringify({ error: 'A valid generation request ID is required.' }))
        return
      }
      const child = activeAgentRuns.get(requestId)
      const stopped = child ? child.kill('SIGTERM') : false
      if (child && stopped) setTimeout(() => { if (activeAgentRuns.get(requestId) === child) child.kill('SIGKILL') }, 1_500)
      response.statusCode = 200
      response.end(JSON.stringify({ stopped }))
    } catch (error) {
      response.statusCode = error instanceof SyntaxError ? 400 : 500
      response.end(JSON.stringify({ error: error instanceof SyntaxError ? 'The stop request was not valid JSON.' : 'The generation could not be stopped.' }))
    }
    return
  }
  if (requestUrl.pathname === '/api/owner-decisions/latest') {
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    if (!LOOPBACK_ADDRESSES.has(request.socket?.remoteAddress ?? '')) {
      response.statusCode = 403
      response.end(JSON.stringify({ error: 'Owner decision inbox is restricted to a loopback client.' }))
      return
    }
    if (!isTrustedLocalBrowserRequest(request)) {
      response.statusCode = 403
      response.end(JSON.stringify({ error: 'Owner decision inbox requires a trusted loopback host and origin.' }))
      return
    }
    if (request.method !== 'GET') {
      response.statusCode = 405
      response.end(JSON.stringify({ error: 'Owner decision inbox only supports GET.' }))
      return
    }
    if ((request.url ?? '').includes('?')) {
      response.statusCode = 400
      response.end(JSON.stringify({ error: 'Owner decision inbox does not accept query parameters or caller-provided paths.' }))
      return
    }
    try {
      const raw = await readFile(OWNER_DECISION_PACKET_PATH, 'utf8')
      response.statusCode = 200
      response.end(JSON.stringify(sanitizeOwnerDecisionPacket(JSON.parse(raw))))
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code) : ''
      response.statusCode = code === 'ENOENT' ? 404 : error instanceof SyntaxError ? 422 : 500
      response.end(JSON.stringify({ error: code === 'ENOENT' ? 'The fixed owner decision packet was not found.' : error instanceof SyntaxError ? 'The fixed owner decision packet contains invalid JSON.' : 'The fixed owner decision packet could not be read.' }))
    }
    return
  }
  if (requestUrl.pathname === '/api/owner-voice/latest') {
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    if (!LOOPBACK_ADDRESSES.has(request.socket?.remoteAddress ?? '')) {
      response.statusCode = 403
      response.end(JSON.stringify({ error: 'Owner voice inbox is restricted to a loopback client.' }))
      return
    }
    if (!isTrustedLocalBrowserRequest(request)) {
      response.statusCode = 403
      response.end(JSON.stringify({ error: 'Owner voice inbox requires a trusted loopback host and origin.' }))
      return
    }
    if (request.method !== 'GET') {
      response.statusCode = 405
      response.end(JSON.stringify({ error: 'Owner voice inbox only supports GET.' }))
      return
    }
    if ((request.url ?? '').includes('?')) {
      response.statusCode = 400
      response.end(JSON.stringify({ error: 'Owner voice inbox does not accept query parameters or caller-provided paths.' }))
      return
    }
    try {
      const raw = await readFile(OWNER_VOICE_PACKET_PATH, 'utf8')
      response.statusCode = 200
      response.end(JSON.stringify(sanitizeOwnerVoicePacket(JSON.parse(raw))))
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code) : ''
      response.statusCode = code === 'ENOENT' ? 404 : error instanceof SyntaxError ? 422 : 500
      response.end(JSON.stringify({ error: code === 'ENOENT' ? 'The fixed owner voice packet was not found.' : error instanceof SyntaxError ? 'The fixed owner voice packet contains invalid JSON.' : 'The fixed owner voice packet could not be read.' }))
    }
    return
  }
  if (requestUrl.pathname === '/api/radar/latest') {
    response.setHeader('Content-Type', 'application/json')
    if (request.method !== 'GET') {
      response.statusCode = 405
      response.end(JSON.stringify({ error: 'Evidence Radar inbox only supports GET.' }))
      return
    }
    if ((request.url ?? '').includes('?')) {
      response.statusCode = 400
      response.end(JSON.stringify({ error: 'Evidence Radar inbox does not accept query parameters or caller-provided paths.' }))
      return
    }
    try {
      const raw = await readFile(new URL('./data/inbox/latest-market-radar.json', import.meta.url), 'utf8')
      const packet = JSON.parse(raw)
      response.statusCode = 200
      response.end(JSON.stringify(packet))
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code) : ''
      response.statusCode = code === 'ENOENT' ? 404 : error instanceof SyntaxError ? 422 : 500
      response.end(JSON.stringify({ error: code === 'ENOENT' ? 'The fixed local radar inbox file was not found.' : error instanceof SyntaxError ? 'The fixed local radar inbox file contains invalid JSON.' : 'The fixed local radar inbox could not be read.' }))
    }
    return
  }
  if (requestUrl.pathname === '/api/linkedin/status' && request.method === 'GET') {
    const environment = linkedInEnvironment()
    const connected = Boolean(environment.accessToken && environment.analyticsApproved)
    const scopes = connected ? ['r_member_postAnalytics', ...(environment.profileAnalyticsApproved ? ['r_member_profileAnalytics'] : [])] : []
    response.setHeader('Content-Type', 'application/json')
    response.statusCode = 200
    response.end(JSON.stringify({ configured: Boolean(environment.accessToken), analyticsApproved: environment.analyticsApproved, profileAnalyticsApproved: environment.profileAnalyticsApproved, connected, profileName: environment.profileName, scopes, supportsPostAnalytics: connected, supportsFollowerAnalytics: connected && environment.profileAnalyticsApproved, message: connected ? `Approved LinkedIn post analytics are active${environment.profileAnalyticsApproved ? ' with follower analytics.' : '; follower analytics still require r_member_profileAnalytics approval.'}` : environment.accessToken ? 'Access token found, but Community Management post analytics approval is not confirmed.' : 'Add an approved LinkedIn access token to the local server environment.' }))
    return
  }

  if ((requestUrl.pathname === '/api/linkedin/sync' || requestUrl.pathname === '/api/linkedin/post-sync') && request.method === 'POST') {
    const environment = linkedInEnvironment()
    response.setHeader('Content-Type', 'application/json')
    if (!environment.accessToken || !environment.analyticsApproved) {
      response.statusCode = 403
      response.end(JSON.stringify({ error: 'LinkedIn Community Management post analytics approval and a member access token are required.' }))
      return
    }

    const startDate = requestUrl.searchParams.get('startDate')
    const endDate = requestUrl.searchParams.get('endDate')
    const dateRange = dateRangeQuery(startDate, endDate)
    if (!dateRange) {
      response.statusCode = 400
      response.end(JSON.stringify({ error: 'A valid date-bound startDate and exclusive endDate are required; lifetime aggregates are not accepted as sprint totals.' }))
      return
    }

    const postUrn = requestUrl.pathname === '/api/linkedin/post-sync' ? requestUrl.searchParams.get('postUrn') : null
    if (requestUrl.pathname === '/api/linkedin/post-sync' && (!postUrn || !/^urn:li:(share|ugcPost):\d+$/.test(postUrn))) {
      response.statusCode = 400
      response.end(JSON.stringify({ error: 'A confirmed urn:li:share:* or urn:li:ugcPost:* is required for per-post analytics.' }))
      return
    }

    try {
      const { values, metricErrors } = await collectPostMetrics(environment, dateRange, postUrn ?? undefined)
      let followerCount: number | null = null
      let followerError: string | null = null
      if (!postUrn && environment.profileAnalyticsApproved) {
        try { followerCount = await syncFollowerCount(environment.accessToken, environment.version) }
        catch (error) { followerError = error instanceof Error ? error.message : 'Follower count request failed.' }
      }
      response.statusCode = 200
      response.end(JSON.stringify({ capturedAt: new Date().toISOString(), ...metricPayload(values), followerCount, followerError, dateRange: { start: startDate, end: endDate }, scope: postUrn ? 'post_date_bound' : 'member_date_bound', postUrn, metricErrors, provenance: 'official_api', apiVersion: environment.version }))
    } catch (error) {
      response.statusCode = 502
      response.end(JSON.stringify({ error: error instanceof Error ? error.message : 'LinkedIn analytics sync failed.' }))
    }
    return
  }
  return next()
}

const linkImporter = (): Plugin => ({
  name: 'local-link-importer',
  configureServer: (server) => {
    server.middlewares.use(((request: RequestLike, response: ResponseLike, next: () => void) => {
      if (!(request.url ?? '').startsWith('/api/')) return next()
      void handler(request, response, next)
    }) as never)
  },
  configurePreviewServer: (server) => {
    server.middlewares.use(((request: RequestLike, response: ResponseLike, next: () => void) => {
      if (!(request.url ?? '').startsWith('/api/')) return next()
      void handler(request, response, next)
    }) as never)
  },
})

export default {
  plugins: [react(), linkImporter()],
  server: { allowedHosts: ['localhost', '127.0.0.1', '::1'] },
  preview: { allowedHosts: ['localhost', '127.0.0.1', '::1'] },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/setup.ts',
    css: true,
    include: ['tests/**/*.test.{ts,tsx}'],
  },
}
