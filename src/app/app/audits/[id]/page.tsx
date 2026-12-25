import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound } from 'next/navigation';
import { AuditAutoRefresh, ChecklistToggle, CopyBadgeButton, CopyCodeButton, PlanProgress } from '@/components/AppForms';
import { EvidenceList } from '@/components/EvidenceList';
import { PricingCards } from '@/components/PricingCards';
import { ScoreRing } from '@/components/ScoreRing';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { badgeDownloadUrls, badgeIframeSnippet } from '@/lib/clairmark/badge-embed';
import { getEnv } from '@/lib/clairmark/env';
import { ALL_CRITERIA_BY_ID as CRITERIA_BY_ID } from '@/lib/clairmark/grid-registry';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';
import { widgetModeForPlan } from '@/lib/clairmark/report-access';
import { effortLabel, formatAuditDate } from '@/lib/clairmark/scoring';
import { outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import {
  findAuditForOrg,
  getOrgPlan,
  getSiteDetailForOrg,
  getWidgetKeyForSite,
} from '@/lib/clairmark/storage/account-repo';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Détail de l’audit') };
}

export default async function AppAuditDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { locale, t } = await getI18n();
  const { id } = await params;
  const auth = await getAuthContext();
  if (!auth) return null;
  const found = await findAuditForOrg(auth.organization.id, id);
  if (!found) notFound();
  const { audit, site, report } = found;
  const [detail, planInfo, csrf] = await Promise.all([
    getSiteDetailForOrg(auth.organization.id, site.id),
    getOrgPlan(auth.organization.id),
    getCsrfToken(),
  ]);
  const isPaid = planInfo.plan === 'pro' || planInfo.plan === 'agence';
  const widgetMode = widgetModeForPlan(planInfo.plan);
  const widgetKey = isPaid ? await getWidgetKeyForSite(auth.organization.id, site.id) : null;
  const widgetConfig = site.widgetConfig ?? null;
  const appUrl = getEnv().appUrl;
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const reportUrl = `${appUrl}/rapport/${reportId}`;
  const date = formatAuditDate(audit.completedAt ?? audit.createdAt);
  const inProgress = audit.status === 'en_attente' || audit.status === 'en_cours';
  const isLatest = detail?.latest?.id === audit.id;

  const outcome =
    audit.status === 'termine'
      ? outcomeFromDetails({
          audit,
          findings: detail?.findingsByAudit[audit.id] ?? [],
          report: null,
          badge: null,
        })
      : null;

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
  const checklistSet = new Set(isLatest ? detail?.checklist ?? [] : []);
  const checklistDates = isLatest ? detail?.checklistDates ?? {} : {};

  const embed = outcome
    ? badgeIframeSnippet({ appUrl, auditId: audit.id, reportUrl, domain: site.domain, score: outcome.score, date, lang: locale })
    : '';
  const widgetCode =
    isPaid && widgetKey
      ? `<script src="${appUrl}/widget.js" data-site="${widgetKey}" data-lang="${locale}" data-theme="${widgetConfig?.theme ?? 'auto'}" data-format="${widgetConfig?.format ?? 'compact'}" data-style="${widgetConfig?.style ?? 'rounded'}" data-color="${widgetConfig?.color ?? '#0E8C87'}" data-bg="${widgetConfig?.background ?? 'transparent'}" data-transparent="${widgetConfig?.transparent ? '1' : '0'}" async></script>`
      : embed;
  const downloads = badgeDownloadUrls(appUrl, audit.id);
  const certificateUrl = `/rapport/${reportId}/certificat`;
  const embedUrl = `${appUrl}/badge/${audit.id}/embed`;
  const subscores = outcome?.subscores ?? audit.subscores;

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack" data-testid="audit-detail">
      <nav className="cm-breadcrumb" aria-label={t('Fil d’Ariane')}>
        <Link href="/app">{t('Vue d’ensemble')}</Link>
        <span aria-hidden="true">/</span>
        <Link href="/app/audits">{t('Audits')}</Link>
        <span aria-hidden="true">/</span>
        <span>{site.domain} · {date}</span>
      </nav>

      <header className="cm-between" style={{ alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div className="cm-stack" style={{ gap: 6, minWidth: 0 }}>
          <span className="cm-eyebrow">{GRID_LABEL} · {audit.gridVersion}</span>
          <h1 className="cm-app__title" style={{ overflowWrap: 'anywhere' }}>
            {site.domain}
          </h1>
          <p className="cm-small cm-muted cm-tnum">
            {t('Audit du')} {date} · {audit.url}
          </p>
        </div>
        <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Link href={`/app/sites/${site.id}`} className="cm-btn cm-btn--ghost cm-btn--sm">
            {t('Fiche du site')}
          </Link>
          {audit.status === 'termine' ? (
            <Link href={`/rapport/${reportId}`} className="cm-btn cm-btn--secondary cm-btn--sm">
              {t('Rapport public')}
            </Link>
          ) : null}
        </div>
      </header>

      {inProgress ? (
        <>
          <AuditAutoRefresh auditId={audit.id} />
          <section className="cm-notice cm-notice--info" role="status" aria-live="polite">
            <strong>{t('Audit en cours.')}</strong> {t('La progression réelle s’affiche sur la fiche du site. Cette page se met à jour dès qu’il se termine.')}
          </section>
        </>
      ) : null}

      {audit.status === 'erreur' ? (
        <section className="cm-notice cm-notice--error" role="alert">
          <strong>{t('Audit interrompu.')}</strong> {audit.errorMessage ?? t('Le site n’a pas pu être analysé.')} {t('Aucun score n’est inventé. Relancez l’audit depuis la fiche du site.')}
        </section>
      ) : null}

      {outcome && audit.status === 'termine' ? (
        <>
          <section className="cm-site-hero" aria-label={t('Score global')}>
            <div className="cm-site-hero__score">
              <ScoreRing score={outcome.score} band={outcome.band} date={date} size="lg" />
            </div>
            <div className="cm-stack" style={{ gap: 16, flex: 1, minWidth: 0 }}>
              <p className="cm-muted" style={{ maxWidth: '60ch' }}>
                {t('Score et piliers de cet audit. Le plan d’action, le widget et le badge ci-dessous sont rattachés à cet audit daté.')}
              </p>
              <ul className="cm-pillars" aria-label={t('Points par pilier')}>
                {subscores.map((pillar) => (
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
                      <span className="cm-small cm-muted">+{pillar.recoverable} pt{pillar.recoverable > 1 ? 's' : ''} {t('encore récupérables')}</span>
                    ) : (
                      <span className="cm-small cm-muted">{t('Pilier complet')}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Plan d'action */}
          {isPaid ? (
            <section className="cm-stack" aria-labelledby="plan-titre">
              <div className="cm-between" style={{ alignItems: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
                <div className="cm-stack" style={{ gap: 6 }}>
                  <h2 id="plan-titre" className="cm-h2">
                    {t('Plan d’action')}
                  </h2>
                  <p className="cm-muted">
                    {brakes.length} frein{brakes.length > 1 ? 's' : ''} {t('trié')}{brakes.length > 1 ? 's' : ''} {t('par impact, du plus rentable au moins rentable. Chaque action est enregistrée dès que vous la cochez.')}
                  </p>
                  {!isLatest ? (
                    <p className="cm-small cm-muted">
                      {t('Cet audit n’est pas le dernier du site : les cases se cochent sur le dernier audit.')}{' '}
                      {detail?.latest ? <Link href={`/app/audits/${detail.latest.id}`}>{t('Ouvrir le dernier audit')}</Link> : null}
                    </p>
                  ) : null}
                </div>
                {brakes.length > 0 && isLatest ? <PlanProgress initialDoneIds={detail?.checklist ?? []} total={brakes.length} /> : null}
              </div>
              {brakes.length === 0 ? (
                <p className="cm-notice cm-notice--success">
                  {t('Tous les critères évaluables sont conformes sur cet audit. Rien à corriger : datez vos prochaines preuves et relancez un audit dans quelques mois.')}
                </p>
              ) : (
                <ol className="cm-plan">
                  {brakes.map((brake, index) => {
                    const done = checklistSet.has(brake.criterionId);
                    const finding = (detail?.findingsByAudit[audit.id] ?? []).find((f) => f.criterionId === brake.criterionId);
                    const max = finding?.max ?? brake.gain + (finding?.earned ?? 0);
                    const earned = finding?.earned ?? max - brake.gain;
                    return (
                      <li key={brake.criterionId} className={`cm-plan__item${done ? ' is-done' : ''}`} data-criterion={brake.criterionId}>
                        <div className="cm-plan__head">
                          <div className="cm-stack" style={{ gap: 4, minWidth: 0 }}>
                            <span className="cm-caption cm-muted">
                              {t('Priorité')} {index + 1} · {t(brake.pillarLabel)} · {effortLabel(brake.effort)}
                            </span>
                            <h3 className="cm-h3">{t(brake.label)}</h3>
                          </div>
                          <span className="cm-pill cm-plan__impact cm-tnum">
                            {brake.gain} pt{brake.gain > 1 ? 's' : ''} {t('à gagner ·')} {earned}/{max}
                          </span>
                        </div>
                        <p className="cm-small" style={{ fontWeight: 600 }}>
                          {t(brake.note)}
                        </p>
                        <EvidenceList items={brake.evidence} />
                        <div className="cm-fix">
                          <span className="cm-fix__label">{t('Action :')}</span>
                          <span>{brake.action}</span>
                        </div>
                        {isLatest ? (
                          <div className="cm-plan__foot">
                            <ChecklistToggle
                              auditId={audit.id}
                              criterionId={brake.criterionId}
                              csrf={csrf}
                              initialDone={done}
                              initialDoneAt={checklistDates[brake.criterionId] ?? null}
                            />
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          ) : (
            <PricingCards context="dashboard" currentPlan={planInfo.plan} />
          )}

          {/* Widget */}
          <section className="cm-card cm-stack" aria-labelledby="widget-titre" data-testid="audit-widget-section" data-widget-mode={widgetMode}>
            <div className="cm-between" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
              <div className="cm-stack" style={{ gap: 6 }}>
                <h2 id="widget-titre" className="cm-h2">
                  {isPaid ? t('Widget auto-actualisé') : t('Widget statique')}
                </h2>
                <p className="cm-muted">
                  {isPaid
                    ? t('Un badge qui suit automatiquement le dernier audit terminé de ce site. Collez le code une seule fois sur votre site.')
                    : t('Version statique gratuite : le score affiché reste celui de cet audit. Pour l’actualiser, relancez un audit puis remplacez le code sur votre site.')}
                </p>
              </div>
              <Link href={`/app/widgets?site=${site.id}`} className="cm-btn cm-btn--ghost cm-btn--sm">
                {t('Page widget')} →
              </Link>
            </div>
            {widgetCode ? (
              <>
                <code className="cm-code" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }} data-testid={isPaid && widgetKey ? 'audit-widget-code-auto' : 'audit-widget-code-static'}>
                  {widgetCode}
                </code>
                <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <CopyCodeButton code={widgetCode} />
                  {!isPaid ? (
                    <Link href="/app/facturation" className="cm-btn cm-btn--secondary cm-btn--sm">
                      {t('Passer à Pro pour le widget auto-actualisé')}
                    </Link>
                  ) : null}
                </div>
                <div className="cm-stack" style={{ gap: 6 }}>
                  <span className="cm-caption cm-muted">{t('Aperçu du badge')}</span>
                  <iframe
                    src={embedUrl}
                    title={t('Aperçu du badge Clairmark')}
                    className="cm-widget-frame"
                    loading="lazy"
                    sandbox="allow-scripts allow-same-origin allow-popups"
                  />
                </div>
              </>
            ) : (
              <p className="cm-small cm-muted">{t('Le widget sera disponible dès qu’un audit sera terminé pour ce site.')}</p>
            )}
          </section>

          {/* Certificat, badge et partage */}
          <section className="cm-card cm-stack" aria-labelledby="certificat-titre" data-testid="audit-certificate-card">
            <div className="cm-stack" style={{ gap: 6 }}>
              <span className="cm-eyebrow">{t('Certificat et badge')}</span>
              <h2 id="certificat-titre" className="cm-h2">
                {t('Prouvez ce score sur votre site et votre profil')}
              </h2>
              <p className="cm-muted">
                {t('Le certificat reprend le score, la date et le lien de vérification vers le rapport public. Le badge PNG ou iframe reste valable tant que l’audit est le dernier terminé.')}
              </p>
            </div>
            <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <a href={certificateUrl} target="_blank" rel="noopener noreferrer" className="cm-btn cm-btn--secondary cm-btn--sm" data-testid="audit-certificate-link">
                {t('Voir le certificat')}
              </a>
              <a href={downloads.png ?? `/badge/${audit.id}/png?download=1`} download className="cm-btn cm-btn--ghost cm-btn--sm" data-testid="audit-download-png">
                {t('Télécharger le badge PNG')}
              </a>
              {embed ? <CopyBadgeButton code={embed} /> : null}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
