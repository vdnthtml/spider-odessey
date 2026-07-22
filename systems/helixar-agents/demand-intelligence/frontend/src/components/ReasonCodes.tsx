import { titleCase } from '../format'

export function ReasonCodes({ codes, counter = false }: { codes: string[]; counter?: boolean }) {
  if (!codes.length) return <p className="muted">No reason codes.</p>
  return <ul className={`reason-list ${counter ? 'counter' : ''}`}>{codes.map(code => <li key={code} title={code}><span aria-hidden="true">{counter ? '!' : '↗'}</span>{titleCase(code)}</li>)}</ul>
}
