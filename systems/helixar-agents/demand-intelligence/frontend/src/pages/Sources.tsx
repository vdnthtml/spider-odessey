import { api } from '../api'
import { useFixture } from '../FixtureContext'
import { formatDate, titleCase } from '../format'
import { useResource } from '../hooks'
import type { SourceManifest } from '../types'
import { EmptyState, ErrorState, LoadingState, StatusBanner } from '../components/States'

export function Sources() {
  const fixture = useFixture()
  const resource = useResource<SourceManifest[]>(api.sources, Boolean(fixture.run), [fixture.run?.run_id])
  if (fixture.loading || resource.loading) return <Page><LoadingState label="Loading source governance" /></Page>
  if (fixture.error) return <Page><ErrorState error={fixture.error} retry={fixture.retry} /></Page>
  if (resource.error) return <Page><ErrorState error={resource.error} retry={resource.retry} /></Page>
  const sources = resource.data ?? []
  const denied = sources.filter(source => source.allowed_use === 'deny' || !source.enabled)

  return <Page>
    <div className="page-heading"><div><span className="eyebrow">Provenance & policy</span><h1>Sources</h1><p>Fixture manifests define access, terms, reliability, bias, freshness, and connector version.</p></div><span className="result-count">{sources.filter(source => source.enabled).length} / {sources.length} enabled</span></div>
    {denied.length > 0 && <StatusBanner kind="blocked"><strong>{denied.length} denied or disabled source{denied.length === 1 ? '' : 's'}.</strong> Their evidence is not eligible for display or scoring.</StatusBanner>}
    {!sources.length ? <EmptyState /> : <div className="source-grid">{sources.map(source => <article className="panel source-card" key={source.source_id}>
      <header><div><span className="eyebrow">{source.source_family_id}</span><h2>{source.display_name}</h2></div><span className={`status-pill ${source.allowed_use}`}>{titleCase(source.allowed_use)}</span></header>
      <div className="fixture-stamp">{source.access_kind.toUpperCase()} · {source.enabled ? 'ENABLED' : 'DISABLED'}</div>
      <dl className="detail-list"><div><dt>Source ID</dt><dd><code>{source.source_id}</code></dd></div><div><dt>Reliability</dt><dd>{source.reliability_grade}</dd></div><div><dt>License</dt><dd>{source.license}</dd></div><div><dt>Authentication</dt><dd>{source.requires_auth ? 'Required' : 'Not required'}</dd></div><div><dt>Rate policy</dt><dd>{source.rate_policy}</dd></div><div><dt>Freshness SLA</dt><dd>{source.freshness_sla}</dd></div><div><dt>Connector</dt><dd><code>{source.connector_version}</code></dd></div><div><dt>Terms reviewed</dt><dd>{formatDate(source.terms_reviewed_at)}</dd></div></dl>
      <h3>Bias notes</h3><p>{source.bias_notes}</p>
      <div className="source-links"><a href={source.documentation_url}>Fixture documentation</a><a href={source.terms_url}>Terms record</a></div>
    </article>)}</div>}
  </Page>
}

function Page({ children }: { children: React.ReactNode }) { return <div className="page">{children}</div> }
