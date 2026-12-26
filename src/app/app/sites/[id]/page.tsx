import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound } from 'next/navigation';
import { AuditAutoRefresh, ChecklistToggle, CopyBadgeButton, CopyCodeButton, PlanProgress, RelaunchButton } from '@/components/AppForms';
import { EvidenceList } from '@/components/EvidenceList';
import { ReportView } from '@/components/ReportView';
import { WidgetCustomizer } from '@/components/WidgetCustomizer';
import { ScoreRing } from '@/components/ScoreRing';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import type { Audit } from '@/lib/clairmark/domain';
import { getEnv } from '@/lib/clairmark/env';
import { ALL_CRITERIA_BY_ID as CRITERIA_BY_ID } from '@/lib/clairmark/grid-registry';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';
import { compareAuditFindings, scoreHistory } from '@/lib/clairmark/history';
import { badgeDownloadUrls, badgeIframeSnippet } from '@/lib/clairmark/badge-embed';
import { widgetSnippet } from '@/lib/clairmark/widget-embed';
import { BADGE_REFRESH_DAYS, effortLabel, formatAuditDate } from '@/lib/clairmark/scoring';
import { widgetModeForPlan } from '@/lib/clairmark/report-access';
import { buildLinkedInCertificationUrl } from '@/lib/clairmark/share';
import { fixForCriterion, outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { getSiteDetailForOrg, getWidgetKeyForSite, getOrgPlan } from '@/lib/clairmark/storage/account-repo';
import { renewWidgetKeyAction } from '@/lib/clairmark/server/site-actions';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Site suivi") };
}

