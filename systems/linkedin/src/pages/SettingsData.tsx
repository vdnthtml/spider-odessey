import readXlsxFile from 'read-excel-file/browser'
import { AlertTriangle, Bot, Check, DatabaseBackup, Download, ExternalLink, FileJson, FileSpreadsheet, LockKeyhole, Radar, RefreshCw, Upload } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Badge, downloadText, Field, PageHeader, Panel } from '../components/ui'
import { measurementCsvTemplate, measurementsToCsv, parseMeasurementCsv, type CsvError } from '../domain/csv'
import { getLinkedInConnectorStatus } from '../domain/linkedinTracking'
import { exportAnalyticsRedactedStateJson, exportStateJson, restoreStateJson } from '../domain/persistence'
import { importPostRegistryRows, parseRegistryCsv } from '../domain/postRegistry'
import { importRadarPacket } from '../domain/radarImport'
import { useAppState } from '../state/AppStateContext'

const POST_REGISTRY_TEMPLATE = `post_url,title,published_at,captured_at,checkpoint,funnel_stage,brand_pillar,impressions,members_reached,reactions,comments,substantive_comments,reposts,saves,sends,link_clicks,profile_views,followers_gained,video_plays,video_viewers,video_watch_ms,non_follower_reach
https://www.linkedin.com/posts/example,Example post,2026-07-19T08:00:00+05:30,2026-07-20T08:00:00+05:30,24h,mofu,pillar-ai-systems,,,,,,,,,,,,,,,
`

