import { formatDate, titleCase } from '../format'
import type { MetricEvent, Receipt } from '../types'

export function ReceiptCard({ receipt }: { receipt: Receipt }) {
  return <article className="receipt-card" data-testid="immutable-receipt"><header><span className="fixture-stamp">IMMUTABLE RECEIPT</span><span className={`status-pill ${receipt.status}`}>{receipt.status}</span></header><h3>{receipt.receipt_id}</h3><dl className="detail-list compact"><div><dt>Action</dt><dd>{titleCase(receipt.action_type)}</dd></div><div><dt>Run</dt><dd>{receipt.run_id}</dd></div><div><dt>Input hash</dt><dd><code>{receipt.input_hash}</code></dd></div><div><dt>Output hash</dt><dd><code>{receipt.output_hash}</code></dd></div><div><dt>External I/O</dt><dd>{receipt.external_read_count} reads · {receipt.external_write_count} writes</dd></div><div><dt>Finished</dt><dd>{formatDate(receipt.finished_at)}</dd></div></dl></article>
}

export function AuditTimeline({ receipts, metrics }: { receipts: Receipt[]; metrics?: MetricEvent[] }) {
  const entries = [...receipts.map(item => ({ id: item.receipt_id, time: item.finished_at, type: 'Receipt', title: item.action_type, detail: item.output_hash })), ...(metrics ?? []).map(item => ({ id: item.metric_event_id, time: item.measured_at, type: 'Metric', title: item.metric_name, detail: `${item.value} ${item.unit}` }))].sort((a, b) => b.time.localeCompare(a.time))
  return <ol className="timeline" aria-label="Run metric and receipt timeline">{entries.map(item => <li key={item.id}><time>{formatDate(item.time)}</time><span className="timeline-dot" /><div><small>{item.type}</small><strong>{titleCase(item.title)}</strong><code>{item.detail}</code></div></li>)}</ol>
}
