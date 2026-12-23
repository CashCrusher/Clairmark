import type { Metadata } from 'next';
import Link from 'next/link';
import { ChangePasswordForm, DeleteAccountForm, UpdateNameForm } from '@/components/AppForms';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { logoutAllAction } from '@/lib/clairmark/server/auth-actions';
import { planFor } from '@/lib/clairmark/plans';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { getOrgPlan, listSitesForOrg } from '@/lib/clairmark/storage/account-repo';

export const metadata: Metadata = { title: 'Mon compte' };

export default async function AppComptePage() {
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
        <span className="cm-eyebrow">Espace client</span>
        <h1 className="cm-app__title">Mon compte</h1>
        <p className="cm-muted">Vos informations, votre offre, vos sessions et la suppression définitive de vos données.</p>
      </header>

      <div className="cm-account-grid">
        <section className="cm-panel cm-stack" aria-labelledby="identite-titre">
          <h2 id="identite-titre" className="cm-h3">
            Identité
          </h2>
          <dl className="cm-deflist">
            <div>
              <dt>E-mail</dt>
              <dd data-testid="account-email">{auth.user.email}</dd>
            </div>
            <div>
              <dt>Compte créé le</dt>
              <dd className="cm-tnum">{formatAuditDate(auth.user.createdAt)}</dd>
            </div>
            <div>
              <dt>Sessions actives</dt>
              <dd className="cm-tnum">{sessionsCount}</dd>
            </div>
          </dl>
          <UpdateNameForm csrf={csrf} name={auth.user.name} />
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="plan-titre">
          <h2 id="plan-titre" className="cm-h3">
            Offre et quota
          </h2>
          <dl className="cm-deflist">
            <div>
              <dt>Offre</dt>
              <dd>
                <strong>{plan.label}</strong> · {plan.priceLabel}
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
              <dt>Quota de sites</dt>
              <dd className="cm-tnum" data-testid="account-quota">
                {used} / {planInfo.maxSites} sites utilisés
              </dd>
            </div>
            <div>
              <dt>Inclus</dt>
              <dd>
                {plan.summary}{' '}
                {planInfo.plan === 'gratuit'
                  ? 'Aucun paiement requis sur l’offre gratuite.'
                  : 'Abonnement mensuel géré par Whop, résiliable, sans engagement.'}
              </dd>
            </div>
          </dl>
          <div className="cm-quota__bar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (used / planInfo.maxSites) * 100)}%` }} />
          </div>
          <p className="cm-small cm-muted">
            Le rapport complet est gratuit sur toutes les offres. Les offres Pro (22,80 €/mois TTC, TVA incluse, 19 € HT) et
            Agence (94,80 €/mois TTC, TVA incluse, 79 € HT) sont payables en ligne via Whop, sans engagement ; le changement
            d’offre conserve vos sites et votre historique. <Link href="/tarifs">Voir les tarifs</Link>.
          </p>
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="mdp-titre">
          <h2 id="mdp-titre" className="cm-h3">
            Mot de passe
          </h2>
          <p className="cm-small cm-muted">
            Géré par Supabase Auth : jamais stocké ni journalisé en clair par Clairmark. 8 caractères minimum.
          </p>
          <ChangePasswordForm csrf={csrf} />
          <hr className="cm-divider" />
          <div className="cm-stack" style={{ gap: 8 }}>
            <h3 className="cm-caption">Sessions</h3>
            <p className="cm-small cm-muted">
              Session en cours sur cet appareil. « Déconnecter toutes les sessions » révoque tous les jetons Supabase
              Auth, y compris sur vos autres appareils.
            </p>
            <form action={logoutAllAction}>
              <input type="hidden" name="csrf" value={csrf} />
              <button type="submit" className="cm-btn cm-btn--secondary cm-btn--sm">
                Déconnecter toutes les sessions
              </button>
            </form>
          </div>
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="audits-titre">
          <h2 id="audits-titre" className="cm-h3">
            Dates d’audit
          </h2>
          {auditRows.length === 0 ? (
            <p className="cm-small cm-muted">
              Aucun audit pour l’instant. <Link href="/app">Ajoutez un site depuis Mes sites</Link>.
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
            Supprimer mon compte
          </h2>
          <p className="cm-small">
            Suppression définitive et immédiate (RGPD) : votre compte, vos sites, tous vos audits, constats, preuves, rapports,
            badges, plan d’action, sessions et demandes de contact liées à votre e-mail sont effacés. Cette action est
            irréversible.
          </p>
          <DeleteAccountForm csrf={csrf} email={auth.user.email} />
        </section>
      </div>
    </div>
  );
}
