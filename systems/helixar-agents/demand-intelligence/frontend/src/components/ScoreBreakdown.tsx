import { percent } from '../format'

type Score = { label: string; value: number; ratio?: boolean; help: string }
export function ScoreBreakdown({ scores, compact = false }: { scores: Score[]; compact?: boolean }) {
  return <div className={`score-grid ${compact ? 'compact' : ''}`} aria-label="Canonical score breakdown">
    {scores.map(score => <div className="score" key={score.label}>
      <div><span>{score.label}</span><strong>{percent(score.value, score.ratio)}</strong></div>
      <progress max={score.ratio ? 1 : 100} value={score.value} aria-label={`${score.label}: ${percent(score.value, score.ratio)}`} />
      {!compact && <small>{score.help}</small>}
    </div>)}
    <p className="score-note">Rendered from backend canonical values. Confidence is evidence quality, not probability.</p>
  </div>
}
