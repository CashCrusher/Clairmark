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

/** Liste de preuves : chaque constat cite un extrait de texte, une URL ou une capture. */
export function EvidenceList({ items, showSource = true }: EvidenceListProps) {
  if (items.length === 0) return null;
  return (
    <ul className="cm-evidence" aria-label="Preuves">
      {items.map((item, index) => (
        <li key={`${item.sourceUrl}-${index}`} className="cm-evidence__item">
          <span className="cm-evidence__type">{TYPE_LABEL[item.type]}</span>
          <span>{item.extract}</span>
          {showSource && item.sourceUrl && item.sourceUrl !== item.extract ? (
            <span className="cm-evidence__source">{item.sourceUrl}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
