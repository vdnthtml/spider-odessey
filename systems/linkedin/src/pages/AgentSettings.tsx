import { ArrowLeft, Check, Clipboard, Cpu, Eye, Keyboard, MessageSquareText, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AgentModel, AgentSettings as AgentSettingsState } from '../domain/types'
import { useAppState } from '../state/AppStateContext'

const MODELS: Array<{ id: AgentModel; label: string; detail: string }> = [
  { id: 'gpt-5.6-sol', label: 'GPT-5.6 Sol', detail: 'Best quality for strategy, source synthesis and polished content.' },
  { id: 'gpt-5.6-terra', label: 'GPT-5.6 Terra', detail: 'Faster everyday drafting, rewriting and short iterations.' },
]
const DEFAULTS: AgentSettingsState = { defaultModel: 'gpt-5.6-sol', showThinking: true, enterToSend: true, autoScroll: true, messageDensity: 'comfortable', responseWidth: 'standard', reduceMotion: false }

type ConnectionStatus = { connected: boolean; authLabel: string; codexVersion?: string; loginCommand: string }

export function AgentSettings() {
  const { state, setState } = useAppState()
  const settings = state.agentSettings
  const [status, setStatus] = useState<ConnectionStatus | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => { fetch('/api/agent/status').then((response) => response.json()).then(setStatus).catch(() => setStatus(null)) }, [])
  const update = <K extends keyof AgentSettingsState>(key: K, value: AgentSettingsState[K]) => setState((current) => ({ ...current, agentSettings: { ...current.agentSettings, [key]: value } }))
  const reset = () => {
    if (window.confirm('Reset chat preferences to their defaults?')) setState((current) => ({ ...current, agentSettings: DEFAULTS }))
  }
  const clearChats = () => {
    if (window.confirm('Delete all chat history? Saved Content Studio drafts are not affected.')) setState((current) => ({ ...current, agentThreads: [], activeAgentThreadId: null }))
  }
  const copyLogin = async () => {
    await navigator.clipboard.writeText(status?.loginCommand ?? 'codex login --device-auth')
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1_500)
  }

  return <div className="chat-settings-page">
    <header className="chat-settings-header"><Link to="/agent"><ArrowLeft size={18} /> Back to chat</Link><button onClick={reset}><RotateCcw size={15} /> Reset defaults</button></header>
    <div className="chat-settings-layout">
      <aside><span className="settings-agent-mark"><Sparkles size={19} /></span><h1>Chat settings</h1><p>Control how the Content Agent responds, looks and behaves.</p><nav><a href="#model"><Cpu size={15} /> Model</a><a href="#behavior"><MessageSquareText size={15} /> Behavior</a><a href="#appearance"><Eye size={15} /> Appearance</a><a href="#data"><Trash2 size={15} /> Data</a></nav></aside>
      <div className="chat-settings-content">
        <section id="model"><div className="settings-section-heading"><span><Cpu size={17} /></span><div><h2>Model & connection</h2><p>New chats use this model. Existing chats can switch models from the chat header.</p></div></div><div className="settings-card"><div className="provider-status"><span className={`provider-status-icon ${status?.connected ? 'connected' : ''}`}><Cpu size={18} /></span><div><strong>{status?.connected ? 'ChatGPT connected through Codex' : 'Codex connection unavailable'}</strong><small>{status?.authLabel ?? 'Checking the local ChatGPT-authenticated Codex session…'}{status?.codexVersion ? ` · ${status.codexVersion}` : ''}</small></div><span className={`connection-pill ${status?.connected ? 'connected' : ''}`}>{status?.connected ? 'Connected' : 'Check login'}</span></div><div className="settings-command"><code>{status?.loginCommand ?? 'codex login --device-auth'}</code><button onClick={copyLogin}>{copied ? <Check size={14} /> : <Clipboard size={14} />}{copied ? 'Copied' : 'Copy'}</button></div></div><div className="model-choice-grid">{MODELS.map((model) => <button key={model.id} className={settings.defaultModel === model.id ? 'active' : ''} onClick={() => update('defaultModel', model.id)}><span><strong>{model.label}</strong><small>{model.detail}</small></span>{settings.defaultModel === model.id && <Check size={16} />}</button>)}</div></section>

        <section id="behavior"><div className="settings-section-heading"><span><Keyboard size={17} /></span><div><h2>Chat behavior</h2><p>Choose what the composer and generation view do by default.</p></div></div><div className="settings-list"><SettingToggle title="Show thinking activity" detail="Display live run stages and Codex reasoning summaries above the response." checked={settings.showThinking} onChange={(value) => update('showThinking', value)} /><SettingToggle title="Enter to send" detail="Press Enter to send. Shift + Enter always creates a new line." checked={settings.enterToSend} onChange={(value) => update('enterToSend', value)} /><SettingToggle title="Auto-scroll while generating" detail="Keep the newest thinking stage and response text in view." checked={settings.autoScroll} onChange={(value) => update('autoScroll', value)} /></div></section>

        <section id="appearance"><div className="settings-section-heading"><span><Eye size={17} /></span><div><h2>Appearance</h2><p>Tune readability without changing the rest of the dashboard.</p></div></div><div className="settings-list"><SettingSegment title="Message spacing" detail="Choose how much vertical room each turn uses." value={settings.messageDensity} options={[['comfortable', 'Comfortable'], ['compact', 'Compact']]} onChange={(value) => update('messageDensity', value as AgentSettingsState['messageDensity'])} /><SettingSegment title="Response width" detail="Use a focused reading column or a wider content workspace." value={settings.responseWidth} options={[['standard', 'Standard'], ['wide', 'Wide']]} onChange={(value) => update('responseWidth', value as AgentSettingsState['responseWidth'])} /><SettingToggle title="Reduce motion" detail="Disable smooth scrolling, streaming animation and pulsing indicators." checked={settings.reduceMotion} onChange={(value) => update('reduceMotion', value)} /></div></section>

        <section id="data"><div className="settings-section-heading"><span><Trash2 size={17} /></span><div><h2>Chat data</h2><p>Chat history lives locally in this browser. Content Studio drafts are stored separately.</p></div></div><div className="settings-danger"><div><strong>Delete all chat history</strong><small>Removes {state.agentThreads.length} chat{state.agentThreads.length === 1 ? '' : 's'} from this browser. Saved drafts remain available.</small></div><button onClick={clearChats} disabled={state.agentThreads.length === 0}><Trash2 size={14} /> Delete chats</button></div></section>
      </div>
    </div>
  </div>
}

function SettingToggle({ title, detail, checked, onChange }: { title: string; detail: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="settings-row"><div><strong>{title}</strong><small>{detail}</small></div><button className={`settings-switch ${checked ? 'on' : ''}`} role="switch" aria-checked={checked} aria-label={title} onClick={() => onChange(!checked)}><span /></button></div>
}

function SettingSegment({ title, detail, value, options, onChange }: { title: string; detail: string; value: string; options: Array<[string, string]>; onChange: (value: string) => void }) {
  return <div className="settings-row settings-row-segment"><div><strong>{title}</strong><small>{detail}</small></div><div className="settings-segment">{options.map(([id, label]) => <button className={value === id ? 'active' : ''} key={id} onClick={() => onChange(id)}>{label}</button>)}</div></div>
}
