import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { AdvicePlan } from '@/components/AdvicePlan';
import { AddSiteForm, RelaunchButton } from '@/components/AppForms';
import { buildAdvicePlan, canViewAdvice } from '@/lib/clairmark/advice';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';
import { planFor } from '@/lib/clairmark/plans';
import { bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { getOrgPlan, getSiteDetailForOrg, listSitesForOrg, type SiteSummary } from '@/lib/clairmark/storage/account-repo';
import { refreshWhopSubscriptionForOrg } from '@/lib/clairmark/whop-server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Mes sites') };
}
// L'ajout d'un site lance un audit (serveur action). Sur Vercel, l'audit s'exécute
// pendant la requête : 300 s maximum sur le plan Hobby (budget interne 240 s).
export const maxDuration = 300;

const BAND_LABEL = { solide: 'Solide', 'a-renforcer': 'À renforcer', critique: 'Critique' } as const;

async function StatusBadge({ summary }: { summary: SiteSummary }) {
  const { locale: _locale, t } = await getI18n();
  if (summary.inProgress) {
    return <span className="cm-status cm-status--run">{t("Audit en cours")}</span>;
  }
  const latest = summary.latest;
  if (!latest || latest.score === null || !latest.band) {
    const last = summary.audits[0];
    if (last?.status === 'erreur') return <span className="cm-status cm-status--err">{t("Audit interrompu")}</span>;
    return <span className="cm-status cm-status--none">{t("À auditer")}</span>;
  }
  const band = latest.band ?? bandForScore(latest.score).id;
  return (
    <span className={`cm-status cm-status--${band === 'solide' ? 'ok' : band === 'a-renforcer' ? 'warn' : 'crit'}`}>
      {t(BAND_LABEL[band])}
    </span>
  );
}

async function Evolution({ value }: { value: number | null }) {
  const t = await getT();
  if (value === null) return <span className="cm-small cm-muted">{t("Premier audit")}</span>;
  if (value === 0) return <span className="cm-evo cm-evo--flat">= 0 pt</span>;
  const up = value > 0;
  return (
    <span className={`cm-evo cm-evo--${up ? 'up' : 'down'}`}>
      {up ? '▲' : '▼'} {up ? '+' : '−'}
      {Math.abs(value)} pt{Math.abs(value) > 1 ? 's' : ''}
    </span>
  );
}

