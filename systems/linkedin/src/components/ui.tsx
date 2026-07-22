import { X } from 'lucide-react'
import type { HTMLAttributes, ReactNode } from 'react'

export const Badge = ({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'positive' | 'warning' | 'danger' }) => (
  <span className={`badge badge-${tone}`}>{children}</span>
)

export const Panel = ({ children, className = '', ...props }: { children: ReactNode; className?: string } & HTMLAttributes<HTMLElement>) => (
  <section className={`panel ${className}`} {...props}>{children}</section>
)

export const PageHeader = ({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) => (
  <header className="page-header">
    <div>
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
    {actions && <div className="page-actions">{actions}</div>}
  </header>
)

export const Modal = ({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) => (
  <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.currentTarget === event.target && onClose()}>
    <section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <header className="modal-header">
        <h2>{title}</h2>
        <button className="icon-button" type="button" onClick={onClose} aria-label={`Close ${title}`}><X size={17} /></button>
      </header>
      {children}
    </section>
  </div>
)

export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="field">
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
)

export const Meter = ({ value, tone = 'accent' }: { value: number | null; tone?: string }) => (
  <div className="meter" aria-label={value === null ? 'Unknown progress' : `${Math.round(value * 100)}% progress`}>
    <span className={`meter-${tone}`} style={{ width: `${Math.min(100, Math.max(0, (value ?? 0) * 100))}%` }} />
  </div>
)

export const EmptyState = ({ title, body }: { title: string; body: string }) => (
  <div className="empty-state"><strong>{title}</strong><span>{body}</span></div>
)

export const DemoLabel = ({ label }: { label: 'demo' | 'real' }) => label === 'demo' ? <Badge>DEMO</Badge> : <Badge tone="positive">REAL</Badge>

export const formatNumber = (value: number | null, fallback = 'Unknown') => value === null ? fallback : new Intl.NumberFormat('en-US').format(Math.round(value))
export const formatPercent = (value: number | null) => value === null ? 'Unknown' : `${(value * 100).toFixed(2)}%`

export const downloadText = (filename: string, text: string, mime = 'text/plain') => {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
