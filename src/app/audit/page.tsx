import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { AuditLauncher } from '@/components/AuditLauncher';
import { JsonLd } from '@/components/JsonLd';
import { SiteShell } from '@/components/SiteHeader';
import { getEnv } from '@/lib/clairmark/env';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';

import { jsonLdWebPage, pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Auditer mon site"),
  description:
    t("Auditez gratuitement la preuve sociale de votre site SaaS : 23 critères, score sur 100 daté, preuves citées, trois freins prioritaires et badge public. Sans compte."),
  path: '/audit',
  updated: '2026-12-23',
  locale,
});
}

export const dynamic = 'force-dynamic';

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ url?: string | string[] }> }) {
  const t = await getT();
  const params = await searchParams;
  const initialUrl = typeof params.url === 'string' ? params.url : '';
  const env = getEnv();

  return (
    <SiteShell>
      <JsonLd
        data={jsonLdWebPage({
          name: t("Auditer mon site"),
          description:
            t("Lancer gratuitement un audit de preuve sociale : 23 critères, score sur 100 daté, preuves citées, plan d’action et badge public."),
          path: '/audit',
        })}
      />
      <div className="cm-rp">
        <div className="cm-rp-sectionhead" style={{ marginBottom: 0 }}>
          <span className="cm-eyebrow">{t("Essai gratuit")}</span>
          <h1 className="cm-rp-title">{t("Auditez la preuve sociale de votre site")}</h1>
          <p className="cm-rp-lede">
            {t("Entrez l’adresse publique de votre site. Clairmark lit quatre pages au maximum et applique la")}{' '}{GRID_LABEL}{t(". Vous obtenez un score daté, trois freins prioritaires et un badge neutre.")}{' '}</p>
        </div>

        <AuditLauncher initialUrl={initialUrl} />

        <section className="cm-rp-card cm-rp-card--mint" aria-labelledby="savoir-titre">
          <h2 id="savoir-titre" className="cm-rp-h3">
            {t("Ce qu’il faut savoir")}{' '}</h2>
          <ul className="cm-rp-pages">
            <li>
              {t("Pages lues : l’accueil, puis trois pages utiles parmi clients, mentions légales, études de cas, tarifs, confidentialité, CGV et contact.")}{' '}</li>
            <li>{t("Le fichier robots.txt du site est respecté. Les adresses internes ou privées sont refusées.")}</li>
            <li>
              {t("Limite simple :")}{' '}{env.rateLimit.ipPerHour} {t("audits par heure, et un seul audit par domaine toutes les")}{' '}
              {env.rateLimit.domainCooldownMinutes} minutes.
            </li>
            <li>{t("Si une page est inaccessible ou bloquée, aucun score n’est inventé : un message clair explique pourquoi.")}</li>
          </ul>
        </section>
      </div>
    </SiteShell>
  );
}
