import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useFixture } from '../FixtureContext'

const links = [
  ['/', 'Overview'], ['/radar', 'Demand radar'], ['/pain', 'Pain explorer'], ['/overlap', 'Overlap'],
  ['/approvals', 'Approvals'], ['/sources', 'Sources'],
]

export function Layout({ children }: { children: ReactNode }) {
  const { run } = useFixture()
  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="topbar">
      <div className="brand"><span className="brand-mark" aria-hidden="true">H</span><span><strong>HELIXAR</strong><small>Demand Intelligence</small></span></div>
      <div className="safety-banner" role="status" aria-label="Fixture safety mode">
        <strong>FIXTURE MODE</strong><span>Zero network acquisition · Zero external writes</span>
      </div>
    </header>
    <div className="body-grid">
      <aside className="sidebar" aria-label="Primary navigation">
        <nav>{links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}</nav>
        {run && <div className="run-chip"><span className={`dot ${run.state}`} />{run.state}<small>{run.run_id}</small><NavLink to={`/runs/${encodeURIComponent(run.run_id)}`}>Open run</NavLink></div>}
      </aside>
      <main id="main-content" tabIndex={-1}>{children}</main>
    </div>
  </div>
}
