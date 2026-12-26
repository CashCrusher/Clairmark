import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { CopyCodeButton } from '@/components/AppForms';
import { BadgeFormatPicker } from '@/components/BadgeFormatPicker';
import { badgeIframeSnippet } from '@/lib/clairmark/badge-embed';
import { widgetSnippet } from '@/lib/clairmark/widget-embed';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { getEnv } from '@/lib/clairmark/env';
import { widgetModeForPlan } from '@/lib/clairmark/report-access';
import { BADGE_REFRESH_DAYS, formatAuditDate } from '@/lib/clairmark/scoring';
import { outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import {
  getOrgPlan,
  getSiteDetailForOrg,
  getWidgetKeyForSite,
  listSitesForOrg,
} from '@/lib/clairmark/storage/account-repo';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Widget') };
}

export default async function AppWidgetsPage({ searchParams }: { searchParams: Promise<{ site?: string }> }) {
  const { locale, t } = await getI18n();
  const auth = await getAuthContext();
  if (!auth) return null;
  const params = await searchParams;
  const [summaries, planInfo] = await Promise.all([
    listSitesForOrg(auth.organization.id),
    getOrgPlan(auth.organization.id),
  ]);
  const isPaid = planInfo.plan === 'pro' || planInfo.plan === 'agence';
  const widgetMode = widgetModeForPlan(planInfo.plan);
  const selected =
    summaries.find((s) => s.site.id === params.site) ??
    summaries.find((s) => s.latest) ??
    summaries[0] ??
    null;
  const appUrl = getEnv().appUrl;

  let widgetKey: string | null = null;
  let widgetCode = '';
  let badgeIframe = '';
  let previewAuditId: string | null = null;
  let previewDate = '';
  let previewBadge: { score: number; reportUrl: string; stale: boolean } | null = null;
  if (selected) {
    const detail = await getSiteDetailForOrg(auth.organization.id, selected.site.id);
    const latest = detail?.latest ?? null;
    if (isPaid) {
      widgetKey = await getWidgetKeyForSite(auth.organization.id, selected.site.id);
    }
    if (latest) {
      previewAuditId = latest.id;
      previewDate = formatAuditDate(latest.completedAt ?? latest.createdAt);
      const outcome = outcomeFromDetails({
        audit: latest,
        findings: detail?.findingsByAudit[latest.id] ?? [],
        report: null,
        badge: null,
      });
      if (isPaid && widgetKey) {
        widgetCode = widgetSnippet({ appUrl, widgetKey, locale, config: selected.site.widgetConfig ?? null });
      }
      if (outcome) {
        const previewReportUrl = `${appUrl}/rapport/${detail?.reportId ?? latest.id}`;
        const previewStale = Math.floor((Date.now() - new Date(latest.completedAt ?? latest.createdAt).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
        previewBadge = { score: outcome.score, reportUrl: previewReportUrl, stale: previewStale };
        badgeIframe = badgeIframeSnippet({
          appUrl,
          auditId: latest.id,
          reportUrl: previewReportUrl,
          domain: selected.site.domain,
          score: outcome.score,
          date: previewDate,
          stale: previewStale,
          lang: locale,
        });
        if (!isPaid) widgetCode = badgeIframe;
      }
    }
  }

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t('Espace client')}</span>
        <h1 className="cm-app__title">{t('Widget')}</h1>
        <p className="cm-muted" style={{ maxWidth: '64ch' }}>
          {t('Copiez le code du widget pour le site choisi, vérifiez l’aperçu du badge puis collez le code sur votre site. Le widget est gratuit ; l’offre Pro ou Agence le met à jour automatiquement à chaque audit.')}
        </p>
      </header>

      {summaries.length === 0 ? (
        <section className="cm-empty">
          <h2 className="cm-h2">{t('Aucun site pour l’instant')}</h2>
          <p className="cm-muted" style={{ maxWidth: '58ch' }}>
            {t('Ajoutez un site et lancez un premier audit : le widget et son aperçu apparaissent ici dès que l’audit est terminé.')}
          </p>
          <Link href="/app#add-site" className="cm-btn cm-btn--primary cm-btn--sm">
            {t('Ajouter un site')}
          </Link>
        </section>
      ) : (
        <>
          <nav className="cm-widget-tabs" aria-label={t('Choisir un site')}>
            {summaries.map((s) => {
              const active = selected?.site.id === s.site.id;
              return (
                <Link
                  key={s.site.id}
                  href={`/app/widgets?site=${s.site.id}`}
                  className={`cm-widget-tab${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  {s.site.domain}
                </Link>
              );
            })}
          </nav>

          {selected ? (
            <div className="cm-widget-layout">
              <section className="cm-card cm-stack" aria-labelledby="code-widget-titre" data-testid="widget-code-panel" data-widget-mode={widgetMode}>
                <div className="cm-stack" style={{ gap: 6 }}>
                  <div className="cm-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <h2 id="code-widget-titre" className="cm-h2">
                      {isPaid ? t('Widget auto-actualisé') : t('Widget statique')}
                    </h2>
                    <span className="cm-pill cm-pill--outline">{isPaid ? t('Offre payante') : t('Offre gratuite')}</span>
                  </div>
                  <p className="cm-muted">
                    {isPaid
                      ? t('Collez ce code une seule fois sur {domain} : il suit automatiquement le dernier audit terminé.', { domain: selected.site.domain })
                      : t('Version statique gratuite : le code fige le score de l’audit affiché. Relancez un audit puis remplacez le code pour actualiser.')}
                  </p>
                </div>
                {widgetCode ? (
                  <>
                    <code className="cm-code" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }} data-testid="widget-page-code">
                      {widgetCode}
                    </code>
                    <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                      <CopyCodeButton code={widgetCode} />
                      {isPaid && widgetKey ? (
                        <code className="cm-inline-code" data-testid="widget-page-key">
                          {widgetKey}
                        </code>
                      ) : null}
                    </div>
                    {!isPaid ? (
                      <div className="cm-notice" role="note">
                        {t('Le widget auto-actualisé, le plan d’action et le comparatif sont inclus dans les offres Pro et Agence.')}{' '}
                        <Link href="/app/facturation">{t('Voir les offres')}</Link>.
                      </div>
                    ) : null}
                    {isPaid && badgeIframe ? (
                      <div className="cm-stack" style={{ gap: 8 }}>
                        <h3 className="cm-h3">{t('Badge iframe (score daté)')}</h3>
                        <p className="cm-small cm-muted">
                          {t('Badge iframe lié au rapport public : largeur 560, hauteur 64 px, chargé en différé. Collez-le tel quel dans votre page.')}
                        </p>
                        <code className="cm-code" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }} data-testid="widget-page-badge-iframe">
                          {badgeIframe}
                        </code>
                        <div>
                          <CopyCodeButton code={badgeIframe} />
                        </div>
                      </div>
                    ) : null}
                    <p className="cm-small cm-muted">
                      {t('Personnalisez le thème, le format et la couleur du widget depuis la fiche du site.')}{' '}
                      <Link href={`/app/sites/${selected.site.id}#widget-titre`}>{t('Personnaliser le widget')}</Link>
                    </p>
                  </>
                ) : (
                  <p className="cm-small cm-muted">
                    {t('Le widget sera disponible dès que votre premier audit sera terminé pour ce site.')}
                  </p>
                )}
              </section>

              <section className="cm-card cm-stack" aria-labelledby="apercu-widget-titre" data-testid="widget-preview-panel">
                <div className="cm-stack" style={{ gap: 6 }}>
                  <span className="cm-eyebrow">{t('Aperçu')}</span>
                  <h2 id="apercu-widget-titre" className="cm-h2">
                    {t('Aperçu du badge sur votre site')}
                  </h2>
                  {previewAuditId ? (
                    <p className="cm-small cm-muted cm-tnum">
                      {selected.site.domain} · {previewDate}
                    </p>
                  ) : null}
                </div>
                {previewAuditId && previewBadge ? (
                  <BadgeFormatPicker
                    appUrl={appUrl}
                    auditId={previewAuditId}
                    reportUrl={previewBadge.reportUrl}
                    domain={selected.site.domain}
                    score={previewBadge.score}
                    date={previewDate}
                    stale={previewBadge.stale}
                    locale={locale}
                  />
                ) : (
                  <p className="cm-small cm-muted">{t('L’aperçu s’affiche dès qu’un audit est terminé.')}</p>
                )}
                <p className="cm-small cm-muted">
                  {t('Le badge renvoie vers le rapport public de l’audit. Il reste neutre : il affiche le score et la date, sans note commerciale.')}
                </p>
              </section>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
