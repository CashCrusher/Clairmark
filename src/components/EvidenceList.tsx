import type { EvidenceDraft } from '@/lib/clairmark/domain';

const TYPE_LABEL: Record<EvidenceDraft['type'], string> = {
  texte: 'Extrait',
  url: 'Source',
  capture: 'Capture',
};

export interface EvidenceListProps {
  items: EvidenceDraft[];
  /** Affiche fermement l'URL source sous l'extrait. */
  showSource?: boolean;
}

/** Liste de preuves : chaque constat cite un extrait exact, une URL, une position et sa capture réelle. */
export function EvidenceList({ items, showSource = true }: EvidenceListProps) {
  if (items.length === 0) return null;
  return (
    <ul className="cm-evidence" aria-label="Preuves">
      {items.map((item, index) => (
        <li key={`${item.sourceUrl}-${index}`} className="cm-evidence__item">
          <span className="cm-evidence__type">
            {TYPE_LABEL[item.type]}
            {item.device ? ` · ${item.device === 'mobile' ? 'mobile 390 px' : 'bureau 1280 px'}` : ''}
          </span>
          <span>{item.extract}</span>
          {showSource && item.sourceUrl && item.sourceUrl !== item.extract ? (
            <span className="cm-evidence__source">{item.sourceUrl}</span>
          ) : null}
          {item.position || item.selector ? (
            <span className="cm-evidence__meta">
              {item.position}
              {item.position && item.selector ? ' · ' : ''}
              {item.selector ? <code>{item.selector}</code> : null}
            </span>
          ) : null}
          {item.image ? (
            <figure className="cm-evidence__figure">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="cm-evidence__image"
                src={item.image}
                alt={`Capture réelle — ${item.position ?? item.extract.slice(0, 80)}`}
                loading="lazy"
              />
            </figure>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
