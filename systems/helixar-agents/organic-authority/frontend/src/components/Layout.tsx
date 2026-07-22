import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

const nav = [
  ['/', 'Overview'], ['/performance', 'Performance'], ['/opportunities', 'Opportunities'],
  ['/pages/page-oa-f10', 'Page detail'], ['/graph', 'Entity graph'], ['/recommendation', 'Recommendation & diff'],
  ['/approvals', 'Approvals'], ['/history', 'Runs & receipts'], ['/connectors', 'Connectors'],
]
export function Layout() {
  const location=useLocation()
  useEffect(()=>{const main=document.getElementById('main');const heading=main?.querySelector('h1');document.title=`${heading?.textContent??'Organic Authority'} · Organic Authority`;main?.focus()},[location.pathname])
  return <div className="shell">
    <a className="skip-link" href="#main">Skip to content</a>
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark" aria-hidden="true">OA</span><div><strong>Organic Authority</strong><small>Operator Console</small></div></div>
      <nav aria-label="Primary">{nav.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}</nav>
      <div className="safety"><span className="pulse" aria-hidden="true"/><strong>Safety boundary active</strong><small>Network denied · fixture storage</small></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div><span className="eyebrow">SANDBOX / SITE-EXAMPLE</span></div><div className="operator"><span aria-hidden="true">FO</span> Fixture Operator</div></header>
      <div className="fixture-banner" role="status"><strong>FIXTURE MODE</strong><span>Synthetic data only</span><span>Network guard: DENY</span><span>External writes: 0</span></div>
      <main id="main" tabIndex={-1}><Outlet /></main>
    </div>
  </div>
}
