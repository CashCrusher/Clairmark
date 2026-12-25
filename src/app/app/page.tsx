import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { AdvicePlan } from '@/components/AdvicePlan';
import { AddSiteForm, AuditAutoRefresh, RelaunchButton } from '@/components/AppForms';
import { ScoreChart } from '@/components/ScoreChart';
import { buildAdvicePlan, canViewAdvice } from '@/lib/clairmark/advice';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';
import { scoreHistory } from '@/lib/clairmark/history';
import { planFor } from '@/lib/clairmark/plans';
import { bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { getOrgPlan, getSiteDetailForOrg, listSitesForOrg, type SiteSummary } from '@/lib/clairmark/storage/account-repo';
import { refreshWhopSubscriptionForOrg } from '@/lib/clairmark/whop-server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Vue d’ensemble') };
}
export const maxDuration = 300;

const BAND_LABEL = { solide: 'Solide', 'a-renforcer': 'À renforcer', critique: 'Critique' } as const;

async function StatusBadge({ summary }: { summary: SiteSummary }) {
  const { t } = await getI18n();
  if (summary.inProgress) {
    return <span className="cm-status cm-status--run">{t('Audit en cours')}</span>;
  }
  const latest = summary.latest;
  if (!latest || latest.score === null || !latest.band) {
    const last = summary.audits[0];
    if (last?.status === 'erreur') return <span className="cm-status cm-status--err">{t('Audit interrompu')}</span>;
    return <span className="cm-status cm-status--none">{t('À auditer')}</span>;
  }
  const band = latest.band ?? bandForScore(latest.score).id;
  return (
    <span className={`cm-status cm-status--${band === 'solide' ? 'ok' : band === 'a-renforcer' ? 'warn' : 'crit'}`}>
      {t(BAND_LABEL[band])}
    </span>
  );
}

