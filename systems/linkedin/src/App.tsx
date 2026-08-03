import {
  BarChart3, Bell, BookOpen, BrainCircuit, CalendarDays, FlaskConical, Gauge, Library, Menu, MessageSquareText, Plus, Search, Settings, Users, X,
} from 'lucide-react'
import { useState } from 'react'
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Badge } from './components/ui'
import { useAppState } from './state/AppStateContext'
import { CommandCenter } from './pages/CommandCenter'
import { WorkingContent } from './pages/WorkingContent'
import { Experiments } from './pages/Experiments'
import { ContentStudio } from './pages/ContentStudio'
import { Schedule } from './pages/Schedule'
import { Performance } from './pages/Performance'
import { Audience } from './pages/Audience'
import { Knowledge } from './pages/Knowledge'
import { SettingsData } from './pages/SettingsData'
import { AgentChat } from './pages/AgentChat'
import { AgentSettings } from './pages/AgentSettings'

const navigation = [
  { group: 'Operate', items: [
    { to: '/', label: 'Command Center', icon: Gauge },
    { to: '/agent', label: 'Content Agent', icon: MessageSquareText },
    { to: '/content', label: 'Content Studio', icon: BookOpen },
    { to: '/schedule', label: 'Schedule', icon: CalendarDays },
    { to: '/performance', label: 'Performance', icon: BarChart3 },
  ] },
  { group: 'Intelligence', items: [
    { to: '/working-content', label: 'Resource Graph', icon: Library },
    { to: '/experiments', label: 'Experiments', icon: FlaskConical },
    { to: '/audience', label: 'Audience & ICP', icon: Users },
    { to: '/knowledge', label: 'Sources', icon: BrainCircuit },
  ] },
  { group: 'System', items: [
    { to: '/settings', label: 'Settings & Data', icon: Settings },
  ] },
]

export function AppContent() {
  const { state } = useAppState()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const isAgentRoute = location.pathname.startsWith('/agent')
  return (
    <div className={`app-shell ${isAgentRoute ? 'agent-route-shell' : ''}`}>
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark">V</div>
          <div><strong>Vedant OS</strong><span>LinkedIn control room</span></div>
          <button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>
        <nav aria-label="Primary navigation">
          {navigation.map(({ group, items }) => <div className="nav-group" key={group}><span className="nav-group-label">{group}</span>{items.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setMobileOpen(false)}>
              <Icon size={17} strokeWidth={1.7} /> <span>{label}</span>
            </NavLink>
          ))}</div>)}
        </nav>
        <div className="sidebar-boundary">
          <span className="status-dot" /> System online
          <small>Publishing stays human-controlled</small>
        </div>
      </aside>
      <div className="app-main" data-environment-class={state.workspaceMode}>
        {state.workspaceMode === 'demo' && <div className="persistent-demo-banner" role="status">DEMO PREVIEW · every visible record and metric is fixture lineage · nothing here is REAL account evidence</div>}
        {!isAgentRoute && <header className="desktop-topbar">
          <div className="topbar-search"><Search size={15} /><span>Search posts, ideas, experiments</span><kbd>/</kbd></div>
          <div className="topbar-actions"><NavLink className="button primary" to="/content"><Plus size={15} /> New post</NavLink><button className="icon-button" aria-label="Notifications"><Bell size={16} /></button><div className="profile-chip"><span>VS</span><div><strong>Vedant Swami</strong><small>Operator</small></div></div></div>
        </header>}
        <div className="mobile-bar">
          <button className="icon-button" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={19} /></button>
          <strong>Vedant OS</strong>
          <Badge tone="accent">{state.workspaceMode === 'demo' ? 'DEMO' : 'REAL'}</Badge>
        </div>
        <main>
          <Routes>
            <Route path="/" element={<CommandCenter />} />
            <Route path="/working-content" element={<WorkingContent />} />
            <Route path="/experiments" element={<Experiments />} />
            <Route path="/content" element={<ContentStudio />} />
            <Route path="/agent" element={<AgentChat />} />
            <Route path="/agent/settings" element={<AgentSettings />} />
            <Route path="/schedule" element={<Schedule />} />
            <Route path="/performance" element={<Performance />} />
            <Route path="/audience" element={<Audience />} />
            <Route path="/knowledge" element={<Knowledge />} />
            <Route path="/settings" element={<SettingsData />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export function App() {
  return <BrowserRouter><AppContent /></BrowserRouter>
}
