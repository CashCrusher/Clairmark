import { getT } from '@/i18n/server';
import type { ContentSection } from '@/content/types';

export interface ProseProps {
  intro?: string;
  sections: ContentSection[];
  /** Affiche une table des matières cliquable (utile pour les pages légales). */
  toc?: boolean;
  /** Niveau de titre des sections (h2 par défaut). */
  compact?: boolean;
}

function slugify(title: string, index: number): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `section-${index + 1}-${base || 'partie'}`;
}

/** Rendu typographique des contenus éditoriaux et légaux. */
export function Prose({ intro, sections, toc = false, compact = false }: ProseProps) {
  const ids = sections.map((section, index) => slugify(section.title, index));
  return (
    <div className="cm-prose">
      {toc ? (
        <nav className="cm-toc" aria-label="Sommaire">
          <span className="cm-caption cm-muted">Sommaire</span>
          <ol>
            {sections.map((section, index) => (
              <li key={ids[index]}>
                <a href={`#${ids[index]}`}>{section.title}</a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      {intro ? <p className="cm-lede">{intro}</p> : null}
      {sections.map((section, index) => (
        <section key={ids[index]} id={ids[index]} className="cm-prose__section" aria-labelledby={`${ids[index]}-titre`}>
          {compact ? (
            <h3 id={`${ids[index]}-titre`} className="cm-h3">
              {section.title}
            </h3>
          ) : (
            <h2 id={`${ids[index]}-titre`} className="cm-h2">
              {section.title}
            </h2>
          )}
          {section.paragraphs?.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
          {section.bullets ? (
            <ul className="cm-prose__list">
              {section.bullets.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          ) : null}
          {section.links?.length ? (
            <ul className="cm-prose__list">
              {section.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          {section.note ? <p className="cm-prose__note">{section.note}</p> : null}
        </section>
      ))}
    </div>
  );
}

/** Bandeau d'information sur les pages légales. */
export async function LegalDraftBanner() {
  const t = await getT();
  return (
    <div className="cm-legal-banner" role="note">
      <span className="cm-dot cm-dot--warning" aria-hidden="true" />
      <p>
        <strong>{t("Éditeur particulier.")}</strong> {t("Clairmark est édité par Paul Dumas, particulier, sans société constituée. Ces textes décrivent le service tel qu’il fonctionne aujourd’hui ; ils ne remplacent pas l’avis d’un juriste pour une situation particulière.")}{' '}</p>
    </div>
  );
}