function Evolution({ value }: { value: number | null }) {
  if (value === null) return <span className="cm-small cm-muted">—</span>;
  if (value === 0) return <span className="cm-evo cm-evo--flat">= 0 pt</span>;
  const up = value > 0;
  return (
    <span className={`cm-evo cm-evo--${up ? 'up' : 'down'}`}>
      {up ? '▲ +' : '▼ −'}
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

  // Tous les audits de l'espace, du plus récent au plus ancien.
  const allAudits = summaries
    .flatMap((s) => s.audits.map((a) => ({ audit: a, site: s.site })))
    .sort((a, b) => new Date(b.audit.completedAt ?? b.audit.createdAt).getTime() - new Date(a.audit.completedAt ?? a.audit.createdAt).getTime());
  const completedAudits = allAudits.filter((row) => row.audit.status === 'termine' && row.audit.score !== null);
  const lastAuditDate = completedAudits[0]?.audit.completedAt ?? completedAudits[0]?.audit.createdAt ?? null;

  // Indicateurs calculés sur les données réelles de l'espace.
  const scoredSites = summaries.filter((s) => s.latest && s.latest.score !== null);
  const averageScore = scoredSites.length
    ? Math.round(scoredSites.reduce((sum, s) => sum + (s.latest?.score ?? 0), 0) / scoredSites.length)
    : null;
  const evolutions = summaries.map((s) => s.evolution).filter((v): v is number => v !== null);
  const averageEvolution = evolutions.length ? Math.round(evolutions.reduce((sum, v) => sum + v, 0) / evolutions.length) : null;

  // Site suivi mis en avant dans les paramètres, sinon le premier site avec un historique.
  const primarySummary =
    summaries.find((s) => s.site.id === auth.organization.primarySiteId && s.latest) ??
    summaries.find((s) => s.latest) ??
    summaries.find((s) => s.site.id === auth.organization.primarySiteId) ??
    null;
  const chartPoints = primarySummary ? scoreHistory(primarySummary.audits) : [];

  const activeSite = summaries.find((s) => s.inProgress) ?? null;
  const scoredAsc = scoredSites.slice().sort((a, b) => (a.latest!.score ?? 0) - (b.latest!.score ?? 0));
  const weakest = scoredAsc[0] ?? null;
  const unscored = summaries.find((s) => !s.latest && !s.inProgress) ?? null;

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
      secondary: { href: `/app/audits/${weakest.latest?.id ?? ''}`, label: t("Voir le détail de l’audit") },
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
      primary: { href: `/app/sites/${weakest?.site.id ?? primarySummary?.site.id ?? ''}`, label: t("Ouvrir la fiche du site") },
      secondary: { href: '/audit', label: t("Auditer un autre site") },
    };
  }

  const latestRows = allAudits.slice(0, 5);

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-dash-head">
        <div className="cm-stack" style={{ gap: 6, minWidth: 0 }}>
          <span className="cm-eyebrow">{t("Espace client")}</span>
          <h1 className="cm-app__title">{t('Vue d’ensemble')}</h1>
          <p className="cm-muted" style={{ maxWidth: '62ch' }}>
            {t("Suivez vos scores, corrigez les freins un par un et comparez chaque audit au précédent.")}{' '}{GRID_LABEL}.
          </p>
        </div>
        <div className="cm-quota" aria-label={t('Quota de sites : {used} sur {max}', { used, max: planInfo.maxSites })}>
          <span className="cm-caption cm-muted">{t('Offre')} {t(plan.label)} · {plan.priceLabel}</span>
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
          {t("Mot de passe enregistré. Vous êtes connecté avec votre nouveau mot de passe.")}
        </p>
      ) : null}

      {params.rattache === 'echec' ? (
        <p className="cm-notice" role="status">
          {t("Votre compte est créé, mais le résultat n’a pas pu être rattaché (limite de sites atteinte). Libérez un site puis relancez l’audit depuis votre espace.")}
        </p>
      ) : null}

      {activeSite?.inProgress ? <AuditAutoRefresh auditId={activeSite.inProgress.id} /> : null}

      <section className="cm-kpis" aria-label={t('Chiffres clés')} data-testid="overview-kpis">
        <div className="cm-kpi">
          <span className="cm-caption cm-muted">{t('Sites suivis')}</span>
          <strong className="cm-kpi__value cm-tnum">{used}</strong>
          <span className="cm-small cm-muted">{t('sur {max} inclus', { max: planInfo.maxSites })}</span>
        </div>
        <div className="cm-kpi">
          <span className="cm-caption cm-muted">{t('Score moyen')}</span>
          <strong className="cm-kpi__value cm-tnum" data-testid="overview-average-score">
            {averageScore !== null ? averageScore : '—'}
            {averageScore !== null ? <span className="cm-small cm-muted">/100</span> : null}
          </strong>
          <span className="cm-small cm-muted">{t('sur {n} site(s) noté(s)', { n: scoredSites.length })}</span>
        </div>
        <div className="cm-kpi">
          <span className="cm-caption cm-muted">{t('Évolution moyenne')}</span>
          <strong className="cm-kpi__value cm-tnum">
            {averageEvolution === null ? '—' : <Evolution value={averageEvolution} />}
          </strong>
          <span className="cm-small cm-muted">{t('entre les deux derniers audits')}</span>
        </div>
        <div className="cm-kpi">
          <span className="cm-caption cm-muted">{t('Audits réalisés')}</span>
          <strong className="cm-kpi__value cm-tnum">{completedAudits.length}</strong>
          <span className="cm-small cm-muted">
            {lastAuditDate ? `${t('Dernier audit le')} ${formatAuditDate(lastAuditDate)}` : t('Aucun audit terminé')}
          </span>
        </div>
      </section>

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

      {chartPoints.length > 0 && primarySummary ? (
        <section className="cm-card cm-card--flat cm-stack" aria-labelledby="evolution-titre" data-testid="overview-evolution">
          <div className="cm-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <div className="cm-stack" style={{ gap: 4 }}>
              <span className="cm-eyebrow">{t('Évolution')}</span>
              <h2 id="evolution-titre" className="cm-h2">
                {t('Score de {domain} dans le temps', { domain: primarySummary.site.domain })}
              </h2>
            </div>
            <Link href={`/app/sites/${primarySummary.site.id}`} className="cm-btn cm-btn--ghost cm-btn--sm">
              {t('Ouvrir la fiche du site')}
            </Link>
          </div>
          <ScoreChart points={chartPoints} label={primarySummary.site.domain} />
        </section>
      ) : null}

      <div className="cm-dash-grid">
        <section className="cm-card cm-stack" aria-labelledby="derniers-audits-titre" data-testid="overview-latest-audits">
          <div className="cm-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 id="derniers-audits-titre" className="cm-h2">
              {t('Derniers audits')}
            </h2>
            <Link href="/app/audits" className="cm-btn cm-btn--ghost cm-btn--sm">
              {t('Tous les audits')} →
            </Link>
          </div>
          {latestRows.length === 0 ? (
            <p className="cm-small cm-muted">
              {t("Aucun audit pour l’instant. Ajoutez un site ci-dessous pour lancer le premier audit.")}
            </p>
          ) : (
            <ul className="cm-audit-list">
              {latestRows.map(({ audit, site }) => (
                <li key={audit.id} className="cm-audit-list__row">
                  <div className="cm-stack" style={{ gap: 2, minWidth: 0 }}>
                    <Link href={`/app/audits/${audit.id}`} className="cm-audit-list__domain">
                      {site.domain}
                    </Link>
                    <span className="cm-small cm-muted cm-tnum">
                      {formatAuditDate(audit.completedAt ?? audit.createdAt)}
                    </span>
                  </div>
                  <div className="cm-audit-list__meta">
                    {audit.status === 'termine' && audit.score !== null ? (
                      <span className="cm-site-table__score cm-tnum">
                        {audit.score}
                        <span className="cm-small cm-muted">/100</span>
                      </span>
                    ) : (
                      <span className="cm-small cm-muted">{t('En cours')}</span>
                    )}
                    <Link href={`/app/audits/${audit.id}`} className="cm-btn cm-btn--ghost cm-btn--sm">
                      {t('Voir')}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="cm-addsite" aria-label={t("Ajouter un site")} id="add-site">
          <div className="cm-addsite__form">
            <AddSiteForm csrf={csrf} quotaReached={quotaReached} maxSites={planInfo.maxSites} />
          </div>
          <div className="cm-addsite__info">
            <p className="cm-small" style={{ fontWeight: 600 }}>
              {t('Offre')} {t(plan.label)} — {plan.priceLabel}
              {planInfo.plan === 'gratuit' ? t(" · rapport complet gratuit") : ''}
            </p>
            <p className="cm-small cm-muted">{t(plan.summary)}</p>
            <p className="cm-small cm-muted">
              {planInfo.plan === 'gratuit'
                ? t("Offres payantes : Pro 19 € HT / mois et Agence 79 € HT / mois. HT, TVA ajoutée au paiement. Paiement sécurisé par Whop, résiliable, sans engagement.")
                : t("Abonnement géré par Whop, résiliable, sans engagement. Prix hors taxes, TVA ajoutée par Whop au paiement.")}{' '}
              <Link href="/app/facturation">{t("Voir les offres")}</Link>.
            </p>
          </div>
        </section>
      </div>

      {advice ? (
        <section className="cm-stack" aria-labelledby="conseils-titre" style={{ gap: 12 }}>
          <div className="cm-stack" style={{ gap: 6 }}>
            <span className="cm-eyebrow">{t("Conseils personnalisés")}</span>
            <h2 id="conseils-titre" className="cm-h2">
              {t("Plan d’action par pilier pour")}{' '}{advice.domain}
            </h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Priorisé par points gagnables sur la grille en vigueur. Chaque conseil cite la preuve réelle constatée, le correctif concret et le gain estimé. Ces conseils ne changent ni le score ni la grille et ne sont pas une certification.")}
            </p>
          </div>
          <AdvicePlan plan={advice.plan} unlocked={advice.unlocked} variant="app" />
        </section>
      ) : null}

      {summaries.length === 0 ? (
        <section className="cm-empty">
          <span className="cm-eyebrow">{t("Aucun site suivi")}</span>
          <h2 className="cm-h2">{t("Aucun site suivi pour l’instant")}</h2>
          <p className="cm-muted" style={{ maxWidth: '58ch' }}>
            {t("Ajoutez l’adresse publique d’un site ci-dessus : Clairmark lance l’audit, l’affiche ici avec son score et son évolution, et vous laisse cocher les actions faites.")}
          </p>
          <p className="cm-small cm-muted">
            {t("Vous avez déjà lancé un audit sans compte ?")}{' '}
            <Link href="/audit">{t("Retrouvez-le et créez un compte pour le rattacher")}</Link>.
          </p>
        </section>
      ) : (
        <section className="cm-stack" aria-labelledby="sites-titre">
          <div className="cm-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 id="sites-titre" className="cm-h2">
              {used === 1 ? t('1 site suivi') : t('{count} sites suivis', { count: used })}
            </h2>
            <Link href="/app/sites" className="cm-btn cm-btn--ghost cm-btn--sm">
              {t('Gérer mes sites')} →
            </Link>
          </div>
          <div className="cm-site-cards">
            {summaries.map((summary) => {
              const { site, latest, evolution } = summary;
              return (
                <article key={site.id} className="cm-site-card">
                  <div className="cm-stack" style={{ gap: 4, minWidth: 0 }}>
                    <Link href={`/app/sites/${site.id}`} className="cm-dash-sitecard__domain">
                      {site.domain}
                    </Link>
                    <span className="cm-small cm-muted cm-tnum">
                      {latest ? formatAuditDate(latest.completedAt ?? latest.createdAt) : t('Jamais audité')}
                    </span>
                  </div>
                  <div className="cm-site-card__score">
                    {latest && latest.score !== null ? (
                      <span className="cm-site-table__score cm-tnum">
                        {latest.score}
                        <span className="cm-small cm-muted">/100</span>
                      </span>
                    ) : (
                      <span className="cm-muted">—</span>
                    )}
                    <Evolution value={evolution} />
                  </div>
                  <div className="cm-site-card__actions">
                    <StatusBadge summary={summary} />
                    <RelaunchButton siteId={site.id} csrf={csrf} activeAuditId={summary.inProgress?.id ?? null} />
                    <Link href={`/app/sites/${site.id}`} className="cm-btn cm-btn--ghost cm-btn--sm">
                      {t('Ouvrir')}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          {quotaReached ? (
            <p className="cm-notice" role="note">
              {t("Limite de")}{' '}{planInfo.maxSites} {t("sites atteinte sur votre offre")}{' '}{t(plan.label)}{t(". Le bouton d’ajout est désactivé tant qu’un site n’est pas supprimé. Pour suivre plus de sites, passez à l’offre Pro (19 € HT / mois) ou Agence (79 € HT / mois) :")}{' '}
              <Link href="/app/facturation">{t("voir les offres")}</Link>.
            </p>
          ) : null}
        </section>
      )}
    </div>
  );
}
