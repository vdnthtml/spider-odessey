import {
  Bot, Check, ChevronDown, Clipboard, Download, Edit3, Eye, FilePlus2, FileText,
  MessageSquarePlus, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Plus, RefreshCw,
  Search, Send, Settings2, Share2, SlidersHorizontal, Sparkles, Square, ThumbsDown,
  ThumbsUp, Trash2, Wrench, X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import { Link, useNavigate } from 'react-router-dom'
import remarkGfm from 'remark-gfm'
import { downloadText } from '../components/ui'
import { carouselFactoryBrief, carouselSlideSvg } from '../domain/carouselPresentation'
import {
  agentHistoryForRequest, artifactToContentPiece, buildAgentContext, generateAgentArtifact,
  mergeModelArtifact, threadTitle,
} from '../domain/contentAgent'
import type { AgentArtifact, AgentMessage, AgentModel, AgentProvider, AgentThread, AgentTool } from '../domain/types'
import { createId, useAppState } from '../state/AppStateContext'

type AgentStatus = {
  available: boolean
  connected: boolean
  provider: string
  model: AgentModel
  models?: Array<{ id: AgentModel; label: string; description: string }>
  codexVersion?: string
  authLabel: string
  loginCommand: string
}
type Attachment = { name: string; text: string }
type RunState = { stage: string; label: string; thinking: string[]; responseText: string }
type StreamEvent = { type?: string; stage?: string; label?: string; text?: string; error?: string; provider?: AgentProvider; model?: string; result?: unknown }

const DEFAULT_TOOLS: AgentTool[] = ['dystopia', 'content-studio', 'carousel-factory']
const FALLBACK_MODELS: NonNullable<AgentStatus['models']> = [
  { id: 'gpt-5.6-sol', label: 'GPT-5.6 Sol', description: 'Highest quality for strategy and production content' },
  { id: 'gpt-5.6-terra', label: 'GPT-5.6 Terra', description: 'Faster everyday drafting and iteration' },
]
const starters = [
  { label: 'Create a carousel', text: 'Create a carousel about building a content system that learns from every post.' },
  { label: 'Write in my voice', text: 'Write a LinkedIn post about keeping humans in control of AI workflows.' },
  { label: 'Use my sources', text: 'Use my Dystopia context and recommend the strongest next post to create.' },
  { label: 'Plan my next move', text: 'Review my content memory and tell me the highest-leverage next action.' },
]
const toolMeta: Record<AgentTool, { label: string; detail: string }> = {
  dystopia: { label: 'Dystopia', detail: 'Use owner knowledge and reference memory' },
  'content-studio': { label: 'Content Studio', detail: 'Create a reviewable dashboard draft' },
  'carousel-factory': { label: 'Carousel Factory', detail: 'Generate carousel structure and production copy' },
}

const latestArtifact = (thread: AgentThread | null) => thread?.messages.slice().reverse().find((message) => message.artifact)?.artifact
const fileSlug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'generated-content'
const uniqueAppend = (items: string[], value: string) => value && items[items.length - 1] !== value ? [...items, value].slice(-6) : items
const modelLabel = (model: string | null) => FALLBACK_MODELS.find((item) => item.id === model)?.label ?? model

export function AgentChat() {
  const { state, setState } = useAppState()
  const navigate = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)
  const composerInput = useRef<HTMLTextAreaElement>(null)
  const messageEnd = useRef<HTMLDivElement>(null)
  const abortController = useRef<AbortController | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [activeRunId, setActiveRunId] = useState('')
  const [runState, setRunState] = useState<RunState | null>(null)
  const [editingMessageId, setEditingMessageId] = useState('')
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window === 'undefined' || window.innerWidth > 820)
  const [status, setStatus] = useState<AgentStatus | null>(null)
  const [statusError, setStatusError] = useState('')
  const [draftTools, setDraftTools] = useState<AgentTool[]>(DEFAULT_TOOLS)
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [copiedId, setCopiedId] = useState('')

  const activeThread = state.agentThreads.find((thread) => thread.id === state.activeAgentThreadId) ?? null
  const selectedTools = activeThread?.toolIds ?? draftTools
  const availableModels = status?.models?.length ? status.models : FALLBACK_MODELS
  const currentModel = availableModels.some((model) => model.id === activeThread?.model)
    ? activeThread!.model as AgentModel
    : state.agentSettings.defaultModel
  const selectedModel = availableModels.find((model) => model.id === currentModel) ?? availableModels[0]
  const filteredThreads = useMemo(() => state.agentThreads
    .filter((thread) => thread.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [search, state.agentThreads])

  useEffect(() => {
    fetch('/api/agent/status').then(async (response) => {
      const payload = await response.json() as AgentStatus & { error?: string }
      if (!response.ok) throw new Error(payload.error || 'Agent bridge status failed.')
      setStatus(payload)
    }).catch((error) => setStatusError(error instanceof Error ? error.message : 'Agent bridge unavailable.'))
  }, [])
  useEffect(() => {
    if (state.agentSettings.autoScroll) messageEnd.current?.scrollIntoView({ behavior: state.agentSettings.reduceMotion ? 'auto' : 'smooth', block: 'end' })
  }, [activeThread?.messages.length, busy, runState?.responseText, state.agentSettings.autoScroll, state.agentSettings.reduceMotion])
  useEffect(() => () => abortController.current?.abort(), [])
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        selectThread(null)
        requestAnimationFrame(() => composerInput.current?.focus())
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  })

  const selectThread = (id: string | null) => {
    if (busy) return
    setEditingMessageId('')
    setInput('')
    setState((current) => ({ ...current, activeAgentThreadId: id }))
    if (window.innerWidth <= 820) setSidebarOpen(false)
  }
  const updateThread = (id: string, update: (thread: AgentThread) => AgentThread) => setState((current) => ({ ...current, agentThreads: current.agentThreads.map((thread) => thread.id === id ? update(thread) : thread) }))
  const toggleTool = (tool: AgentTool) => {
    const next = (tools: AgentTool[]) => tools.includes(tool) ? tools.filter((item) => item !== tool) : [...tools, tool]
    if (!activeThread) setDraftTools(next)
    else updateThread(activeThread.id, (thread) => ({ ...thread, toolIds: next(thread.toolIds), updatedAt: new Date().toISOString() }))
  }
  const chooseModel = (model: AgentModel) => {
    setState((current) => ({
      ...current,
      agentSettings: { ...current.agentSettings, defaultModel: model },
      agentThreads: current.agentThreads.map((thread) => thread.id === current.activeAgentThreadId ? { ...thread, model, updatedAt: new Date().toISOString() } : thread),
    }))
  }

  const revealResponse = async (text: string) => {
    if (state.agentSettings.reduceMotion || text.length < 80) {
      setRunState((current) => current ? { ...current, responseText: text } : current)
      return
    }
    for (let index = 24; index < text.length; index += 24) {
      setRunState((current) => current ? { ...current, responseText: text.slice(0, index) } : current)
      await new Promise((resolve) => setTimeout(resolve, 12))
    }
    setRunState((current) => current ? { ...current, responseText: text } : current)
  }

  const generate = async (visiblePrompt: string, baseThread: AgentThread | null, addUserMessage: boolean, requestAttachments: Attachment[]) => {
    const attachmentContext = requestAttachments.map((file) => `\n\n<attachment name="${file.name}">\n${file.text}\n</attachment>`).join('')
    const requestPrompt = `${visiblePrompt}${attachmentContext}`
    const now = new Date().toISOString()
    const activeArtifact = latestArtifact(baseThread)
    const threadId = baseThread?.id ?? createId('agent-thread')
    const tools = baseThread?.toolIds ?? draftTools
    const provider: AgentProvider = status?.available && status.connected ? 'codex-chatgpt' : 'local'
    const requestId = createId('agent-run').replace(/[^a-zA-Z0-9_-]/g, '-')
    const userMessage: AgentMessage = { id: createId('agent-user'), role: 'user', text: requestAttachments.length ? `${visiblePrompt}\n\nAttached: ${requestAttachments.map((item) => item.name).join(', ')}` : visiblePrompt, createdAt: now, provider: null, model: null }
    const priorMessages = baseThread?.messages ?? []
    const nextMessages = addUserMessage ? [...priorMessages, userMessage] : priorMessages
    const thread: AgentThread = baseThread ? { ...baseThread, model: currentModel, messages: nextMessages, updatedAt: now } : {
      id: threadId, title: threadTitle(visiblePrompt), provider, model: currentModel, toolIds: tools, messages: nextMessages, createdAt: now, updatedAt: now,
    }
    setState((current) => ({
      ...current,
      activeAgentThreadId: threadId,
      agentThreads: current.agentThreads.some((item) => item.id === threadId)
        ? current.agentThreads.map((item) => item.id === threadId ? thread : item)
        : [...current.agentThreads, thread],
    }))
    setBusy(true)
    setActiveRunId(requestId)
    setRunState({ stage: 'queued', label: 'Starting Codex', thinking: ['Read your request'], responseText: '' })

    let assistant: AgentMessage | null = null
    try {
      if (provider === 'codex-chatgpt') {
        const controller = new AbortController()
        abortController.current = controller
        const response = await fetch('/api/agent/chat', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
          body: JSON.stringify({ requestId, model: currentModel, message: requestPrompt, history: agentHistoryForRequest(priorMessages), activeArtifact, context: buildAgentContext(state, requestPrompt), tools }),
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => ({})) as { error?: string }
          throw new Error(payload.error || `Codex returned ${response.status}.`)
        }
        if (!response.body) throw new Error('This browser did not expose the Codex response stream.')
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        let resultPayload: { provider?: AgentProvider; model?: string; result?: unknown } | null = null
        while (true) {
          const { done, value } = await reader.read()
          buffer += decoder.decode(value, { stream: !done })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''
          for (const line of lines) {
            if (!line.trim()) continue
            const event = JSON.parse(line) as StreamEvent
            if (event.type === 'error') throw new Error(event.error || 'Codex could not complete this turn.')
            if (event.type === 'status') setRunState((current) => current ? { ...current, stage: event.stage ?? current.stage, label: event.label ?? current.label, thinking: event.label ? uniqueAppend(current.thinking, event.label) : current.thinking } : current)
            if (event.type === 'thinking' && event.text) setRunState((current) => current ? { ...current, thinking: uniqueAppend(current.thinking, event.text!) } : current)
            if (event.type === 'response' && event.text) await revealResponse(event.text)
            if (event.type === 'result') resultPayload = event
          }
          if (done) break
        }
        if (!resultPayload) throw new Error('Codex finished without returning a result.')
        const result = mergeModelArtifact(state, requestPrompt, resultPayload.result, activeArtifact)
        assistant = { id: createId('agent-assistant'), role: 'assistant', text: result.message, artifact: result.artifact, createdAt: new Date().toISOString(), provider: 'codex-chatgpt', model: resultPayload.model ?? currentModel }
      } else {
        const artifact = activeArtifact ?? generateAgentArtifact(state, requestPrompt)
        assistant = { id: createId('agent-assistant'), role: 'assistant', text: 'I created a source-grounded local draft. Connect ChatGPT through Codex for full conversational generation.', artifact: /post|carousel|slides?|draft|write|create|revise|edit/i.test(requestPrompt) ? artifact : undefined, createdAt: new Date().toISOString(), provider: 'local', model: 'deterministic-local' }
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        const artifact = activeArtifact ?? generateAgentArtifact(state, requestPrompt)
        assistant = { id: createId('agent-assistant'), role: 'assistant', text: 'Codex could not finish this turn, so I kept your work intact and prepared a local source-grounded draft.', artifact: /post|carousel|slides?|draft|write|create|revise|edit/i.test(requestPrompt) ? artifact : undefined, error: error instanceof Error ? error.message : 'Unknown Codex error.', createdAt: new Date().toISOString(), provider: 'local', model: 'deterministic-local' }
      }
    } finally {
      abortController.current = null
      setActiveRunId('')
      setBusy(false)
      setRunState(null)
    }
    if (assistant) updateThread(threadId, (item) => ({ ...item, provider: assistant!.provider ?? item.provider, model: assistant!.model ?? item.model, messages: [...item.messages, assistant!], updatedAt: assistant!.createdAt }))
  }

  const submit = async (event?: FormEvent, provided?: string) => {
    event?.preventDefault()
    const visiblePrompt = (provided ?? input).trim()
    if (!visiblePrompt || busy) return
    let baseThread = activeThread
    if (editingMessageId && activeThread) {
      const editIndex = activeThread.messages.findIndex((message) => message.id === editingMessageId)
      if (editIndex >= 0) baseThread = { ...activeThread, messages: activeThread.messages.slice(0, editIndex) }
    }
    const requestAttachments = attachments
    setInput('')
    setAttachments([])
    setEditingMessageId('')
    await generate(visiblePrompt, baseThread, true, requestAttachments)
  }

  const regenerate = async (assistantId: string) => {
    if (!activeThread || busy) return
    const assistantIndex = activeThread.messages.findIndex((message) => message.id === assistantId)
    const user = activeThread.messages.slice(0, assistantIndex).reverse().find((message) => message.role === 'user')
    if (!user) return
    const baseThread = { ...activeThread, messages: activeThread.messages.slice(0, assistantIndex) }
    await generate(user.text.replace(/\n\nAttached:.*$/s, ''), baseThread, false, [])
  }
  const editMessage = (message: AgentMessage) => {
    setEditingMessageId(message.id)
    setInput(message.text.replace(/\n\nAttached:.*$/s, ''))
    requestAnimationFrame(() => composerInput.current?.focus())
  }
  const stopGeneration = () => {
    if (!activeRunId) return
    const requestId = activeRunId
    abortController.current?.abort()
    void fetch('/api/agent/stop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId }) }).catch(() => undefined)
    if (activeThread) {
      const createdAt = new Date().toISOString()
      const interrupted: AgentMessage = { id: createId('agent-assistant'), role: 'assistant', text: runState?.responseText.trim() || 'Generation stopped.', error: 'Stopped by you.', createdAt, provider: 'codex-chatgpt', model: currentModel }
      updateThread(activeThread.id, (thread) => ({ ...thread, messages: [...thread.messages, interrupted], updatedAt: createdAt }))
    }
    setActiveRunId('')
    setBusy(false)
    setRunState(null)
  }
  const loadAttachments = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, 3)
    const next: Attachment[] = []
    for (const file of files) next.push({ name: file.name, text: (await file.text()).slice(0, 12_000) })
    setAttachments((current) => [...current, ...next].slice(0, 3))
    event.target.value = ''
  }
  const saveArtifact = (messageId: string, artifact: AgentArtifact) => {
    const id = createId('content')
    const content = artifactToContentPiece(state, artifact, id)
    setState((current) => ({
      ...current,
      contentPieces: [...current.contentPieces, content],
      agentThreads: current.agentThreads.map((thread) => thread.messages.some((message) => message.id === messageId) ? { ...thread, messages: thread.messages.map((message) => message.id === messageId ? { ...message, savedContentId: id } : message), updatedAt: new Date().toISOString() } : thread),
    }))
  }
  const rateMessage = (messageId: string, feedback: 'right' | 'wrong') => {
    if (!activeThread) return
    updateThread(activeThread.id, (thread) => ({ ...thread, messages: thread.messages.map((message) => message.id === messageId ? { ...message, feedback } : message), updatedAt: new Date().toISOString() }))
    if (feedback === 'wrong') { setInput('This misses the mark because '); requestAnimationFrame(() => composerInput.current?.focus()) }
  }
  const deleteThread = (id: string) => {
    if (!window.confirm('Delete this chat? This cannot be undone.')) return
    setState((current) => ({ ...current, agentThreads: current.agentThreads.filter((thread) => thread.id !== id), activeAgentThreadId: current.activeAgentThreadId === id ? null : current.activeAgentThreadId }))
  }
  const renameThread = () => {
    if (!activeThread) return
    const title = window.prompt('Rename chat', activeThread.title)?.trim()
    if (title) updateThread(activeThread.id, (thread) => ({ ...thread, title: title.slice(0, 80), updatedAt: new Date().toISOString() }))
  }
  const exportThread = () => activeThread && downloadText(`${fileSlug(activeThread.title)}.json`, JSON.stringify(activeThread, null, 2), 'application/json')
  const clearThread = () => {
    if (!activeThread || !window.confirm('Clear all messages in this chat?')) return
    updateThread(activeThread.id, (thread) => ({ ...thread, messages: [], updatedAt: new Date().toISOString() }))
  }
  const copyMessage = async (message: AgentMessage) => { await navigator.clipboard.writeText(message.artifact?.copy || message.text); setCopiedId(message.id) }

  return <div className={`agent-workspace owui-shell ${sidebarOpen ? '' : 'agent-sidebar-collapsed'} density-${state.agentSettings.messageDensity} width-${state.agentSettings.responseWidth} ${state.agentSettings.reduceMotion ? 'reduce-motion' : ''}`}>
    <aside className="agent-conversation-sidebar" aria-label="Conversation history">
      <div className="owui-sidebar-top"><button className="owui-home-mark" onClick={() => selectThread(null)} aria-label="New content agent chat"><Sparkles size={17} /></button><strong>Content Agent</strong><button className="owui-sidebar-control" aria-label="Collapse conversations" onClick={() => setSidebarOpen(false)}><PanelLeftClose size={17} /></button></div>
      <button className="new-chat-button" onClick={() => selectThread(null)}><MessageSquarePlus size={17} /><span>New chat</span><kbd>⌘ K</kbd></button>
      <label className="agent-search"><Search size={15} /><input aria-label="Search conversations" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search chats" /></label>
      <div className="owui-chat-section-label">Chats</div>
      <div className="conversation-list">{filteredThreads.map((thread) => <div className={`conversation-row ${thread.id === activeThread?.id ? 'active' : ''}`} key={thread.id}><button onClick={() => selectThread(thread.id)}><strong>{thread.title}</strong></button><button className="conversation-delete" aria-label={`Delete ${thread.title}`} onClick={() => deleteThread(thread.id)}><Trash2 size={13} /></button></div>)}{filteredThreads.length === 0 && <div className="conversation-empty">No chats yet</div>}</div>
      <div className="agent-sidebar-footer"><span className="owui-user-avatar">VS</span><div><strong>Vedant Swami</strong><small>{status?.connected ? 'Codex connected' : statusError ? 'Local mode' : 'Checking connection'}</small></div><Link to="/agent/settings" aria-label="Chat settings"><Settings2 size={16} /></Link></div>
    </aside>

    <section className="agent-chat-main" aria-label="Content agent chat">
      <header className="agent-chat-navbar">
        <div>{!sidebarOpen && <button className="owui-sidebar-control" aria-label="Open conversations" onClick={() => setSidebarOpen(true)}><PanelLeftOpen size={18} /></button>}<details className="agent-model-menu"><summary className="agent-model-select"><span className={`status-dot ${status?.connected ? '' : 'status-waiting'}`} /><span><strong>{status?.connected ? selectedModel.label : 'Dystopia local'}</strong><small>{status?.connected ? 'via Codex CLI' : 'fallback'}</small></span><ChevronDown size={14} /></summary><div className="agent-model-popover"><span>Choose model</span>{availableModels.map((model) => <button key={model.id} className={model.id === currentModel ? 'active' : ''} onClick={(event) => { chooseModel(model.id); const menu = event.currentTarget.closest('details'); if (menu) menu.open = false }}><span><strong>{model.label}</strong><small>{model.description}</small></span>{model.id === currentModel && <Check size={15} />}</button>)}<Link to="/agent/settings"><Settings2 size={14} /> Chat settings</Link></div></details></div>
        <strong className="owui-chat-title">{activeThread?.title ?? ''}</strong>
        <details className="agent-chat-menu"><summary className="owui-sidebar-control" aria-label="Conversation menu"><MoreHorizontal size={18} /></summary><div>{activeThread ? <><button onClick={renameThread}><Edit3 size={14} /> Rename</button><button onClick={exportThread}><Share2 size={14} /> Export chat</button><button onClick={clearThread}><X size={14} /> Clear messages</button><button className="danger" onClick={() => deleteThread(activeThread.id)}><Trash2 size={14} /> Delete chat</button></> : <span>Start a chat to see actions.</span>}<Link to="/agent/settings"><Settings2 size={14} /> Chat settings</Link></div></details>
      </header>

      <div className="owui-chat-body">
        <div className="agent-message-scroll">
          {!activeThread && <section className="agent-empty-hero"><span className="empty-agent-orb"><Sparkles size={26} /></span><h1>How can I help you today?</h1><p>Your sources, working examples and Content Studio are available in this conversation.</p><div className="agent-starter-grid">{starters.map((starter) => <button key={starter.label} onClick={() => submit(undefined, starter.text)}><strong>{starter.label}</strong><span>{starter.text}</span></button>)}</div></section>}
          {activeThread?.messages.map((message) => <Message key={message.id} message={message} copied={copiedId === message.id} onCopy={() => copyMessage(message)} onEdit={() => editMessage(message)} onRegenerate={() => regenerate(message.id)} onRate={(feedback) => rateMessage(message.id, feedback)} onSave={(artifact) => saveArtifact(message.id, artifact)} onOpen={(id) => navigate(`/content?post=${id}`)} />)}
          {busy && <StreamingMessage runState={runState} showThinking={state.agentSettings.showThinking} />}
          <div ref={messageEnd} />
        </div>

        <div className="agent-composer-zone">
          {editingMessageId && <div className="composer-editing"><Edit3 size={13} /><span>Editing this message will replace the responses after it.</span><button onClick={() => { setEditingMessageId(''); setInput('') }}>Cancel</button></div>}
          {attachments.length > 0 && <div className="attachment-row">{attachments.map((file) => <span key={file.name}><FileText size={13} />{file.name}<button aria-label={`Remove ${file.name}`} onClick={() => setAttachments((current) => current.filter((item) => item.name !== file.name))}><X size={12} /></button></span>)}</div>}
          <form className="agent-composer" onSubmit={submit}>
            <textarea ref={composerInput} aria-label="Message content agent" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && state.agentSettings.enterToSend) { event.preventDefault(); submit() } }} placeholder="Send a message" rows={2} />
            <div className="owui-composer-controls"><div><button type="button" className="composer-icon" aria-label="Attach files" onClick={() => fileInput.current?.click()}><Plus size={19} /></button><input ref={fileInput} className="visually-hidden" type="file" multiple accept=".txt,.md,.json,.csv,text/plain,text/markdown,application/json,text/csv" onChange={loadAttachments} /><details className="composer-tools-menu"><summary><SlidersHorizontal size={15} /> Tools</summary><div>{DEFAULT_TOOLS.map((tool) => <button type="button" className={selectedTools.includes(tool) ? 'active' : ''} key={tool} onClick={() => toggleTool(tool)}><span>{selectedTools.includes(tool) ? <Check size={13} /> : <Wrench size={13} />}</span><span><strong>{toolMeta[tool].label}</strong><small>{toolMeta[tool].detail}</small></span></button>)}</div></details></div>{busy ? <button className="composer-stop" type="button" aria-label="Stop generating" onClick={stopGeneration}><Square size={13} fill="currentColor" /></button> : <button className="composer-send" type="submit" aria-label="Send message" disabled={!input.trim()}><Send size={16} /></button>}</div>
          </form>
          <small className="composer-boundary">Codex can make mistakes. Review important content before publishing.</small>
        </div>
      </div>
    </section>
  </div>
}

