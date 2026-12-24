import { getI18n, getT } from '@/i18n/server';
import { formatLongDate } from '@/lib/format';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import type { ReactNode } from 'react';
import { JsonLd } from '@/components/JsonLd';
import { jsonLdBreadcrumb } from '@/lib/seo';

export interface Crumb {
  href?: string;
  label: string;
}

/** Fil d'Ariane accessible (le dernier élément est la page courante). */
export async function Breadcrumb({ items }: { items: Crumb[] }) {
  const t = await getT();
  return (
    <nav className="cm-breadcrumb" aria-label={t("Fil d’Ariane")}>
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <span key={`${item.label}-${index}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            {item.href && !last ? <Link href={item.href}>{t(item.label)}</Link> : <span aria-current={last ? 'page' : undefined}>{t(item.label)}</span>}
            {!last ? (
              <span aria-hidden="true" className="cm-muted">
                /
              </span>
            ) : null}
          </span>
        );
      })}
    </nav>
  );
}

export interface PageHeadProps {
  eyebrow?: string;
  title: string;
  lede?: string;
  breadcrumb?: Crumb[];
  children?: ReactNode;
  /** Taille modérée pour les pages secondaires. */
  compact?: boolean;
  /** Chemin canonique de la page, pour le dernier maillon du fil d'Ariane structuré. */
  path?: string;
  /** Date de dernière mise à jour (AAAA-MM-JJ), affichée et signalée aux moteurs. */
  updated?: string;
}

/** En-tête de page standard des pages publiques. */
export async function PageHead({ eyebrow, title, lede, breadcrumb, children, compact = false, path, updated }: PageHeadProps) {
  const { locale, t } = await getI18n();
  const crumbs = breadcrumb?.map((crumb, index) => {
    const last = index === (breadcrumb.length - 1);
    const itemPath = crumb.href ?? (last ? path : undefined);
    return { name: crumb.label, path: itemPath };
  });
  return (
    <div className="cm-page-head">
      {breadcrumb && crumbs ? (
        <JsonLd
          data={jsonLdBreadcrumb(crumbs.filter((c): c is { name: string; path: string } => Boolean(c.path)))}
        />
      ) : null}
      {breadcrumb ? <Breadcrumb items={breadcrumb} /> : null}
      {eyebrow ? <span className="cm-eyebrow">{eyebrow}</span> : null}
      <h1 className={compact ? 'cm-h1' : 'cm-h1 cm-page-head__title'} style={compact ? { fontSize: 'clamp(1.9rem, 4.6vw, 2.6rem)' } : undefined}>
        {title}
      </h1>
      {lede ? (
        <p className="cm-lede" style={compact ? { fontSize: '1.0625rem' } : undefined}>
          {lede}
        </p>
      ) : null}
      {updated ? (
        <p className="cm-small cm-muted" style={{ marginTop: 4 }}>
          {t("Dernière mise à jour :")}{' '}<time dateTime={updated}>{formatLongDate(updated, locale)}</time>
        </p>
      ) : null}
      {children}
    </div>
  );
}