export function SettingsData() {
  const { state, setState, resetDemo } = useAppState()
  const [saved, setSaved] = useState(false)
  const [jsonText, setJsonText] = useState('')
  const [restoreMessage, setRestoreMessage] = useState('')
  const [csvText, setCsvText] = useState('')
  const [csvErrors, setCsvErrors] = useState<CsvError[]>([])
  const [connectorBusy, setConnectorBusy] = useState(false)
  const [registryErrors, setRegistryErrors] = useState<string[]>([])
  const [registryMessage, setRegistryMessage] = useState('')
  const [radarBusy, setRadarBusy] = useState(false)
  const [radarMessage, setRadarMessage] = useState('')
  const [radarError, setRadarError] = useState('')
  const [agentStatus, setAgentStatus] = useState<{ available: boolean; connected: boolean; model: string; authLabel: string; codexVersion?: string; loginCommand: string } | null>(null)
  const [loginCopied, setLoginCopied] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const registryFileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetch('/api/agent/status').then((response) => response.json()).then((payload) => setAgentStatus(payload)).catch(() => setAgentStatus(null))
  }, [])

  const saveGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const baselineRaw = String(form.get('startingFollowerCount'))
    const currentRaw = String(form.get('currentFollowerCount'))
    setState((current) => ({ ...current, goal: {
      ...current.goal,
      sprintName: String(form.get('sprintName')), startDate: String(form.get('startDate')), deadline: String(form.get('deadline')),
      impressionTarget: Number(form.get('impressionTarget')), startingFollowerCount: baselineRaw === '' ? null : Number(baselineRaw),
      startingFollowerStatus: baselineRaw === '' ? 'needs_input' : 'set', targetTotalFollowerCount: Number(form.get('targetTotalFollowerCount')),
      currentFollowerCount: currentRaw === '' ? null : Number(currentRaw), currentFollowerStatus: currentRaw === '' ? 'needs_input' : 'set',
      timezone: String(form.get('timezone')), postingCapacity: Number(form.get('postingCapacity')),
    } }))
    setSaved(true)
  }

  const restore = () => {
    const result = restoreStateJson(jsonText)
    if (!result.ok) { setRestoreMessage(result.error); return }
    if (!window.confirm('Replace the current local workspace with this validated backup?')) return
    setState(result.state)
    setRestoreMessage('Workspace restored and persisted locally.')
  }

  const importCsv = () => {
    const result = parseMeasurementCsv(csvText)
    if (result.errors.length) { setCsvErrors(result.errors); return }
    const collisions = result.rows.flatMap((row, index) => state.measurements.some((existing) => existing.postId === row.postId && existing.capturedAt === row.capturedAt && existing.checkpoint === row.checkpoint) ? [{ row: index + 2, message: 'This post/timestamp/checkpoint already exists. Remove it or use a different timestamp; no rows were imported.' }] : [])
    if (collisions.length) { setCsvErrors(collisions); return }
    setState((current) => ({ ...current, measurements: [...current.measurements, ...result.rows] }))
    setCsvErrors([])
    setCsvText('')
  }

  const loadCsvFile = async (file: File | undefined) => {
    if (file) setCsvText(await file.text())
  }

  const importRegistryFile = async (file: File | undefined) => {
    if (!file) return
    setRegistryErrors([])
    setRegistryMessage('')
    try {
      const rows: unknown[][] = file.name.toLowerCase().endsWith('.xlsx')
        ? await readXlsxFile(file) as unknown as unknown[][]
        : parseRegistryCsv(await file.text())
      const result = importPostRegistryRows(state, rows, file.name, file.name.toLowerCase().endsWith('.xlsx') ? 'First sheet' : 'CSV')
      if (result.errors.length || !result.receipt) { setRegistryErrors(result.errors); return }
      setState((current) => ({ ...current, workspaceMode: 'real', contentPieces: [...current.contentPieces, ...result.posts], publications: [...current.publications, ...result.publications], measurements: [...current.measurements, ...result.measurements], analyticsImportReceipts: [...current.analyticsImportReceipts, result.receipt!] }))
      setRegistryMessage(`Imported ${result.posts.length} new posts and ${result.measurements.length} exact owner snapshots; skipped ${result.receipt.skippedCount ?? 0} duplicate snapshots.`)
    } catch (error) {
      setRegistryErrors([error instanceof Error ? error.message : 'Workbook could not be read.'])
    }
  }

  const checkLinkedIn = async () => {
    setConnectorBusy(true)
    try {
      const status = await getLinkedInConnectorStatus()
      setState((current) => ({ ...current, linkedinConnection: { ...current.linkedinConnection, status: status.connected ? 'connected' : status.configured ? 'approval_required' : 'not_configured', profileName: status.profileName, connectedAt: status.connected ? current.linkedinConnection.connectedAt ?? new Date().toISOString() : null, scopes: status.scopes, message: status.message } }))
    } catch (error) {
      setState((current) => ({ ...current, linkedinConnection: { ...current.linkedinConnection, status: 'error', message: error instanceof Error ? error.message : 'Could not check LinkedIn.' } }))
    } finally { setConnectorBusy(false) }
  }

  const syncRadar = async () => {
    setRadarBusy(true)
    setRadarMessage('')
    setRadarError('')
    try {
      const response = await fetch('/api/radar/latest')
      const packet = await response.json() as unknown
      if (!response.ok) {
        const message = typeof packet === 'object' && packet !== null && 'error' in packet ? String((packet as { error: unknown }).error) : `Radar inbox returned ${response.status}.`
        throw new Error(message)
      }
      const importedAt = new Date().toISOString()
      const result = importRadarPacket(state.researchPackets, packet, importedAt)
      if (!result.ok) { setRadarError(result.errors.join(' ')); return }
      setState((current) => {
        const currentResult = importRadarPacket(current.researchPackets, packet, importedAt)
        if (!currentResult.ok) return current
        return { ...current, workspaceMode: 'real', researchPackets: currentResult.researchPackets, radarImportReceipts: [...current.radarImportReceipts, currentResult.receipt], updatedAt: importedAt }
      })
      setRadarMessage(`Imported ${result.receipt.acceptedCount} new packet${result.receipt.acceptedCount === 1 ? '' : 's'}, updated ${result.receipt.updatedCount}, skipped ${result.receipt.skippedCount}. No drafts or posts were created.`)
    } catch (error) {
      setRadarError(error instanceof Error ? error.message : 'The local radar inbox could not be synchronized.')
    } finally {
      setRadarBusy(false)
    }
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Connections and local data" title="Settings & Data" description="Manage sprint targets, local backups, workspace mode, and approved LinkedIn analytics." actions={<Badge tone={state.workspaceMode === 'demo' ? 'accent' : 'positive'}>{state.workspaceMode === 'demo' ? 'DEMO WORKSPACE' : 'REAL WORKSPACE'}</Badge>} />
      {state.notices.map((notice) => <div className="warning-banner" key={notice}><AlertTriangle size={16} /><div><strong>Recovery notice</strong><span>{notice}</span></div></div>)}
      <Panel className="openai-provider-panel">
        <div className="provider-identity"><span className="integration-icon active"><Bot size={17} /></span><div><span className="eyebrow">Content agent provider</span><h2>ChatGPT through OpenAI Codex</h2><p>The dashboard sends generation turns directly to the installed Codex runtime. Codex owns the ChatGPT login, so credentials and refresh tokens stay outside the browser and outside Vedant OS. No OpenAI API key is required.</p></div></div>
        <div className="provider-options"><div className={`provider-option ${agentStatus?.connected ? 'active' : ''}`}><span className={`status-dot ${agentStatus?.connected ? '' : 'status-waiting'}`} /><div><strong>ChatGPT through Codex</strong><small>{agentStatus?.authLabel ?? 'Checking local login…'}</small></div><Badge tone={agentStatus?.connected ? 'positive' : 'warning'}>{agentStatus?.connected ? 'Connected' : 'Login needed'}</Badge></div><div className="provider-option active"><DatabaseBackup size={14} /><div><strong>Dystopia local fallback</strong><small>No key required · always available</small></div><Badge tone="positive">Ready</Badge></div></div>
        <div className="provider-actions"><button className="button ghost" onClick={async () => { await navigator.clipboard.writeText(agentStatus?.loginCommand ?? 'codex login --device-auth'); setLoginCopied(true) }}>{loginCopied ? <Check size={13} /> : <LockKeyhole size={13} />} {loginCopied ? 'Login command copied' : 'Copy login command'}</button><a className="button" href="https://chatgpt.com" target="_blank" rel="noreferrer">Open ChatGPT <ExternalLink size={13} /></a></div>
        <div className="boundary-note"><LockKeyhole size={16} /><span>This is a local Codex ChatGPT connection, not a reusable public website OAuth grant. Vedant OS checks connection status but never reads, stores or exports the Codex token.</span></div>
      </Panel>
      <div className="settings-grid">
        <Panel>
          <div className="section-heading"><div><span className="eyebrow">Goal configuration</span><h2>Sprint contract</h2></div>{saved && <Badge tone="positive"><Check size={12} /> Saved</Badge>}</div>
          <form className="form-grid" onSubmit={saveGoal}>
            <Field label="Sprint name"><input name="sprintName" defaultValue={state.goal.sprintName} required /></Field>
            <Field label="Timezone"><input name="timezone" defaultValue={state.goal.timezone} required /></Field>
            <Field label="Start date"><input name="startDate" type="date" defaultValue={state.goal.startDate} required /></Field>
            <Field label="Deadline"><input name="deadline" type="date" defaultValue={state.goal.deadline} required /></Field>
            <Field label="Impression target"><input name="impressionTarget" aria-label="Impression target" type="number" min="1" step="1" defaultValue={state.goal.impressionTarget} required /></Field>
            <Field label="Target total followers"><input name="targetTotalFollowerCount" type="number" min="0" step="1" defaultValue={state.goal.targetTotalFollowerCount} required /></Field>
            <Field label="Starting follower baseline" hint="Required for follower pace. Never invented."><input name="startingFollowerCount" aria-label="Starting follower baseline" type="number" min="0" step="1" defaultValue={state.goal.startingFollowerCount ?? ''} /></Field>
            <Field label="Current followers"><input name="currentFollowerCount" aria-label="Current followers" type="number" min="0" step="1" defaultValue={state.goal.currentFollowerCount ?? ''} /></Field>
            <Field label="Posting capacity / day"><input name="postingCapacity" type="number" min="1" max="5" step="1" defaultValue={state.goal.postingCapacity} /></Field>
            <div className="modal-actions"><button className="button primary" type="submit">Save sprint settings</button></div>
          </form>
        </Panel>
        <Panel>
          <div className="section-heading"><div><span className="eyebrow">Workspace lifecycle</span><h2>Mode & reset</h2></div><DatabaseBackup size={17} /></div>
          <p className="muted">DEMO and REAL are immutable lineage partitions. Opening REAL runs a repository projection that cannot return fixture records.</p>
          <div className="stack-actions"><button className="button" onClick={() => setState((current) => ({ ...current, workspaceMode: current.workspaceMode === 'demo' ? 'real' : 'demo' }))}><Check size={15} /> Open isolated {state.workspaceMode === 'demo' ? 'REAL' : 'DEMO'} workspace</button><button className="button danger" onClick={() => { if (window.confirm('Reset all local changes to the deterministic DEMO workspace?')) resetDemo() }}><RefreshCw size={15} /> Reset DEMO data</button></div>
          <div className="boundary-note"><LockKeyhole size={16} /><span>LinkedIn secrets and tokens stay in the local server environment—never in this browser, workspace backups, or Dystopia.</span></div>
        </Panel>
      </div>
      <div className="two-column-grid settings-backup-grid">
        <Panel>
          <div className="section-heading"><div><span className="eyebrow">Portable workspace</span><h2>Versioned JSON</h2></div><FileJson size={17} /></div>
          <p className="muted">The default export removes owner analytics, follower counts, comment text and analytics filenames. It still contains drafts and Vedant Brain material. Restore validates and migrates before confirmation.</p>
          <div className="button-row"><button className="button" onClick={() => downloadText('linkedin-1m-sprint-redacted.json', exportAnalyticsRedactedStateJson(state), 'application/json')}><Download size={15} /> Export JSON</button><button className="button ghost" onClick={() => { if (window.confirm('This private backup contains exact owner analytics and third-party comment text. Store it only in a protected location. Continue?')) downloadText('linkedin-1m-sprint-private-backup.json', exportStateJson(state), 'application/json') }}><LockKeyhole size={15} /> Private full backup</button></div>
          <Field label="JSON backup"><textarea aria-label="JSON backup" value={jsonText} onChange={(event) => setJsonText(event.target.value)} placeholder="Paste a complete workspace backup…" rows={7} /></Field>
          {restoreMessage && <div className={restoreMessage.includes('restored') ? 'inline-success' : 'inline-error'}>{restoreMessage}</div>}
          <button className="button" disabled={!jsonText} onClick={restore}><Upload size={15} /> Validate & restore</button>
        </Panel>
        <Panel id="csv">
          <div className="section-heading"><div><span className="eyebrow">Canonical measurements</span><h2>Strict CSV ingestion</h2></div><FileSpreadsheet size={17} /></div>
          <p className="muted">Use this for exact checkpoint snapshots. Import is atomic; any invalid row or collision rejects the full file.</p>
          <div className="button-row"><button className="button ghost" onClick={() => downloadText('measurement-template.csv', measurementCsvTemplate(), 'text/csv')}><Download size={15} /> CSV template</button><button className="button ghost" onClick={() => downloadText('measurements.csv', measurementsToCsv(state.measurements), 'text/csv')}><Download size={15} /> Export measurements</button><button className="button" onClick={() => fileRef.current?.click()}><Upload size={15} /> Choose CSV</button><input ref={fileRef} className="visually-hidden" type="file" accept=".csv,text/csv" onChange={(event) => loadCsvFile(event.target.files?.[0])} /></div>
          <Field label="CSV preview"><textarea aria-label="CSV preview" value={csvText} onChange={(event) => setCsvText(event.target.value)} placeholder={measurementCsvTemplate()} rows={7} /></Field>
          {csvErrors.length > 0 && <div className="error-preview"><strong>{csvErrors.length} validation error{csvErrors.length === 1 ? '' : 's'} · nothing imported</strong>{csvErrors.map((error, index) => <span key={`${error.row}-${index}`}>Row {error.row}: {error.message}</span>)}</div>}
          <button className="button primary" disabled={!csvText} onClick={importCsv}>Validate & import CSV</button>
        </Panel>
      </div>
      <Panel id="analytics-workbook" className="analytics-workbook-panel"><div className="section-heading"><div><span className="eyebrow">Owner-authorized post registry and analytics</span><h2>Exact post snapshots</h2><p>Import a canonical post registry with post URL, capture time, checkpoint and source-reported values. Unknown stays blank; repeated snapshots are skipped.</p></div><FileSpreadsheet size={19} /></div><div className="analytics-path-grid"><div><strong>Working now</strong><span>Use the downloadable canonical CSV or an XLSX with the same headers.</span><small>Raw LinkedIn export compatibility will be proven against your actual workbook before it is claimed.</small></div><div><strong>Automated path</strong><span>Approved Community Management API with confirmed post URNs.</span><small>Due-post scheduling is capped to protect API limits.</small></div><div><strong>Required identity</strong><span><code>post_url</code> + <code>captured_at</code> when metrics exist.</span><small>Checkpoint identity makes repeat imports idempotent.</small></div></div><div className="button-row"><button className="button ghost" onClick={() => downloadText('vedant-linkedin-post-registry-template.csv', POST_REGISTRY_TEMPLATE, 'text/csv')}><Download size={15} /> Download exact snapshot template</button><button className="button primary" onClick={() => registryFileRef.current?.click()}><Upload size={15} /> Import CSV / XLSX</button><input ref={registryFileRef} className="visually-hidden" type="file" accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => importRegistryFile(event.target.files?.[0])} /></div>{registryMessage && <div className="inline-success">{registryMessage}</div>}{registryErrors.length > 0 && <div className="error-preview"><strong>Nothing imported</strong>{registryErrors.map((error) => <span key={error}>{error}</span>)}</div>}{state.analyticsImportReceipts.length > 0 && <div className="import-receipts"><span className="eyebrow">Import receipts</span>{state.analyticsImportReceipts.slice().reverse().slice(0, 5).map((receipt) => <div key={receipt.id}><FileSpreadsheet size={14} /><span><strong>{receipt.fileName}</strong><small>{receipt.createdPostCount ?? 0} posts · {receipt.createdMeasurementCount ?? receipt.acceptedCount} snapshots · {receipt.skippedCount ?? 0} skipped · {new Date(receipt.importedAt).toLocaleString()}</small></span><Badge>{receipt.provenance.toUpperCase()}</Badge></div>)}</div>}</Panel>
      <Panel id="radar-inbox">
        <div className="section-heading"><div><span className="eyebrow">Local research bridge</span><h2>Evidence Radar inbox</h2><p>Validate the fixed local daily packet and import its wedges as REAL research records.</p></div><Radar size={19} /></div>
        <div className="analytics-path-grid"><div><strong>{state.researchPackets.filter((item) => item.id.startsWith('radar-inbox:')).length} radar packet{state.researchPackets.filter((item) => item.id.startsWith('radar-inbox:')).length === 1 ? '' : 's'}</strong><span>Research only</span><small>No content or publishing side effects.</small></div><div><strong>{state.radarImportReceipts.length} receipt{state.radarImportReceipts.length === 1 ? '' : 's'}</strong><span>Durable local provenance</span><small>Every accepted sync records its source and counts.</small></div><div><strong>Fixed path</strong><span><code>data/inbox/latest-market-radar.json</code></span><small>No caller path, scraper or external fetch.</small></div></div>
        <div className="button-row"><button className="button primary" disabled={radarBusy} onClick={syncRadar}><RefreshCw className={radarBusy ? 'spin' : ''} size={15} /> Sync latest radar</button></div>
        {radarMessage && <div className="inline-success">{radarMessage}</div>}
        {radarError && <div className="inline-error">{radarError}</div>}
        {state.radarImportReceipts.length > 0 && <div className="receipt-list">{state.radarImportReceipts.slice(-3).reverse().map((receipt) => <div key={receipt.id}><strong>{receipt.packetDate}</strong><span>{receipt.acceptedCount} new · {receipt.updatedCount} updated · {receipt.skippedCount} skipped</span><small>{new Date(receipt.importedAt).toLocaleString()} · {receipt.provenance}</small></div>)}</div>}
        <div className="boundary-note"><LockKeyhole size={16} /><span>Sync only normalizes supplied evidence. It cannot create a Vedant story, approve content, publish, comment, react or message anyone.</span></div>
      </Panel>
      <Panel><div className="section-heading"><div><span className="eyebrow">Truthful capability state</span><h2>P00 capability registry</h2><p>Statuses describe executable evidence, not aspiration.</p></div></div><div className="integration-list">{state.capabilities.map((capability) => <div key={capability.id}><span className={`integration-icon ${capability.status === 'verified' ? 'active' : capability.status === 'prohibited' || capability.status === 'failing' ? 'prohibited' : 'gated'}`}><LockKeyhole size={15} /></span><div><strong>{capability.label}</strong><small>{capability.statement}</small></div><Badge tone={capability.status === 'verified' ? 'positive' : capability.status === 'prohibited' || capability.status === 'failing' ? 'danger' : 'warning'}>{capability.status.replaceAll('_', ' ')}</Badge></div>)}</div></Panel>
      <Panel>
        <div className="section-heading"><div><span className="eyebrow">Connector boundary</span><h2>Integration status</h2></div></div>
        <div className="linkedin-connector-card"><div className={`integration-icon ${state.linkedinConnection.status === 'connected' ? 'active' : 'gated'}`}>{state.linkedinConnection.status === 'connected' ? <Check size={17} /> : <LockKeyhole size={17} />}</div><div><span className="eyebrow">Your profile</span><h3>{state.linkedinConnection.status === 'connected' ? state.linkedinConnection.profileName || 'LinkedIn connected' : 'LinkedIn analytics access'}</h3><p>{state.linkedinConnection.message}</p>{state.linkedinConnection.lastSyncedAt && <small>Last automatic sync: {new Date(state.linkedinConnection.lastSyncedAt).toLocaleString()}</small>}</div><button className="button primary" disabled={connectorBusy} onClick={checkLinkedIn}><RefreshCw className={connectorBusy ? 'spin' : ''} size={15} /> Check access</button></div>
        <div className="integration-list"><div><span className="integration-icon active"><RefreshCw size={15} /></span><div><strong>Daily profile tracking</strong><small>Automatic when the approved LinkedIn connection is active</small></div><Badge tone={state.linkedinConnection.status === 'connected' ? 'positive' : 'warning'}>{state.linkedinConnection.status === 'connected' ? 'Active' : 'Waiting'}</Badge></div><div><span className="integration-icon active"><Check size={15} /></span><div><strong>JSON backup</strong><small>Local, versioned workspace recovery</small></div><Badge tone="positive">Active</Badge></div><div><span className="integration-icon gated"><LockKeyhole size={15} /></span><div><strong>Official member analytics</strong><small>Requires Community Management approval and r_member_postAnalytics</small></div><Badge tone={state.linkedinConnection.status === 'connected' ? 'positive' : 'warning'}>{state.linkedinConnection.status === 'connected' ? 'Connected' : 'Approval required'}</Badge></div><div><span className="integration-icon prohibited"><AlertTriangle size={15} /></span><div><strong>Scraping and engagement automation</strong><small>Never used as a fallback</small></div><Badge tone="danger">Prohibited</Badge></div></div>
      </Panel>
    </div>
  )
}