export default async function AppDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ rattache?: string; paiement?: string; mdp?: string }>;
}) {
  const t = await getT();
  const auth = await getAuthContext();
  if (!auth) return null;
  const params = await searchParams;
  // Retour du checkout Whop : relit l'abonnement côté serveur s'il existe déjà
  // (sans attendre le webhook), puis affiche l'offre réelle du compte.
  if (params.paiement === 'whop') {
    await refreshWhopSubscriptionForOrg(auth.organization.id);
  }
  const [summaries, planInfo, csrf] = await Promise.all([
    listSitesForOrg(auth.organization.id),
    getOrgPlan(auth.organization.id),
    getCsrfToken(),
  ]);
  const plan = planFor(planInfo.plan);
  const used = summaries.length;
  const quotaReached = used >= planInfo.maxSites;
  const lastAuditDate = summaries
    .map((s) => s.latest?.completedAt ?? s.latest?.createdAt)
    .filter(Boolean)
    .sort()
    .pop();

  // Prochaine action mise en avant : un seul conseil clair, calculé sur les données réelles.
  const activeSite = summaries.find((s) => s.inProgress) ?? null;
  const scoredSites = summaries
    .filter((s) => s.latest && s.latest.score !== null)
    .sort((a, b) => (a.latest!.score ?? 0) - (b.latest!.score ?? 0));
  const weakest = scoredSites[0] ?? null;
  const unscored = summaries.find((s) => !s.latest && !s.inProgress) ?? null;

  // Plan d'action personnalisé par pilier pour le site prioritaire (score le plus bas).
  // En clair seulement sur une offre Pro ou Agence ; les comptes gratuits voient
  // l'aperçu flouté avec le bouton vers l'offre Pro.
  let advice: { domain: string; plan: ReturnType<typeof buildAdvicePlan>; unlocked: boolean } | null = null;
  if (weakest) {
    const detail = await getSiteDetailForOrg(auth.organization.id, weakest.site.id);
    const latestAudit = detail?.latest ?? null;
    if (detail && latestAudit) {
      const outcome = outcomeFromDetails({
        audit: latestAudit,
        findings: detail.findingsByAudit[latestAudit.id] ?? [],
        report: null,
        badge: null,
      });
      if (outcome) {
        advice = {
          domain: weakest.site.domain,
          plan: buildAdvicePlan({
            outcome,
            domain: weakest.site.domain,
            auditedAt: latestAudit.completedAt ?? latestAudit.createdAt,
            aiAnalysis: latestAudit.aiAnalysis,
          }),
          unlocked: canViewAdvice({
            viewerOrgId: auth.organization.id,
            ownerOrgId: weakest.site.organizationId,
            viewerPlan: planInfo.plan,
          }),
        };
      }
    }
  }
  let nextAction: { title: string; text: string; primary: { href: string; label: string }; secondary?: { href: string; label: string } };
  if (used === 0) {
    nextAction = {
      title: t("Ajoutez votre premier site"),
      text: t("Entrez une adresse publique ci-dessous. Clairmark lance l’audit, affiche le score et la liste des freins à corriger."),
      primary: { href: '#add-site-url', label: t("Ajouter mon premier site") },
      secondary: { href: '/app/aide', label: t("Comment ça marche") },
    };
  } else if (activeSite) {
    nextAction = {
      title: t('Audit en cours pour {domain}', { domain: activeSite.site.domain }),
      text: t("La progression s’affiche sur la fiche du site. Le score et le plan d’action arrivent dès la fin de l’analyse."),
      primary: { href: `/app/sites/${activeSite.site.id}`, label: t("Suivre l’audit") },
    };
  } else if (weakest && (weakest.latest?.score ?? 0) < 70) {
    const score = weakest.latest?.score ?? 0;
    nextAction = {
      title: t('Corrigez les freins de {domain}', { domain: weakest.site.domain }),
      text: t('Score actuel : {score}/100 ({band}). Ouvrez le plan d’action trié par impact : chaque correction indique les points à gagner et sa preuve.', { score, band: t(bandForScore(score).label) }),
      primary: { href: `/app/sites/${weakest.site.id}#plan-titre`, label: t("Ouvrir le plan d’action") },
      secondary: { href: `/rapport/${weakest.audits.find((a) => a.status === 'termine')?.id ?? ''}`, label: t("Voir le rapport public") },
    };
  } else if (unscored) {
    nextAction = {
      title: t('Lancez le premier audit de {domain}', { domain: unscored.site.domain }),
      text: t("Le site est ajouté mais n’a pas encore de score. Relancez l’audit depuis sa fiche pour obtenir le rapport complet."),
      primary: { href: `/app/sites/${unscored.site.id}`, label: t("Ouvrir la fiche du site") },
    };
  } else {
    nextAction = {
      title: t("Vos scores sont solides, gardez-les à jour"),
      text: t("Datez vos nouvelles preuves puis relancez un audit pour comparer les piliers au précédent."),
      primary: { href: `/app/sites/${weakest?.site.id ?? ''}`, label: t("Ouvrir la fiche du site") },
      secondary: { href: '/audit', label: t("Auditer un autre site") },
    };
  }

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-dash-head">
        <div className="cm-stack" style={{ gap: 6, minWidth: 0 }}>
          <span className="cm-eyebrow">{t("Espace client")}</span>
          <h1 className="cm-app__title">{t("Mes sites")}</h1>
          <p className="cm-muted" style={{ maxWidth: '62ch' }}>
            {t("Suivez vos scores, corrigez les freins un par un et comparez chaque audit au précédent.")}{' '}{GRID_LABEL}.
          </p>
        </div>
        <div className="cm-quota" aria-label={t('Quota de sites : {used} sur {max}', { used, max: planInfo.maxSites })}>
          <span className="cm-caption cm-muted">Offre {t(plan.label)}</span>
          <strong className="cm-quota__num cm-tnum">
            {used} / {planInfo.maxSites}
          </strong>
          <span className="cm-small cm-muted">{t("sites utilisés")}</span>
          <div className="cm-quota__bar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (used / planInfo.maxSites) * 100)}%` }} />
          </div>
        </div>
      </header>

      {params.paiement === 'whop' ? (
        <p className="cm-notice cm-notice--success" role="status" data-testid="whop-merci">
          {planInfo.plan === 'gratuit'
            ? t("Merci ! Votre paiement Whop est en cours de confirmation. Votre offre sera active dès réception de la confirmation Whop : rechargez cette page dans un instant.")
            : t('Merci ! Votre paiement a bien été pris en compte. Votre offre {plan} ({price}) est active.', { plan: t(plan.label), price: plan.priceLabel })}
        </p>
      ) : null}

      {params.mdp === 'change' ? (
        <p className="cm-notice cm-notice--success" role="status" data-testid="mdp-change">
          {t("Mot de passe enregistré. Vous êtes connecté avec votre nouveau mot de passe.")}{' '}</p>
      ) : null}

      {params.rattache === 'echec' ? (
        <p className="cm-notice" role="status">
          {t("Votre compte est créé, mais le résultat n’a pas pu être rattaché (limite de sites atteinte). Libérez un site puis relancez l’audit depuis votre espace.")}{' '}</p>
      ) : null}

      <section className="cm-dash-next" aria-labelledby="next-action-titre" data-testid="next-action">
        <span className="cm-dash-next__label">{t("Prochaine action")}</span>
        <h2 id="next-action-titre" className="cm-dash-next__title">
          {t(nextAction.title)}
        </h2>
        <p className="cm-dash-next__text">{t(nextAction.text)}</p>
        <div className="cm-dash-next__actions">
          <Link href={nextAction.primary.href} className="cm-btn cm-btn--primary">
            {t(nextAction.primary.label)}
          </Link>
          {nextAction.secondary ? (
            <Link href={nextAction.secondary.href} className="cm-btn cm-btn--ghost">
              {t(nextAction.secondary.label)}
            </Link>
          ) : null}
        </div>
      </section>

      {advice ? (
        <section className="cm-stack" aria-labelledby="conseils-titre" style={{ gap: 12 }}>
          <div className="cm-stack" style={{ gap: 6 }}>
            <span className="cm-eyebrow">{t("Conseils personnalisés")}</span>
            <h2 id="conseils-titre" className="cm-h2">
              {t("Plan d’action par pilier pour")}{' '}{advice.domain}
            </h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Priorisé par points gagnables sur la grille en vigueur. Chaque conseil cite la preuve réelle constatée, le correctif concret et le gain estimé. Ces conseils ne changent ni le score ni la grille et ne sont pas une certification.")}{' '}</p>
          </div>
          <AdvicePlan plan={advice.plan} unlocked={advice.unlocked} variant="app" />
        </section>
      ) : null}

      <section className="cm-addsite" aria-label={t("Ajouter un site")} id="add-site">
        <div className="cm-addsite__form">
          <AddSiteForm csrf={csrf} quotaReached={quotaReached} maxSites={planInfo.maxSites} />
        </div>
        <div className="cm-addsite__info">
          <p className="cm-small" style={{ fontWeight: 600 }}>
            Offre {t(plan.label)} — {plan.priceLabel}
            {planInfo.plan === 'gratuit' ? t("· rapport complet gratuit") : ''}
          </p>
          <p className="cm-small cm-muted">{t(plan.summary)}</p>
          <p className="cm-small cm-muted">
            {planInfo.plan === 'gratuit'
              ? t("Offres payantes : Pro 19 € HT / mois et Agence 79 € HT / mois. HT, TVA ajoutée au paiement. Paiement sécurisé par Whop, résiliable, sans engagement.")
              : t("Abonnement géré par Whop, résiliable, sans engagement. Prix hors taxes, TVA ajoutée par Whop au paiement.")}{' '}
            <Link href="/tarifs">{t("Voir les tarifs")}</Link>.
          </p>
          {lastAuditDate ? (
            <p className="cm-small cm-muted">
              {t("Dernier audit terminé le")}{' '}<strong className="cm-tnum">{formatAuditDate(lastAuditDate)}</strong>.
            </p>
          ) : null}
        </div>
      </section>

      {summaries.length === 0 ? (
        <section className="cm-empty">
          <span className="cm-eyebrow">{t("Aucun site suivi")}</span>
          <h2 className="cm-h2">{t("Aucun site suivi pour l’instant")}</h2>
          <p className="cm-muted" style={{ maxWidth: '58ch' }}>
            {t("Ajoutez l’adresse publique d’un site ci-dessus : Clairmark lance l’audit, l’affiche ici avec son score et son évolution, et vous laisse cocher les actions faites.")}{' '}</p>
          <p className="cm-small cm-muted">
            {t("Vous avez déjà lancé un audit sans compte ?")}{' '}
            <Link href="/audit">{t("Retrouvez-le et créez un compte pour le rattacher")}</Link>.
          </p>
        </section>
      ) : (
        <section className="cm-stack" aria-labelledby="sites-titre">
          <div className="cm-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 id="sites-titre" className="cm-h2">
              {used} site{used > 1 ? 's' : ''} suivi{used > 1 ? 's' : ''}
            </h2>
            <span className="cm-small cm-muted">
              {t("Quota :")}{' '}{planInfo.maxSites} {t("sites sur l’offre")}{' '}{plan.label.toLowerCase()}
            </span>
          </div>

          <div className="cm-site-table cm-table-wrap">
            <table className="cm-table cm-site-table__table">
              <thead>
                <tr>
                  <th scope="col">Site</th>
                  <th scope="col">{t("Dernier score")}</th>
                  <th scope="col">{t("Audité le")}</th>
                  <th scope="col">{t("Évolution")}</th>
                  <th scope="col">{t("Statut")}</th>
                  <th scope="col">
                    <span className="cm-visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {summaries.map(async (summary) => {
  const t = await getT();
                  const { site, latest, evolution } = summary;
                  const date = latest ? formatAuditDate(latest.completedAt ?? latest.createdAt) : null;
                  return (
                    <tr key={site.id}>
                      <td data-label="Site">
                        <Link href={`/app/sites/${site.id}`} className="cm-site-table__domain cm-dash-sitecard__domain">
                          {site.domain}
                        </Link>
                        <span className="cm-small cm-muted cm-site-table__url">{site.url}</span>
                      </td>
                      <td data-label={t("Dernier score")}>
                        {latest && latest.score !== null ? (
                          <span className="cm-site-table__score cm-tnum">
                            {latest.score}
                            <span className="cm-small cm-muted">/100</span>
                          </span>
                        ) : (
                          <span className="cm-muted">—</span>
                        )}
                      </td>
                      <td data-label={t("Audité le")} className="cm-tnum">
                        {date ?? <span className="cm-muted">—</span>}
                      </td>
                      <td data-label={t("Évolution")}>
                        <Evolution value={evolution} />
                      </td>
                      <td data-label={t("Statut")}>
                        <StatusBadge summary={summary} />
                      </td>
                      <td data-label="Actions" className="cm-site-table__actions">
                        <div className="cm-row" style={{ gap: 8, flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                          <RelaunchButton siteId={site.id} csrf={csrf} activeAuditId={summary.inProgress?.id ?? null} />
                          <Link href={`/app/sites/${site.id}`} className="cm-btn cm-btn--ghost cm-btn--sm">
                            Ouvrir
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {quotaReached ? (
            <p className="cm-notice" role="note">
              {t("Limite de")}{' '}{planInfo.maxSites} {t("sites atteinte sur votre offre")}{' '}{plan.label.toLowerCase()}{t(". Le bouton d’ajout est désactivé tant qu’un site n’est pas supprimé. Pour suivre plus de sites, passez à l’offre Pro (19 € HT / mois) ou Agence (79 € HT / mois), HT, TVA ajoutée au paiement, paiement sécurisé par Whop :")}{' '}
              <Link href="/tarifs">{t("voir les tarifs")}</Link>.
            </p>
          ) : null}
        </section>
      )}
    </div>
  );
}
