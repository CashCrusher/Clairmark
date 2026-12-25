import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { PricingCards } from '@/components/PricingCards';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { planFor } from '@/lib/clairmark/plans';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { getOrgPlan, getSubscriptionForOrg, listSitesForOrg } from '@/lib/clairmark/storage/account-repo';
import { WHOP_HUB_URL, WHOP_PAYMENT_MENTION } from '@/lib/clairmark/whop';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Abonnement') };
}

const STATUS_LABEL: Record<string, string> = {
  active: 'Actif',
  trialing: 'Période d’essai',
  past_due: 'Paiement en retard',
  canceled: 'Résilié',
  inactive: 'Inactif',
};

export default async function AppBillingPage() {
  const t = await getT();
  const auth = await getAuthContext();
  if (!auth) return null;
  const [summaries, planInfo, subscription] = await Promise.all([
    listSitesForOrg(auth.organization.id),
    getOrgPlan(auth.organization.id),
    getSubscriptionForOrg(auth.organization.id),
  ]);
  const plan = planFor(planInfo.plan);
  const used = summaries.length;
  const isPaid = planInfo.plan === 'pro' || planInfo.plan === 'agence';

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack" data-testid="billing-page">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t('Espace client')}</span>
        <h1 className="cm-app__title">{t('Abonnement')}</h1>
        <p className="cm-muted" style={{ maxWidth: '64ch' }}>
          {t('Votre offre actuelle, votre quota de sites et le passage à Pro ou Agence. Paiement sécurisé par Whop, mensuel, résiliable et sans engagement. Prix hors taxes, TVA ajoutée au paiement.')}
        </p>
      </header>

      <section className="cm-card cm-stack" aria-labelledby="offre-actuelle-titre" data-testid="current-plan-card">
        <div className="cm-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div className="cm-stack" style={{ gap: 6 }}>
            <span className="cm-eyebrow">{t('Votre offre actuelle')}</span>
            <h2 id="offre-actuelle-titre" className="cm-h2">
              {t(plan.label)} · <span className="cm-tnum">{plan.priceLabel}</span>
            </h2>
            <p className="cm-muted" style={{ maxWidth: '62ch' }}>
              {t(plan.summary)}
            </p>
          </div>
          <div className="cm-quota" aria-label={t('Quota de sites : {used} sur {max}', { used, max: planInfo.maxSites })}>
            <span className="cm-caption cm-muted">{t('Sites utilisés')}</span>
            <strong className="cm-quota__num cm-tnum">
              {used} / {planInfo.maxSites}
            </strong>
            <div className="cm-quota__bar" aria-hidden="true">
              <span style={{ width: `${Math.min(100, (used / planInfo.maxSites) * 100)}%` }} />
            </div>
          </div>
        </div>
        <dl className="cm-deflist">
          <div>
            <dt>{t('Statut')}</dt>
            <dd>
              {isPaid
                ? t(subscription ? STATUS_LABEL[subscription.status] ?? 'Actif' : 'Actif')
                : t('Offre gratuite, aucun paiement requis')}
            </dd>
          </div>
          {subscription?.currentPeriodEnd ? (
            <div>
              <dt>{t('Prochaine échéance')}</dt>
              <dd className="cm-tnum">{formatAuditDate(subscription.currentPeriodEnd.slice(0, 10))}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t('Paiement')}</dt>
            <dd>{t(WHOP_PAYMENT_MENTION)}</dd>
          </div>
        </dl>
        <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {isPaid ? (
            <a href={WHOP_HUB_URL} target="_blank" rel="noopener noreferrer" className="cm-btn cm-btn--secondary cm-btn--sm" data-testid="whop-manage">
              {t('Gérer mon abonnement dans Whop')}
            </a>
          ) : null}
          <Link href="/app" className="cm-btn cm-btn--ghost cm-btn--sm">
            ← {t('Vue d’ensemble')}
          </Link>
        </div>
        {isPaid ? (
          <p className="cm-small cm-muted">
            {t('La résiliation se fait dans votre espace Whop. Elle prend effet à la fin de la période déjà réglée ; vos sites et votre historique sont conservés.')}
          </p>
        ) : null}
      </section>

      <PricingCards context="dashboard" currentPlan={planInfo.plan} />

      <p className="cm-small cm-muted">
        {t('Toutes les offres incluent le rapport complet de chaque audit : score sur 100, piliers, preuves citées et historique. Le changement d’offre conserve vos sites et votre historique.')}
      </p>
    </div>
  );
}
