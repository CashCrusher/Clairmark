import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { getChangelog } from '@/i18n/content';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Nouveautés"),
  description: t("Journal des versions de Clairmark et de la grille de score : ce qui est livré, daté, sans annonce prématurée."),
  path: '/ressources/nouveautes',
  updated: '2026-12-23',
  locale,
});
}

export default async function ChangelogPage() {
  const { locale, t } = await getI18n();
  const CHANGELOG = getChangelog(locale);
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/ressources', label: 'Ressources' }, { label: t("Nouveautés") }]}
          path="/ressources/nouveautes"
          eyebrow={t("Nouveautés")}
          title={t("Ce qui a changé, et quand")}
          lede={t("Un journal court et honnête : chaque ligne correspond à quelque chose de livré. Les fonctions annoncées mais non disponibles sont signalées comme telles sur leurs pages dédiées.")}
          compact
        >
          <div className="cm-row">
            <Link href="/methode/historique" className={buttonClass('secondary')}>
              {t("Historique de la grille")}{' '}</Link>
            <Link href="/statut" className={buttonClass('ghost')}>
              {t("État du service →")}{' '}</Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label={t("Journal des versions")}>
        <div className="cm-container cm-stack--lg cm-stack">
          {CHANGELOG.map((entry) => (
            <Card key={`${entry.date}-${entry.version}`} className="cm-stack" style={{ gap: 12 }}>
              <div className="cm-between">
                <span className="cm-pill cm-pill--outline cm-tnum">{entry.date}</span>
                <span className="cm-meta">{entry.version}</span>
              </div>
              <h2 className="cm-h2" style={{ fontSize: 'clamp(1.3rem, 2.8vw, 1.7rem)' }}>
                {t(entry.title)}
              </h2>
              <ul className="cm-list">
                {entry.items.map((item) => (
                  <li key={item} className="cm-list__item">
                    <span className="cm-list__dash" aria-hidden="true">
                      —
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
          <p className="cm-small cm-muted">
            {t("Les prochaines étapes (fonctions de suivi avancées, API publique) seront ajoutées ici le jour où elles seront utilisables, pas avant.")}{' '}</p>
        </div>
      </section>
    </SiteShell>
  );
}
