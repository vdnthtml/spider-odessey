import { ArrowRight, CalendarDays, Check, Clock3, Pencil, Plus, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { NavLink } from 'react-router-dom'
import { Badge, Field, Modal, PageHeader, Panel } from '../components/ui'
import type { ScheduleItem } from '../domain/types'
import { useAppState } from '../state/AppStateContext'

const phases: ScheduleItem['phase'][] = ['Wide Map', 'Segment', 'Niche', 'Piece Together', 'Wide Conquest']
const phaseRanges = [{ start: 1, end: 3 }, { start: 4, end: 9 }, { start: 10, end: 18 }, { start: 19, end: 25 }, { start: 26, end: 30 }]

export function Schedule() {
  const { state, setState } = useAppState()
  const [editing, setEditing] = useState<ScheduleItem | null>(null)
  const postedCount = state.schedule.filter((item) => item.checklist.published).length
  const mappedCount = state.schedule.filter((item) => item.contentPieceId).length
  const readyCount = state.contentPieces.filter((piece) => !piece.publishedAt && piece.approvalStatus === 'approved').length

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editing) return
    const data = new FormData(event.currentTarget)
    const next = { ...editing, date: String(data.get('date')), contentPieceId: String(data.get('contentPieceId')) || null }
    setState((current) => ({ ...current, schedule: current.schedule.map((item) => item.id === next.id ? next : item), contentPieces: current.contentPieces.map((piece) => piece.id === next.contentPieceId ? { ...piece, scheduledAt: `${next.date}T09:30:00+05:30` } : piece) }))
    setEditing(null)
  }

  return <div className="page schedule-page">
    <PageHeader eyebrow="Publishing map" title="Schedule" description="Choose when approved posts go live. Production checks update automatically." actions={<NavLink to="/content" className="button primary"><Plus size={15} /> Create post</NavLink>} />

    <section className="schedule-summary"><Panel><span>Posts mapped</span><strong>{mappedCount}</strong><small>Across the 30-day sprint</small></Panel><Panel><span>Ready to publish</span><strong>{readyCount}</strong><small>Human approval complete</small></Panel><Panel><span>Posted</span><strong>{postedCount}</strong><small>Logged from Content Studio</small></Panel><Panel><span>Default time</span><strong>9:30</strong><small>Asia/Kolkata · editable per post</small></Panel></section>

    <Panel className="workflow-map">
      <div className="section-heading"><div><span className="eyebrow">Sprint timeline</span><h2>Strategy phases and post windows</h2></div><Badge>30 days</Badge></div>
      <div className="timeline-ruler">{[1, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30].map((day) => <span key={day} style={{ left: `${(day - 1) / 29 * 100}%` }}>Day {day}</span>)}</div>
      <div className="phase-bars">{phases.map((phase, index) => { const range = phaseRanges[index]; return <div className={`phase-bar phase-${index + 1}`} key={phase} style={{ left: `${(range.start - 1) / 30 * 100}%`, width: `${(range.end - range.start + 1) / 30 * 100}%`, top: `${index * 48}px` }}><strong>{phase}</strong><span>{range.end - range.start + 1} days</span></div> })}<div className="today-marker" style={{ left: `${Math.max(0, Math.min(100, (new Date().getDate() - new Date(state.goal.startDate).getDate()) / 30 * 100))}%` }}><span>Now</span></div></div>
    </Panel>

    <Panel className="calendar-board">
      <div className="section-heading"><div><span className="eyebrow">Calendar mapping</span><h2>Every day has one clear state</h2></div><div className="calendar-legend"><span><i className="posted" /> Posted</span><span><i className="ready" /> Ready</span><span><i className="mapped" /> Mapped</span><span><i /> Open</span></div></div>
      <div className="calendar-weekdays">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <span key={day}>{day}</span>)}</div>
      <div className="content-calendar">{state.schedule.map((item, index) => { const content = state.contentPieces.find((piece) => piece.id === item.contentPieceId); const status = item.checklist.published ? 'posted' : content?.approvalStatus === 'approved' ? 'ready' : content ? 'mapped' : 'open'; return <button className={`calendar-day ${status}`} key={item.id} onClick={() => setEditing(item)}><div><span>{new Date(`${item.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short' })}</span><strong>{new Date(`${item.date}T12:00:00`).getDate()}</strong></div>{content ? <><p>{content.title}</p><small>{content.scheduledAt ? new Date(content.scheduledAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '9:30 AM'} · {content.format}</small><span className="calendar-status">{status === 'posted' ? <><Check size={11} /> Posted</> : status === 'ready' ? <><Send size={11} /> Ready</> : <><Clock3 size={11} /> Building</>}</span></> : <><p className="open-slot">Open slot</p><small>System will map a post</small></>}<Pencil className="day-edit" size={13} /><i className="phase-edge" data-phase={phases.indexOf(item.phase) + 1} /></button> })}</div>
    </Panel>

    <div className="schedule-footer-note"><CalendarDays size={16} /><div><strong>How this works</strong><span>Drafting, evidence, images and approval are system states. Change the publishing date here; edit the actual post in Content Studio.</span></div><NavLink to="/content" className="button ghost small">Open Content Studio <ArrowRight size={13} /></NavLink></div>

    {editing && <Modal title={`Map ${new Date(`${editing.date}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`} onClose={() => setEditing(null)}><form className="form-grid one-column" onSubmit={save}><div className="modal-intro"><CalendarDays size={17} /><div><strong>Only change the publishing map.</strong><span>The system keeps the production checklist and evidence attached.</span></div></div><Field label="Publishing date"><input type="date" name="date" defaultValue={editing.date} required /></Field><Field label="Post"><select name="contentPieceId" defaultValue={editing.contentPieceId ?? ''}><option value="">Open slot</option>{state.contentPieces.map((content) => <option key={content.id} value={content.id}>{content.title}</option>)}</select></Field><div className="modal-actions"><button type="button" className="button ghost" onClick={() => setEditing(null)}>Keep current</button><button type="submit" className="button primary">Save mapping</button></div></form></Modal>}
  </div>
}
