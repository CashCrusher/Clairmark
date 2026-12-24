import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { ChangePasswordForm, DeleteAccountForm, UpdateNameForm } from '@/components/AppForms';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { logoutAllAction } from '@/lib/clairmark/server/auth-actions';
import { planFor } from '@/lib/clairmark/plans';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { getOrgPlan, listSitesForOrg } from '@/lib/clairmark/storage/account-repo';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Mon compte") };
}

export default async function AppComptePage() {
  const t = await getT();
  const auth = await getAuthContext();
  if (!auth) return null;
  const [csrf, summaries, planInfo] = await Promise.all([
    getCsrfToken(),
    listSitesForOrg(auth.organization.id),
    getOrgPlan(auth.organization.id),
  ]);
  // Les sessions sont gérées par Supabase Auth : la session en cours est active.
  const sessionsCount = 1;
  const plan = planFor(planInfo.plan);
  const used = summaries.length;

  const auditRows = summaries.flatMap((s) =>
    s.audits.map((a) => ({
      id: a.id,
      domain: s.site.domain,
      date: a.completedAt ?? a.createdAt,
      status: a.status,
      score: a.score,
    })),
  );
  auditRows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t("Espace client")}</span>
        <h1 className="cm-app__title">{t("Mon compte")}</h1>
        <p className="cm-muted">{t("Vos informations, votre offre, vos sessions et la suppression définitive de vos données.")}</p>
      </header>

      <div className="cm-account-grid">
        <section className="cm-panel cm-stack" aria-labelledby="identite-titre">
          <h2 id="identite-titre" className="cm-h3">
            {t("Identité")}{' '}</h2>
          <dl className="cm-deflist">
            <div>
              <dt>E-mail</dt>
              <dd data-testid="account-email">{auth.user.email}</dd>
            </div>
            <div>
              <dt>{t("Compte créé le")}</dt>
              <dd className="cm-tnum">{formatAuditDate(auth.user.createdAt)}</dd>
            </div>
            <div>
              <dt>{t("Sessions actives")}</dt>
              <dd className="cm-tnum">{sessionsCount}</dd>
            </div>
          </dl>
          <UpdateNameForm csrf={csrf} name={auth.user.name} />
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="langue-titre" data-testid="account-language">
          <h2 id="langue-titre" className="cm-h3">
            {t("Langue")}{' '}</h2>
          <p className="cm-small cm-muted">
            {t("Choisissez la langue de votre espace et des pages publiques. L’anglais est la langue par défaut.")}{' '}
          </p>
          <LocaleSwitcher />
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="plan-titre">
          <h2 id="plan-titre" className="cm-h3">
            {t("Offre et quota")}{' '}</h2>
          <dl className="cm-deflist">
            <div>
              <dt>Offre</dt>
              <dd>
                <strong>{t(plan.label)}</strong> · {plan.priceLabel}
                {planInfo.plan === 'gratuit' ? (
                  <span className="cm-pill cm-pill--outline" style={{ marginLeft: 8 }}>
                    rapport complet inclus
                  </span>
                ) : (
                  <span className="cm-pill cm-pill--outline" style={{ marginLeft: 8 }}>
                    abonnement Whop actif
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>{t("Quota de sites")}</dt>
              <dd className="cm-tnum" data-testid="account-quota">
                {used} / {planInfo.maxSites} {t("sites utilisés")}{' '}</dd>
            </div>
            <div>
              <dt>Inclus</dt>
              <dd>
                {t(plan.summary)}{' '}
                {planInfo.plan === 'gratuit'
                  ? t("Aucun paiement requis sur l’offre gratuite.")
                  : t("Abonnement mensuel géré par Whop, résiliable, sans engagement.")}
              </dd>
            </div>
          </dl>
          <div className="cm-quota__bar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (used / planInfo.maxSites) * 100)}%` }} />
          </div>
          <p className="cm-small cm-muted">
            {t("Le rapport complet est gratuit sur toutes les offres. Les offres Pro (19 € HT / mois) et Agence (79 € HT / mois) sont payables en ligne via Whop, sans engagement ; HT, TVA ajoutée au paiement. Le changement d’offre conserve vos sites et votre historique.")}{' '}<Link href="/tarifs">{t("Voir les tarifs")}</Link>.
          </p>
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="mdp-titre">
          <h2 id="mdp-titre" className="cm-h3">
            {t("Mot de passe")}{' '}</h2>
          <p className="cm-small cm-muted">
            {t("Géré par Supabase Auth : jamais stocké ni journalisé en clair par Clairmark. 8 caractères minimum.")}{' '}</p>
          <ChangePasswordForm csrf={csrf} />
          <hr className="cm-divider" />
          <div className="cm-stack" style={{ gap: 8 }}>
            <h3 className="cm-caption">Sessions</h3>
            <p className="cm-small cm-muted">
              {t("Session en cours sur cet appareil. « Déconnecter toutes les sessions » révoque tous les jetons Supabase Auth, y compris sur vos autres appareils.")}{' '}</p>
            <form action={logoutAllAction}>
              <input type="hidden" name="csrf" value={csrf} />
              <button type="submit" className="cm-btn cm-btn--secondary cm-btn--sm">
                {t("Déconnecter toutes les sessions")}{' '}</button>
            </form>
          </div>
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="audits-titre">
          <h2 id="audits-titre" className="cm-h3">
            {t("Dates d’audit")}{' '}</h2>
          {auditRows.length === 0 ? (
            <p className="cm-small cm-muted">
              {t("Aucun audit pour l’instant.")}{' '}<Link href="/app">{t("Ajoutez un site depuis Mes sites")}</Link>.
            </p>
          ) : (
            <ul className="cm-datelist">
              {auditRows.map((row) => (
                <li key={row.id}>
                  <span className="cm-tnum">{formatAuditDate(row.date)}</span>
                  <span style={{ overflowWrap: 'anywhere' }}>{row.domain}</span>
                  <span className="cm-tnum cm-muted">
                    {row.score !== null ? `${row.score}/100` : row.status === 'erreur' ? 'interrompu' : 'en cours'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="cm-panel cm-panel--danger cm-stack" aria-labelledby="suppr-titre">
          <h2 id="suppr-titre" className="cm-h3">
            {t("Supprimer mon compte")}{' '}</h2>
          <p className="cm-small">
            {t("Suppression définitive et immédiate (RGPD) : votre compte, vos sites, tous vos audits, constats, preuves, rapports, badges, plan d’action, sessions et demandes de contact liées à votre e-mail sont effacés. Cette action est irréversible.")}{' '}</p>
          <DeleteAccountForm csrf={csrf} email={auth.user.email} />
        </section>
      </div>
    </div>
  );
}
