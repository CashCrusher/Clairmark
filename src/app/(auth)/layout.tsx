import type { Metadata } from 'next';
import Link from '@/components/LocalizedLink';
import { Logo } from '@/components/Logo';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { REAL_AUDIT } from '@/lib/clairmark/real-example';
import { getI18n } from '@/i18n/server';
import { localizeText } from '@/i18n/grid';

// Pages de compte : jamais indexées, liens suivis.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

const POINTS = [
  'Jusqu’à 3 sites suivis avec l’offre gratuite.',
  'Un plan d’action daté, preuve et capture à l’appui.',
  'Historique des audits, points gagnés pilier par pilier.',
];

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getI18n();
  return (
    <div className="cm-authx">
      <a className="cm-skip-link" href="#contenu">
        {t('Aller au contenu')}
      </a>

      <aside className="cm-authx__brand" aria-label="Clairmark">
        <div className="cm-authx__brandtop">
          <Logo href="/" size="md" tone="dark" />
          <Link href="/" className="cm-authx__brandlink">
            {t('Retour au site')}
          </Link>
        </div>

        <div className="cm-authx__brandbody">
          <span className="cm-authx__eyebrow">{t('Espace client')}</span>
          <p className="cm-authx__pitch">{t('Suivez vos sites, corrigez vos freins, prouvez vos progrès.')}</p>
          <p className="cm-authx__sub">
            {t('Un score sur 100, daté, avec les preuves citées et un plan d’action à suivre.')}
          </p>

          <div className="cm-authx__mock" aria-hidden="true">
            <div className="cm-authx__mockhead">
              <span className="cm-authx__mocktag">{t('Exemple d’audit réel')}</span>
              <span className="cm-authx__mockdate cm-tnum">{REAL_AUDIT.dateFr}</span>
            </div>
            <div className="cm-authx__mockscore">
              <span className="cm-authx__mockdomain">{REAL_AUDIT.domain}</span>
              <span className="cm-authx__mocknum cm-tnum">
                {REAL_AUDIT.score}
                <small>/100</small>
              </span>
            </div>
            <ul className="cm-authx__mockbars">
              {REAL_AUDIT.pillars.slice(0, 4).map((pillar) => (
                <li key={pillar.label}>
                  <span>{localizeText(locale, pillar.label)}</span>
                  <span className="cm-authx__mocktrack">
                    <span style={{ width: `${Math.round((pillar.earned / pillar.max) * 100)}%` }} />
                  </span>
                  <span className="cm-tnum">
                    {pillar.earned}/{pillar.max}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <ul className="cm-authx__points">
            {POINTS.map((point) => (
              <li key={point}>
                <span className="cm-authx__check" aria-hidden="true">
                  ✓
                </span>
                <span>{t(point)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="cm-authx__foot">
          <p>{t('Offres Pro et Agence : paiement sécurisé par Whop, résiliable, sans engagement.')}</p>
          <LocaleSwitcher />
        </div>
      </aside>

      <div className="cm-authx__side">
        <header className="cm-authx__mobiletop">
          <Logo href="/" size="md" />
          <Link href="/" className="cm-authx__brandlink cm-authx__brandlink--light">
            {t('Retour au site')}
          </Link>
        </header>
        <main id="contenu" className="cm-authx__main">
          <div className="cm-authx__panel">{children}</div>
        </main>
      </div>
    </div>
  );
}