async function HistoryChart({ points }: { points: { auditId: string; date: string; score: number }[] }) {
  const t = await getT();
  if (points.length === 0) return null;
  const width = 560;
  const height = 168;
  const padX = 36;
  const padY = 24;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const stepX = points.length > 1 ? innerW / (points.length - 1) : 0;
  const coords = points.map((p, i) => ({
    x: points.length > 1 ? padX + i * stepX : width / 2,
    y: padY + innerH * (1 - p.score / 100),
    ...p,
  }));
  const line = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  return (
    <figure className="cm-chart cm-stack" style={{ gap: 8, margin: 0 }}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Courbe des scores : ${points.map((p) => `${formatAuditDate(p.date)} ${p.score}/100`).join(', ')}`}>
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padY + innerH * (1 - tick / 100);
          return (
            <g key={tick}>
              <line x1={padX} x2={width - padX} y1={y} y2={y} className="cm-chart__grid" />
              <text x={padX - 8} y={y + 4} textAnchor="end" className="cm-chart__tick">
                {tick}
              </text>
            </g>
          );
        })}
        {coords.length > 1 ? <polyline points={line} className="cm-chart__line" fill="none" /> : null}
        {coords.map((c) => (
          <g key={c.auditId}>
            <circle cx={c.x} cy={c.y} r={5} className="cm-chart__dot" />
            <text x={c.x} y={c.y - 12} textAnchor="middle" className="cm-chart__value">
              {c.score}
            </text>
            <text x={c.x} y={height - 6} textAnchor="middle" className="cm-chart__date">
              {formatAuditDate(c.date).slice(0, 5)}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="cm-small cm-muted">
        {t("Score sur 100 à chaque audit terminé (")}{points.length} point{points.length > 1 ? 's' : ''}).
      </figcaption>
    </figure>
  );
}

function Delta({ value }: { value: number }) {
  if (value === 0) return <span className="cm-evo cm-evo--flat">= 0 pt</span>;
  const up = value > 0;
  return (
    <span className={`cm-evo cm-evo--${up ? 'up' : 'down'}`}>
      {up ? '▲ +' : '▼ −'}
      {Math.abs(value)} pt{Math.abs(value) > 1 ? 's' : ''}
    </span>
  );
}

export default async function AppSitePage({ params }: { params: Promise<{ id: string }> }) {
  const { locale, t } = await getI18n();
  const { id } = await params;
  const auth = await getAuthContext();
  if (!auth) return null;
  const detail = await getSiteDetailForOrg(auth.organization.id, id);
  if (!detail) notFound();
  const csrf = await getCsrfToken();
  const { site, audits, latest, findingsByAudit, checklist, checklistDates, reportId } = detail;
  const orgPlanInfo = await getOrgPlan(auth.organization.id);
  const isPaid = orgPlanInfo.plan === 'pro' || orgPlanInfo.plan === 'agence';
  const widgetMode = widgetModeForPlan(orgPlanInfo.plan);
  const widgetKey = isPaid ? await getWidgetKeyForSite(auth.organization.id, id) : null;
  const widgetConfig = site.widgetConfig ?? null;
  const widgetCode = widgetKey
    ? widgetSnippet({ appUrl: getEnv().appUrl, widgetKey, locale, config: widgetConfig })
    : '';
  const inProgress = audits.find((a) => a.status === 'en_attente' || a.status === 'en_cours') ?? null;
  const doneAudits = audits.filter((a) => a.status === 'termine' && a.score !== null);
  const lastError = audits.find((a) => a.status === 'erreur') ?? null;

  const outcome = latest
    ? outcomeFromDetails({ audit: latest, findings: findingsByAudit[latest.id] ?? [], report: null, badge: null })
    : null;

  const date = latest ? formatAuditDate(latest.completedAt ?? latest.createdAt) : '';
  const appUrl = getEnv().appUrl;
  const reportUrl = reportId ? `${appUrl}/rapport/${reportId}` : '';
  const badgeStale = latest
    ? Math.floor((Date.now() - new Date(latest.completedAt ?? latest.createdAt).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS
    : false;
  const badgePicker = latest && outcome && reportUrl
    ? { auditId: latest.id, reportUrl, domain: site.domain, score: outcome.score, date, stale: badgeStale }
    : null;
  const embed =
    latest && outcome
      ? badgeIframeSnippet({
          appUrl,
          auditId: latest.id,
          reportUrl,
          domain: site.domain,
          score: outcome.score,
          date,
          stale: badgeStale,
          lang: locale,
        })
      : '';
  const downloads = latest ? badgeDownloadUrls(appUrl, latest.id) : null;

  // Freins triés par impact (points récupérables), uniquement les critères de la grille en vigueur.
  const brakes = (outcome?.criteria ?? [])
    .filter((c) => c.recoverable > 0 && c.state !== 'non_verifiable' && CRITERIA_BY_ID.has(c.criterionId))
    .slice()
    .sort((a, b) => b.recoverable - a.recoverable)
    .map((c) => {
      const def = CRITERIA_BY_ID.get(c.criterionId)!;
      const pillarLabel = outcome?.subscores.find((p) => p.pillarId === def.pillarId)?.label ?? def.pillarId;
      return {
        criterionId: c.criterionId,
        label: def.label,
        pillarLabel,
        gain: c.recoverable,
        effort: def.effort,
        note: c.note,
        action: `${def.fixExample} : +${c.recoverable} point${c.recoverable > 1 ? 's' : ''}`,
        evidence: c.evidence,
      };
    });

  const checklistSet = new Set(checklist);

  // Comparaison avec l'audit précédent (uniquement critères présents dans les deux audits et dans la grille en vigueur).
  const previous = doneAudits[1] ?? null;
  const comparison = latest && previous
    ? compareAuditFindings(findingsByAudit[previous.id] ?? [], findingsByAudit[latest.id] ?? [])
    : null;
  const skippedUnknown = comparison ? comparison.skippedCriteria.filter((cid) => !CRITERIA_BY_ID.has(cid)).length : 0;

  const points = scoreHistory(audits);
  const linkedinCertUrl = latest && outcome && reportId
    ? buildLinkedInCertificationUrl({
        domain: site.domain,
        score: outcome.score,
        certUrl: `${appUrl}/rapport/${reportId}`,
        certId: latest.id,
        issuedAtIso: latest.completedAt ?? latest.createdAt,
      })
    : '';

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <nav className="cm-breadcrumb" aria-label={t("Fil d’Ariane")}>
        <Link href="/app">{t("Mes sites")}</Link>
        <span aria-hidden="true">/</span>
        <span>{site.domain}</span>
      </nav>

      <header className="cm-between" style={{ alignItems: 'flex-end' }}>
        <div className="cm-stack" style={{ gap: 6, minWidth: 0 }}>
          <span className="cm-eyebrow">{GRID_LABEL}</span>
          <h1 className="cm-app__title" style={{ overflowWrap: 'anywhere' }}>
            {site.domain}
          </h1>
          <p className="cm-small cm-muted cm-tnum" style={{ overflowWrap: 'anywhere' }}>
            {site.url} {t("· ajouté le")}{' '}{formatAuditDate(site.createdAt)}
          </p>
        </div>
        <RelaunchButton siteId={site.id} csrf={csrf} activeAuditId={inProgress?.id ?? null} size="md" />
      </header>

      {inProgress ? <AuditAutoRefresh auditId={inProgress.id} /> : null}

      {inProgress ? (
        <section className="cm-notice cm-notice--info" role="status" aria-live="polite">
          <strong>{t("Audit en cours.")}</strong> {t("La progression réelle s’affiche à côté du bouton (lecture, rendu, analyse, rapport). La page se met à jour dès qu’il se termine.")}{' '}</section>
      ) : null}
      {lastError && !inProgress && audits[0]?.id === lastError.id ? (
        <p className="cm-notice cm-notice--error" role="alert">
          {t("Le dernier audit s’est interrompu :")}{' '}{lastError.errorMessage ?? t("le site n’a pas pu être analysé.")} {t("Aucun score n’est inventé. Relancez l’audit pour réessayer.")}{' '}</p>
      ) : null}

      {latest && outcome ? (
        <>
          <section className="cm-site-hero" aria-label={t("Score global")}>
            <div className="cm-site-hero__score">
              <ScoreRing score={outcome.score} band={outcome.band} date={date} size="lg" />
            </div>
            <div className="cm-stack" style={{ gap: 16, flex: 1, minWidth: 0 }}>
              <div className="cm-site-hero__actions">
                <Link href={`/rapport/${reportId}`} className="cm-btn cm-btn--secondary cm-btn--sm">
                  {t("Voir le rapport public")}{' '}</Link>
                <CopyBadgeButton code={embed} />
                <a href={downloads?.png ?? `/badge/${latest.id}/png?download=1`} download className="cm-btn cm-btn--ghost cm-btn--sm" data-testid="download-png">
                  {t("Télécharger le PNG")}{' '}</a>
                {linkedinCertUrl ? (
                  <a href={linkedinCertUrl} target="_blank" rel="noopener noreferrer" className="cm-btn cm-btn--secondary cm-btn--sm" data-testid="linkedin-certification">
                    {t("Ajouter à mon profil LinkedIn")}{' '}</a>
                ) : null}
              </div>
              <ul className="cm-pillars" aria-label={t("Points par pilier")}>
                {outcome.subscores.map((pillar) => (
                  <li key={pillar.pillarId} className="cm-pillars__row">
                    <div className="cm-subscore__head">
                      <span className="cm-subscore__label">{t(pillar.label)}</span>
                      <span className="cm-subscore__value cm-tnum">
                        {pillar.earned} / {pillar.max}
                      </span>
                    </div>
                    <div className="cm-meter" aria-hidden="true">
                      <div className="cm-meter__bar" style={{ width: `${Math.round((pillar.earned / pillar.max) * 100)}%` }} />
                    </div>
                    {pillar.recoverable > 0 ? (
                      <span className="cm-small cm-muted">+{pillar.recoverable} pt{pillar.recoverable > 1 ? 's' : ''} {t("encore récupérables")}</span>
                    ) : (
                      <span className="cm-small cm-muted">{t("Pilier complet")}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Description détaillée : critères, constats et preuves (compte connecté) */}
          <section className="cm-stack" aria-labelledby="description-detaillee-titre" data-testid="private-report-description">
            <div className="cm-stack" style={{ gap: 6 }}>
              <span className="cm-eyebrow">{t("Description de la note")}</span>
              <h2 id="description-detaillee-titre" className="cm-h2">{t("Tous les constats et leur preuve")}{' '}</h2>
              <p className="cm-muted">
                {t("Le détail des critères de la grille, les constats et leurs preuves sont visibles avec votre compte. Les corrections et le plan d’action sont inclus dans les offres Pro et Agence.")}{' '}
              </p>
            </div>
            <ReportView
              outcome={outcome}
              fixFor={isPaid ? fixForCriterion : undefined}
              showFix={isPaid}
              showSubscores={false}
              aiAnalysis={latest.aiAnalysis}
              webSearch={latest.webSearch}
            />
          </section>

          {/* Plan d'action (offres payantes uniquement) */}
          {isPaid ? (
          <section className="cm-stack" aria-labelledby="plan-titre">
            <div className="cm-between" style={{ alignItems: 'flex-end' }}>
              <div className="cm-stack" style={{ gap: 6 }}>
                <h2 id="plan-titre" className="cm-h2">
                  {t("Plan d’action")}{' '}</h2>
                <p className="cm-muted">
                  {brakes.length} frein{brakes.length > 1 ? 's' : ''} {t("trié")}{brakes.length > 1 ? 's' : ''} {t("par impact, du plus rentable au moins rentable. Chaque action est enregistrée dès que vous la cochez.")}{' '}</p>
              </div>
              {brakes.length > 0 ? <PlanProgress initialDoneIds={checklist} total={brakes.length} /> : null}
            </div>

            {brakes.length === 0 ? (
              <p className="cm-notice cm-notice--success">
                {t("Tous les critères évaluables sont conformes sur cet audit. Rien à corriger : datez vos prochaines preuves et relancez un audit dans quelques mois.")}{' '}</p>
            ) : (
              <ol className="cm-plan">
                {brakes.map(async (brake, index) => {
  const t = await getT();
                  const done = checklistSet.has(brake.criterionId);
                  const finding = (findingsByAudit[latest.id] ?? []).find((f) => f.criterionId === brake.criterionId);
                  const max = finding?.max ?? brake.gain + (finding?.earned ?? 0);
                  const earned = finding?.earned ?? max - brake.gain;
                  return (
                    <li key={brake.criterionId} className={`cm-plan__item${done ? ' is-done' : ''}`} data-criterion={brake.criterionId}>
                      <div className="cm-plan__head">
                        <div className="cm-stack" style={{ gap: 4, minWidth: 0 }}>
                          <span className="cm-caption cm-muted">
                            {t("Priorité")}{' '}{index + 1} · {brake.pillarLabel} · {effortLabel(brake.effort)}
                          </span>
                          <h3 className="cm-h3">{t(brake.label)}</h3>
                        </div>
                        <span className="cm-pill cm-plan__impact cm-tnum">
                          {brake.gain} pt{brake.gain > 1 ? 's' : ''} {t("à gagner ·")}{' '}{earned}/{max}
                        </span>
                      </div>
                      <p className="cm-small" style={{ fontWeight: 600 }}>
                        {t(brake.note)}
                      </p>
                      <EvidenceList items={brake.evidence} />
                      <div className="cm-fix">
                        <span className="cm-fix__label">{t("Action :")}</span>
                        <span>{brake.action}</span>
                      </div>
                      <div className="cm-plan__foot">
                        <ChecklistToggle
                          auditId={latest.id}
                          criterionId={brake.criterionId}
                          csrf={csrf}
                          initialDone={done}
                          initialDoneAt={checklistDates[brake.criterionId] ?? null}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          ) : (
            <section className="cm-card cm-stack" aria-labelledby="plan-upgrade-titre" data-testid="plan-upgrade-card">
              <h2 id="plan-upgrade-titre" className="cm-h2">{t("Envie de savoir comment améliorer cette note ?")}</h2>
              <p className="cm-muted">
                {t("Le plan d’action personnalisé, les correctifs concrets et le widget auto-actualisé sont inclus dans les offres Pro et Agence.")}{' '}
              </p>
              <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <Link href="/app/facturation" className="cm-btn cm-btn--primary cm-btn--sm">{t("Voir les offres")}</Link>
              </div>
            </section>
          )}

          {/* Historique */}
          <section className="cm-stack" aria-labelledby="historique-titre">
            <div className="cm-stack" style={{ gap: 6 }}>
              <h2 id="historique-titre" className="cm-h2">
                {t("Historique des audits")}{' '}</h2>
              <p className="cm-muted">
                {t("Chaque audit est daté et conservé. La comparaison ne porte que sur les critères présents dans les deux audits et dans la grille en vigueur : aucun chiffre n’est extrapolé.")}{' '}</p>
            </div>

            {points.length > 0 ? (
              <div className="cm-card cm-card--flat">
                <HistoryChart points={points} />
              </div>
            ) : null}

            {comparison && previous ? (
              <div className="cm-compare">
                <div className="cm-between">
                  <h3 className="cm-h3">
                    {t("Dernier audit comparé au précédent")}{' '}</h3>
                  <span className="cm-small cm-muted cm-tnum">
                    {formatAuditDate(previous.completedAt ?? previous.createdAt)} → {formatAuditDate(latest.completedAt ?? latest.createdAt)}
                  </span>
                </div>
                {comparison.comparable ? (
                  <>
                    <div className="cm-table-wrap">
                      <table className="cm-table">
                        <thead>
                          <tr>
                            <th scope="col">Pilier</th>
                            <th scope="col">Avant</th>
                            <th scope="col">{t("Après")}</th>
                            <th scope="col">Variation</th>
                          </tr>
                        </thead>
                        <tbody>
                          {comparison.pillars.map((p) => (
                            <tr key={p.pillarId}>
                              <td>{t(p.label)}</td>
                              <td className="cm-tnum">{p.before} {t("pts comparés")}</td>
                              <td className="cm-tnum">{p.after} {t("pts comparés")}</td>
                              <td>
                                <Delta value={p.delta} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="cm-small cm-muted">
                      {comparison.comparedCriteria} {t("critère")}{comparison.comparedCriteria > 1 ? 's' : ''} {t("comparé")}{' '}{comparison.comparedCriteria > 1 ? 's' : ''} {t("sur les deux audits (variation totale")}{' '}{comparison.totalDelta > 0 ? '+' : ''}
                      {comparison.totalDelta} pt{Math.abs(comparison.totalDelta) > 1 ? 's' : ''}).
                      {skippedUnknown > 0
                        ? ` ${skippedUnknown} critère${skippedUnknown > 1 ? 's' : ''} de l’ancien audit n’existe${skippedUnknown > 1 ? 'nt' : ''} plus dans la grille actuelle et n’est pas comparé.`
                        : ''}
                    </p>
                  </>
                ) : (
                  <p className="cm-small cm-muted">
                    {t("Les deux audits ne partagent aucun critère de la grille actuelle : aucune comparaison chiffrée n’est possible.")}{' '}</p>
                )}
              </div>
            ) : doneAudits.length === 1 ? (
              <p className="cm-small cm-muted">{t("Premier audit terminé : la comparaison apparaîtra après la prochaine relance.")}</p>
            ) : null}

            <div className="cm-table-wrap">
              <table className="cm-table" data-testid="history-table">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Score</th>
                    <th scope="col">{t("Statut")}</th>
                    <th scope="col">{t("Grille")}</th>
                    <th scope="col">{t("Rapport")}</th>
                  </tr>
                </thead>
                <tbody>
                  {audits.map((audit: Audit) => (
                    <tr key={audit.id}>
                      <td className="cm-tnum">{formatAuditDate(audit.completedAt ?? audit.createdAt)}</td>
                      <td className="cm-tnum">{audit.score !== null ? `${audit.score}/100` : '—'}</td>
                      <td>
                        {audit.status === 'termine' && audit.band ? (
                          <span className={`cm-status cm-status--${audit.band === 'solide' ? 'ok' : audit.band === 'a-renforcer' ? 'warn' : 'crit'}`}>
                            {audit.band === 'solide' ? 'Solide' : audit.band === 'a-renforcer' ? t("À renforcer") : 'Critique'}
                          </span>
                        ) : audit.status === 'erreur' ? (
                          <span className="cm-status cm-status--err">Interrompu</span>
                        ) : (
                          <span className="cm-status cm-status--run">{t("En cours")}</span>
                        )}
                      </td>
                      <td>{audit.gridVersion}</td>
                      <td>
                        {audit.status === 'termine' ? (
                          <Link href={`/rapport/${audit.id}`}>{t("Rapport public")}</Link>
                        ) : (
                          <span className="cm-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : inProgress ? (
        <section className="cm-empty">
          <h2 className="cm-h2">{t("Premier audit en cours pour")}{' '}{site.domain}</h2>
          <p className="cm-muted">
            {t("Le score, le plan d’action et l’historique apparaîtront ici dès la fin de l’analyse. Vous pouvez quitter la page : l’audit continue côté serveur.")}{' '}</p>
        </section>
      ) : (
        <section className="cm-empty">
          <h2 className="cm-h2">{t("Aucun audit terminé pour")}{' '}{site.domain}</h2>
          <p className="cm-muted">
            {lastError
              ? t("Le dernier essai s’est interrompu. Relancez l’audit avec le bouton ci-dessus.")
              : t("Lancez le premier audit avec le bouton ci-dessus : lecture des pages, rendu mobile et bureau, analyse, rapport.")}
          </p>
        </section>
      )}

      <section className="cm-card cm-stack" aria-labelledby="widget-titre" data-testid="widget-section" data-widget-mode={widgetMode}>
        <div className="cm-stack" style={{ gap: 6 }}>
          <h2 id="widget-titre" className="cm-h2">
            {isPaid ? t("Widget auto-actualisé") : t("Widget statique")}
          </h2>
          <p className="cm-muted">
            {isPaid
              ? t("Un badge qui suit automatiquement le dernier audit terminé de ce site. Collez le code une seule fois sur votre site.")
              : t("Le widget est gratuit avec votre compte. Version statique : le score affiché reste celui de l’audit choisi. Pour l’actualiser, relancez un audit puis remplacez le code sur votre site.")}
          </p>
        </div>
        {isPaid && widgetKey ? (
          <>
            <code className="cm-code" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }} data-testid="widget-code-auto">
              {widgetCode}
            </code>
            <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <CopyCodeButton code={widgetCode} />
              <form action={renewWidgetKeyAction}>
                <input type="hidden" name="csrf" value={csrf} />
                <input type="hidden" name="siteId" value={site.id} />
                <button type="submit" className="cm-btn cm-btn--ghost cm-btn--sm">
                  {t("Renouveler la clé")}{' '}
                </button>
              </form>
            </div>
            <p className="cm-small cm-muted">
              {t("La clé actuelle est")}{' '}<code className="cm-inline-code">{widgetKey}</code>{' '}{t("Renouveler l’invalide l’ancienne.")}{' '}
            </p>
            <WidgetCustomizer mode="auto" appUrl={appUrl} locale={locale} widgetKey={widgetKey} isPaid={isPaid} siteId={site.id} csrf={csrf} initialConfig={site.widgetConfig ?? null} widgetConfig={site.widgetConfig ?? null} badge={badgePicker} />
          </>
        ) : embed ? (
          <>
            <code className="cm-code" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }} data-testid="widget-code-static">
              {embed}
            </code>
            <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <CopyCodeButton code={embed} />
              <Link href="/tarifs" className="cm-btn cm-btn--secondary cm-btn--sm">
                {t("Passer à Pro pour le widget auto-actualisé")}{' '}
              </Link>
            </div>
            <p className="cm-small cm-muted">
              {t("Widget statique : le score affiché reste celui de cet audit. Il ne se met pas à jour tout seul : relancez un audit et changez le code pour actualiser.")}{' '}
            </p>
          </>
        ) : (
          <p className="cm-small cm-muted">
            {t("Le widget sera disponible dès que votre premier audit sera terminé.")}{' '}
          </p>
        )}
      </section>

      {linkedinCertUrl ? (
        <section className="cm-card cm-stack" aria-labelledby="linkedin-titre" data-testid="linkedin-certification-section">
          <div className="cm-stack" style={{ gap: 6 }}>
            <span className="cm-eyebrow">{t("Certification LinkedIn")}</span>
            <h2 id="linkedin-titre" className="cm-h2">{t("Ajouter cet audit à votre profil LinkedIn")}{' '}</h2>
            <p className="cm-muted">
              {t("Ajoutez l’audit comme certification sur votre profil LinkedIn, avec sa date et le lien de vérification vers le rapport public.")}{' '}
            </p>
          </div>
          <div className="cm-row">
            <a href={linkedinCertUrl} target="_blank" rel="noopener noreferrer" className="cm-btn cm-btn--primary cm-btn--sm" data-testid="linkedin-certification-end">
              {t("Ajouter à mon profil LinkedIn")}{' '}
            </a>
          </div>
        </section>
      ) : null}
    </div>
  );
}
