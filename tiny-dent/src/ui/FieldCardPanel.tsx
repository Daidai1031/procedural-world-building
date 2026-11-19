import type { FieldCard } from '../systems/fieldVisit'

export function FieldCardPanel({ card, onClose, onAction }: { card: FieldCard; onClose: () => void; onAction?: (id: 'catch-poacher') => void }) {
  return <aside className="field-card" aria-label={card.title}>
    <p className="kicker">{card.kicker}</p>
    <div className="field-card-title">
      <h2>{card.title}</h2>
      <button type="button" onClick={onClose} aria-label="Close card">×</button>
    </div>
    <p>{card.body}</p>
    {card.action && <div className="field-card-action">
      <button type="button" disabled={!card.action.enabled} onClick={() => onAction?.(card.action!.id)}>{card.action.label}</button>
      <small>{card.action.hint}</small>
    </div>}
    {card.facts && card.facts.length > 0 && <dl className="field-card-facts">
      {card.facts.map((fact, index) => <div key={index}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
    </dl>}
    {card.reasons && card.reasons.length > 0 && <section className="field-card-section" aria-label="Why this satisfaction">
      <h3>Why this much</h3>
      <ul className="field-card-reasons">
        {card.reasons.map(reason => <li key={reason.label} data-tone={reason.tone}>
          <span className="field-card-points">{reason.points}/{reason.of}</span>
          <span><b>{reason.label}.</b> {reason.text}</span>
        </li>)}
      </ul>
    </section>}
    {card.history && card.history.length > 0 && <section className="field-card-section" aria-label="What it has been through">
      <h3>What it has been through</h3>
      <ol className="field-card-history">{card.history.map((line, index) => <li key={index}>{line.when && <time>{line.when}</time>}{line.text}</li>)}</ol>
    </section>}
  </aside>
}
