import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { ChangePasswordForm, DeleteAccountForm, RenewWidgetKeyForm, UpdateNameForm, UpdateOrganizationForm } from '@/components/AppForms';
import { CopyField } from '@/components/CopyField';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { planFor } from '@/lib/clairmark/plans';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { logoutAllAction } from '@/lib/clairmark/server/auth-actions';
import {
  getOrgPlan,
  getSubscriptionForOrg,
  getWidgetKeyForSite,
  listSitesForOrg,
} from '@/lib/clairmark/storage/account-repo';
import { WHOP_HUB_URL } from '@/lib/clairmark/whop';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Paramètres') };
}

export default async function AppSettingsPage() {
  const t = await getT();
  const auth = await getAuthContext();
  if (!auth) return null;
  const [csrf, summaries, planInfo, subscription] = await Promise.all([
    getCsrfToken(),
    listSitesForOrg(auth.organization.id),
    getOrgPlan(auth.organization.id),
    getSubscriptionForOrg(auth.organization.id),
  ]);
  const plan = planFor(planInfo.plan);
  const used = summaries.length;
  const isPaid = planInfo.plan === 'pro' || planInfo.plan === 'agence';
  const isGoogle = auth.providers.includes('google');

  // Clé widget des sites payants (générée si elle manque, sans effet sur les sites gratuits).
  const widgetKeys: Record<string, string | null> = {};
  if (isPaid) {
    for (const s of summaries) {
      widgetKeys[s.site.id] = await getWidgetKeyForSite(auth.organization.id, s.site.id);
    }
  }

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack" data-testid="settings-page">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t('Espace client')}</span>
        <h1 className="cm-app__title">{t('Paramètres')}</h1>
        <p className="cm-muted" style={{ maxWidth: '64ch' }}>
          {t('Votre profil, la langue de l’espace, la sécurité du compte, l’organisation, l’abonnement et vos données. Chaque formulaire enregistre immédiatement, sans recharger la page.')}
        </p>
      </header>

      <div className="cm-account-grid">
        <section className="cm-panel cm-stack" aria-labelledby="profil-titre" data-testid="settings-profile">
          <h2 id="profil-titre" className="cm-h3">
            {t('Profil')}
          </h2>
          <dl className="cm-deflist">
            <div>
              <dt>{t('E-mail affiché')}</dt>
              <dd data-testid="settings-email">{auth.user.email}</dd>
            </div>
            <div>
              <dt>{t('Compte créé le')}</dt>
              <dd className="cm-tnum">{formatAuditDate(auth.user.createdAt)}</dd>
            </div>
          </dl>
          <UpdateNameForm csrf={csrf} name={auth.user.name} />
          <p className="cm-small cm-muted">
            {t('L’adresse e-mail de connexion est gérée par Supabase Auth : elle sert d’identifiant et ne se modifie pas depuis cet écran.')}
          </p>
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="langue-titre" data-testid="settings-language">
          <h2 id="langue-titre" className="cm-h3">
            {t('Langue')}
          </h2>
          <p className="cm-small cm-muted">
            {t('Choisissez la langue de votre espace et des pages publiques. L’anglais est la langue par défaut ; le choix est enregistré sur votre compte.')}
          </p>
          <LocaleSwitcher />
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="securite-titre" data-testid="settings-security">
          <h2 id="securite-titre" className="cm-h3">
            {t('Sécurité')}
          </h2>
          <ul className="cm-provider-list">
            <li>
              <span className="cm-pill cm-pill--outline">{t('Mot de passe')}</span>
              <span className="cm-small cm-muted">
                {auth.hasPassword ? t('Connexion par e-mail et mot de passe active.') : t('Aucun mot de passe défini sur ce compte.')}
              </span>
            </li>
            <li>
              <span className="cm-pill cm-pill--outline">Google</span>
              <span className="cm-small cm-muted">
                {isGoogle ? t('Compte Google lié à cette connexion.') : t('Aucun compte Google lié.')}
              </span>
            </li>
          </ul>
          {auth.hasPassword ? (
            <ChangePasswordForm csrf={csrf} />
          ) : (
            <p className="cm-small cm-muted">
              {isGoogle
                ? t('Ce compte se connecte avec Google. Pour définir aussi un mot de passe, demandez un lien de réinitialisation : vous pourrez ensuite changer votre mot de passe ici.')
                : t('Ce compte n’a pas de mot de passe. Demandez un lien de réinitialisation pour en définir un.')}{' '}
              <Link href="/mot-de-passe-oublie">{t('Définir un mot de passe')}</Link>.
            </p>
          )}
          <p className="cm-small cm-muted">
            {t('La liaison ou la dissociation d’un compte Google se fait côté Supabase Auth ; cet écran affiche l’état réel sans action factice.')}
          </p>
          <hr className="cm-divider" />
          <div className="cm-stack" style={{ gap: 8 }}>
            <h3 className="cm-caption">{t('Sessions')}</h3>
            <p className="cm-small cm-muted">
              {t('« Déconnecter toutes les sessions » révoque tous les jetons Supabase Auth, y compris sur vos autres appareils.')}
            </p>
            <form action={logoutAllAction}>
              <input type="hidden" name="csrf" value={csrf} />
              <button type="submit" className="cm-btn cm-btn--secondary cm-btn--sm">
                {t('Déconnecter toutes les sessions')}
              </button>
            </form>
          </div>
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="organisation-titre" data-testid="settings-organization">
          <h2 id="organisation-titre" className="cm-h3">
            {t('Organisation et espace')}
          </h2>
          <UpdateOrganizationForm
            csrf={csrf}
            orgName={auth.organization.name}
            primarySiteId={auth.organization.primarySiteId ?? null}
            sites={summaries.map((s) => ({ id: s.site.id, domain: s.site.domain }))}
          />
          <hr className="cm-divider" />
          <div className="cm-stack" style={{ gap: 10 }}>
            <h3 className="cm-caption">{t('Clé widget')}</h3>
            {summaries.length === 0 ? (
              <p className="cm-small cm-muted">{t('Aucun site suivi pour l’instant : la clé widget apparaîtra après le premier site.')}</p>
            ) : isPaid ? (
              summaries.map((s) => (
                <div key={s.site.id} className="cm-stack" style={{ gap: 6 }}>
                  <span className="cm-small" style={{ fontWeight: 600 }}>
                    {s.site.domain}
                  </span>
                  {widgetKeys[s.site.id] ? (
                    <>
                      <CopyField value={widgetKeys[s.site.id] as string} label={t('Clé publique du widget auto-actualisé')} />
                      <RenewWidgetKeyForm csrf={csrf} siteId={s.site.id} domain={s.site.domain} />
                      <p className="cm-small cm-muted">{t('Renouveler la clé invalide l’ancienne : remplacez le code sur votre site.')}</p>
                    </>
                  ) : (
                    <p className="cm-small cm-muted">{t('Clé en cours de génération : rouvrez cette page dans un instant.')}</p>
                  )}
                </div>
              ))
            ) : (
              <p className="cm-small cm-muted">
                {t('Votre offre gratuite utilise le widget statique : le code est disponible sur la page Widget. Le widget auto-actualisé avec clé renouvelable est inclus dans Pro et Agence.')}{' '}
                <Link href="/app/widgets">{t('Ouvrir la page Widget')}</Link>.
              </p>
            )}
          </div>
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="abonnement-titre" data-testid="settings-subscription">
          <h2 id="abonnement-titre" className="cm-h3">
            {t('Abonnement')}
          </h2>
          <dl className="cm-deflist">
            <div>
              <dt>{t('Offre')}</dt>
              <dd>
                <strong>{t(plan.label)}</strong> · {plan.priceLabel}
              </dd>
            </div>
            <div>
              <dt>{t('Quota de sites')}</dt>
              <dd className="cm-tnum">
                {used} / {planInfo.maxSites} {t('sites utilisés')}
              </dd>
            </div>
            {subscription?.currentPeriodEnd ? (
              <div>
                <dt>{t('Prochaine échéance')}</dt>
                <dd className="cm-tnum">{formatAuditDate(subscription.currentPeriodEnd.slice(0, 10))}</dd>
              </div>
            ) : null}
          </dl>
          <div className="cm-quota__bar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (used / planInfo.maxSites) * 100)}%` }} />
          </div>
          <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Link href="/app/facturation" className="cm-btn cm-btn--primary cm-btn--sm">
              {isPaid ? t('Voir mon abonnement') : t('Passer à Pro ou Agence')}
            </Link>
            {isPaid ? (
              <a href={WHOP_HUB_URL} target="_blank" rel="noopener noreferrer" className="cm-btn cm-btn--secondary cm-btn--sm">
                {t('Gérer dans Whop')}
              </a>
            ) : null}
          </div>
          <p className="cm-small cm-muted">
            {t('Le paiement et la résiliation sont gérés par Whop. Le changement d’offre conserve vos sites et votre historique.')}
          </p>
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="donnees-titre" data-testid="settings-data">
          <h2 id="donnees-titre" className="cm-h3">
            {t('Mes données')}
          </h2>
          <p className="cm-small cm-muted">
            {t('Exportez toutes les données de votre espace (profil, organisation, sites, audits, constats, preuves, rapports, badges, plan d’action, abonnement) dans un fichier JSON. Aucun secret n’est inclus.')}
          </p>
          <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <a href="/api/app/export" download className="cm-btn cm-btn--secondary cm-btn--sm" data-testid="export-data">
              {t('Exporter mes données (JSON)')}
            </a>
            <Link href="/app/compte" className="cm-btn cm-btn--ghost cm-btn--sm">
              {t('Ancienne page compte')}
            </Link>
          </div>
          <hr className="cm-divider" />
          <h3 className="cm-caption">{t('Supprimer mon compte')}</h3>
          <p className="cm-small">
            {t('Suppression définitive et immédiate (RGPD) : votre compte, vos sites, tous vos audits, constats, preuves, rapports, badges, plan d’action, sessions et demandes de contact liées à votre e-mail sont effacés. Cette action est irréversible.')}
          </p>
          <DeleteAccountForm csrf={csrf} email={auth.user.email} />
        </section>
      </div>
    </div>
  );
}