function StreamingMessage({ runState, showThinking }: { runState: RunState | null; showThinking: boolean }) {
  return <article className="agent-message assistant generating"><span className="message-avatar"><Bot size={16} /></span><div className="agent-message-body"><div className="agent-message-meta"><strong>Content Agent</strong><span>Live</span></div>{showThinking && <details className="agent-thinking" open><summary><span className="owui-thinking-dots"><i /><i /><i /></span><span>{runState?.label ?? 'Codex is working'}</span><ChevronDown size={14} /></summary>{runState?.thinking.length ? <ol>{runState.thinking.map((item, index) => <li className={index === runState.thinking.length - 1 ? 'active' : ''} key={`${item}-${index}`}>{item}</li>)}</ol> : null}</details>}{!showThinking && !runState?.responseText && <div className="agent-run-state"><span className="owui-thinking-dots"><i /><i /><i /></span><span>{runState?.label ?? 'Codex is working'}</span></div>}{runState?.responseText && <div className="agent-markdown streaming-copy"><ReactMarkdown remarkPlugins={[remarkGfm]}>{runState.responseText}</ReactMarkdown><span className="stream-caret" /></div>}</div></article>
}

function Message({ message, copied, onCopy, onEdit, onRegenerate, onRate, onSave, onOpen }: { message: AgentMessage; copied: boolean; onCopy: () => void; onEdit: () => void; onRegenerate: () => void; onRate: (feedback: 'right' | 'wrong') => void; onSave: (artifact: AgentArtifact) => void; onOpen: (id: string) => void }) {
  return <article className={`agent-message ${message.role}`}>
    {message.role === 'assistant' && <span className="message-avatar"><Bot size={16} /></span>}
    <div className="agent-message-body">{message.role === 'assistant' && <div className="agent-message-meta"><strong>Content Agent</strong>{message.provider === 'codex-chatgpt' && <span>{modelLabel(message.model)}</span>}</div>}{message.role === 'assistant' ? <div className="agent-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{message.text}</ReactMarkdown></div> : <p>{message.text}</p>}{message.error && <div className="agent-inline-error">{message.error}</div>}{message.artifact && <ArtifactCard artifact={message.artifact} savedId={message.savedContentId} onSave={() => onSave(message.artifact!)} onOpen={() => message.savedContentId && onOpen(message.savedContentId)} />}<div className="message-actions"><button onClick={onCopy} aria-label={message.role === 'assistant' ? 'Copy response' : 'Copy message'}>{copied ? <Check size={14} /> : <Clipboard size={14} />}</button>{message.role === 'user' ? <button onClick={onEdit} aria-label="Edit message"><Edit3 size={14} /></button> : <><button onClick={onRegenerate} aria-label="Regenerate response"><RefreshCw size={14} /></button><button className={message.feedback === 'right' ? 'active' : ''} onClick={() => onRate('right')} aria-label="Good response"><ThumbsUp size={14} /></button><button className={message.feedback === 'wrong' ? 'active wrong' : ''} onClick={() => onRate('wrong')} aria-label="Bad response"><ThumbsDown size={14} /></button></>}</div></div>
  </article>
}

function ArtifactCard({ artifact, savedId, onSave, onOpen }: { artifact: AgentArtifact; savedId?: string; onSave: () => void; onOpen: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const cover = artifact.slides[0]
  const slug = fileSlug(artifact.title)
  const downloadArtifact = () => artifact.kind === 'carousel'
    ? downloadText(`${slug}-carousel.json`, carouselFactoryBrief(artifact), 'application/json')
    : downloadText(`${slug}.txt`, artifact.copy, 'text/plain')
  return <div className="owui-artifact-card">
    <div className="owui-artifact-main">
      <div className={`owui-artifact-cover ${artifact.kind === 'carousel' ? `theme-${artifact.theme ?? 'war-room-ledger'}` : 'post-cover'}`}>{artifact.kind === 'carousel' && cover ? <><span>{String(cover.number).padStart(2, '0')}</span><strong>{cover.title}</strong></> : <FileText size={24} />}</div>
      <div className="owui-artifact-info"><span>{artifact.kind === 'carousel' ? 'Carousel' : 'LinkedIn post'}</span><h3>{artifact.title}</h3><small>{artifact.kind === 'carousel' ? `${artifact.slides.length} slides` : `${artifact.copy.split(/\s+/).filter(Boolean).length} words`} · {artifact.sourceIds.length} sources</small></div>
      <div className="owui-artifact-actions"><button onClick={() => setExpanded((current) => !current)}><Eye size={15} /> {expanded ? 'Hide' : 'Preview'}</button><button onClick={downloadArtifact} aria-label="Download generated artifact"><Download size={15} /></button>{savedId ? <button onClick={onOpen}><Check size={15} /> Open draft</button> : <button onClick={onSave}><FilePlus2 size={15} /> Save draft</button>}</div>
    </div>
    {expanded && artifact.kind === 'carousel' && <div className="owui-carousel-preview">{artifact.slides.map((slide) => <div className={`owui-slide-card theme-${artifact.theme ?? 'war-room-ledger'}`} key={slide.number}><span>{String(slide.number).padStart(2, '0')}</span><strong>{slide.title}</strong><p>{slide.body}</p></div>)}</div>}
    {expanded && artifact.kind !== 'carousel' && <pre className="owui-post-preview">{artifact.copy}</pre>}
    {expanded && artifact.kind === 'carousel' && <div className="owui-artifact-footer"><button onClick={() => cover && downloadText(`${slug}-slide-01.svg`, carouselSlideSvg(artifact, cover), 'image/svg+xml')}><Download size={14} /> Cover SVG</button><span>Ask for changes in chat; the next response will revise this carousel.</span></div>}
  </div>
}
