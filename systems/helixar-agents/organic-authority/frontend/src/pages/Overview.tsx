import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, fixtureIds } from '../api/client'
import { useResource } from '../api/useResource'
import { Badge, PageHeader, State } from '../components/UI'

export default function Overview() {
 const health=useResource(api.health,[]), sites=useResource(api.sites,[]), connectors=useResource(api.connectors,[]), opportunities=useResource(api.opportunities,[])
 const [progress,setProgress]=useState('')
 const [mutationError,setMutationError]=useState(''),[busy,setBusy]=useState(false)
 async function loadAll(){setBusy(true);setMutationError('');try{setProgress('Resetting deterministic database…'); await api.reset(); for(let i=0;i<fixtureIds.length;i++){setProgress(`Loading ${fixtureIds[i]} · ${i+1}/18`); await api.run(fixtureIds[i])} setProgress('18/18 fixtures loaded deterministically'); await opportunities.reload()}catch(e){setProgress('');setMutationError(e instanceof Error?e.message:'Fixture load failed')}finally{setBusy(false)}}
 const error=health.error||sites.error||connectors.error||opportunities.error
 return <><PageHeader eyebrow="AUTHORITY OVERVIEW" title="Fixture authority command center" description="A bounded, evidence-first view of synthetic search and citation signals." actions={<button className="primary" disabled={busy} onClick={loadAll}>{busy?'Loading fixtures…':'Reset & load 18 fixtures'}</button>}/>
 {progress&&<p className="callout" role="status">{progress}</p>}{mutationError&&<State kind="error" title="Fixture load failed">{mutationError}</State>}{error&&<State kind="error" title="Backend unavailable">Start the fixture API on port 8000.</State>}
 <section className="stat-grid" aria-label="System status"><article><span>Fixture readiness</span><strong>{health.data?.fixture_mode?'Ready':'—'}</strong><small>Database {health.data?.database??'checking'}</small></article><article><span>Opportunities</span><strong>{opportunities.data?.length??'—'}</strong><small>Evidence-linked diagnoses</small></article><article><span>Guard status</span><strong>{health.data?.network_guard?.policy.toUpperCase()??'—'}</strong><small>{health.data?.network_guard ? `${health.data.network_guard.blocked_attempts} blocked · 0 allowed` : 'External execution unavailable'}</small></article><article><span>Site</span><strong>1</strong><small>{sites.data?.[0]?.canonical_origin??'Loading fixture site'}</small></article></section>
 <div className="two-col"><section className="card"><div className="card-head"><div><span className="eyebrow">RANKED QUEUE</span><h2>Top opportunities</h2></div><Link to="/opportunities">View all</Link></div>{opportunities.loading?<State kind="loading"/>:opportunities.data?.length?<div className="compact-list">{opportunities.data.slice(0,5).map(o=><Link to={`/opportunities/${o.id}`} key={o.id}><span><strong>{o.source_ref} · {o.diagnosis_type.replaceAll('_',' ')}</strong><small>{o.affected_target}</small></span><span className="score">{o.score}</span></Link>)}</div>:<State kind="empty" title="No fixture runs loaded">Use “Reset & load 18 fixtures” to create the deterministic queue.</State>}</section>
 <section className="card"><div className="card-head"><div><span className="eyebrow">BOUNDARY</span><h2>Connector health</h2></div><Link to="/connectors">Inspect</Link></div><div className="compact-list">{connectors.data?.map(c=><div key={c.connector_name}><span><strong>{c.connector_name}</strong><small>{c.blocked_reason}</small></span><Badge tone="bad">Blocked · mock</Badge></div>)}</div></section></div></>
}
