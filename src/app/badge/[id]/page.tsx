import { getI18n } from '@/i18n/server';
import { OG_LOCALE, localizedPath } from '@/i18n/config';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/Button';
import { CopyField } from '@/components/CopyField';
import { Logo } from '@/components/Logo';
import { badgeDownloadUrls, badgeIframeSnippet, badgeImgSnippet } from '@/lib/clairmark/badge-embed';
import { getEnv } from '@/lib/clairmark/env';
import { BADGE_REFRESH_DAYS, formatAuditDate } from '@/lib/clairmark/scoring';
import { getAuditDetails } from '@/lib/clairmark/storage/repo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const { id } = await params;
  const details = await getAuditDetails(id);
  const base: Metadata = { title: t("Badge public"), robots: { index: false, follow: true } };
  if (!details || details.audit.status !== 'termine' || details.audit.score === null) return base;
  const { audit, report } = details;
  const score: number = details.audit.score;
  const date = formatAuditDate(audit.completedAt ?? audit.createdAt);
  const slug = report?.publicSlug ?? report?.id ?? audit.id;
  const title = t('Badge public de {domain} : {score}/100', { domain: audit.domain, score });
  const description = t('Badge Clairmark de {domain} : {score}/100, audité le {date}. Badge neutre et daté, il renvoie vers le rapport public complet.', { domain: audit.domain, score, date });
  const image = `/rapport/${slug}/opengraph-image`;
  return {
    ...base,
    title,
    description,
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: 'Clairmark',
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: t('Badge Clairmark de {domain} : {score}/100', { domain: audit.domain, score }) }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function BadgePage({ params }: { params: Promise<{ id: string }> }) {
  const { locale, t } = await getI18n();
  const { id } = await params;
  const details = await getAuditDetails(id);
  if (!details || details.audit.status !== 'termine' || details.audit.score === null) notFound();
  const { audit, badge, report } = details;
  const score: number = audit.score ?? 0;
  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatAuditDate(auditedAtIso);
  const stale = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
  const appUrl = getEnv().appUrl;
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const reportUrl = `${appUrl}${localizedPath(`/rapport/${reportId}`, locale)}`;
  const embedInput = { appUrl, auditId: audit.id, reportUrl, domain: audit.domain, score, date, stale, lang: locale };
  const iframeLight = badgeIframeSnippet(embedInput, 'light');
  const iframeDark = badgeIframeSnippet(embedInput, 'dark');
  const imgSvg = badgeImgSnippet(embedInput, 'light');
  const downloads = badgeDownloadUrls(appUrl, audit.id, 'light', locale);
  const embedSrc = `/badge/${audit.id}/embed`;

  return (
    <div className="cm-theme-dark" style={{ minHeight: '100vh', paddingBlock: 'clamp(24px, 5vw, 56px)' }}>
      <div className="cm-container cm-narrow cm-stack--lg cm-stack">
        <div className="cm-between">
          <Logo tone="dark" size="md" href="/" />
          <Link href={`/audit/${audit.id}`} className={buttonClass('secondary', 'sm')}>
            {t("Résultat de l’audit")}{' '}</Link>
        </div>

        <div className="cm-stack" style={{ gap: 12 }}>
          <span className="cm-eyebrow" style={{ color: 'var(--cm-lagoon)' }}>
            {t("Badge public")}{' '}</span>
          <h1 className="cm-h1" style={{ color: 'var(--cm-paper)', fontSize: 'clamp(2rem, 5vw, 2.75rem)' }}>
            {t("Le badge de")}{' '}{audit.domain}
          </h1>
          <p style={{ color: 'rgba(246, 251, 250, 0.82)', maxWidth: '62ch' }}>
            {t("Un badge neutre, daté et non modifiable : logo clairmark, score en chiffre le plus gros, domaine audité et date. Le badge est produit par Clairmark à partir de l’audit enregistré et renvoie toujours vers le rapport public.")}{' '}</p>
        </div>

        <div className="cm-stack" style={{ gap: 14 }}>
          <span className="cm-caption" style={{ color: 'var(--cm-lagoon)' }}>
            {t("Aperçu réel — fond sombre")}{' '}</span>
          <div style={{ background: 'rgba(0,0,0,0.28)', borderRadius: 16, padding: 18, overflow: 'hidden' }}>
            {/* eslint-disable-next-line jsx-a11y/iframe-has-title */}
            <iframe
              src={`${embedSrc}?theme=dark`}
              title={t('Badge Clairmark de {domain}, fond sombre', { domain: audit.domain })}
              width={560}
              height={64}
              style={{ border: 0, maxWidth: '100%', height: 64, background: 'transparent', display: 'block' }}
            />
          </div>
          <span className="cm-caption" style={{ color: 'var(--cm-lagoon)' }}>
            {t("Aperçu réel — fond clair (version intégrée sur votre site)")}{' '}</span>
          <div style={{ background: 'var(--cm-paper)', borderRadius: 16, padding: 18, overflow: 'hidden' }}>
            {/* eslint-disable-next-line jsx-a11y/iframe-has-title */}
            <iframe
              src={`${embedSrc}?theme=light`}
              title={t('Badge Clairmark de {domain}, fond clair', { domain: audit.domain })}
              width={560}
              height={64}
              style={{ border: 0, maxWidth: '100%', height: 64, background: 'transparent', display: 'block' }}
            />
          </div>
        </div>

        <div className="cm-card cm-stack" style={{ gap: 12 }}>
          <h2 className="cm-h3" style={{ color: 'var(--cm-paper)' }}>
            {t("Code à coller sur votre site")}{' '}</h2>
          <p className="cm-small" style={{ color: 'rgba(246, 251, 250, 0.78)' }}>
            {t("Le plus simple : une iframe de hauteur fixe 64 px, chargée en différé (")}<code>loading=&quot;lazy&quot;</code>{t("), avec le logo vectoriel, Inter Display et un lien vers le rapport public. Choisissez le thème clair ou sombre.")}{' '}</p>
          <CopyField label={t("Iframe — fond clair")} value={iframeLight} />
          <CopyField label={t("Iframe — fond sombre")} value={iframeDark} />
          <p className="cm-small" style={{ color: 'rgba(246, 251, 250, 0.78)' }}>
            {t("Variante image SVG (sans iframe), également liée au rapport public :")}{' '}</p>
          <CopyField label={t("Image SVG liée au rapport")} value={imgSvg} />
          <div className="cm-row">
            <a href={downloads.png} className={buttonClass('primary', 'sm')} download>
              {t("Télécharger le PNG (×2, fond transparent)")}{' '}</a>
            <a href={downloads.svg} className={buttonClass('secondary', 'sm')} download>
              {t("Télécharger le SVG")}{' '}</a>
          </div>
          <p className="cm-small" style={{ color: 'rgba(246, 251, 250, 0.7)' }}>
            {t("Le score, le domaine et la date viennent de l’audit enregistré : aucune valeur ne se règle par l’URL.")}{' '}</p>
        </div>

        <div className="cm-card cm-stack" style={{ gap: 8 }}>
          <h2 className="cm-h3" style={{ color: 'var(--cm-paper)' }}>
            {t("Les règles du badge")}{' '}</h2>
          <ul className="cm-list">
            <li className="cm-list__item" style={{ color: 'rgba(246, 251, 250, 0.86)' }}>
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>{t("Le score provient de l’audit et n’est pas modifiable côté client.")}</span>
            </li>
            <li className="cm-list__item" style={{ color: 'rgba(246, 251, 250, 0.86)' }}>
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>{t("La date d’audit est obligatoire : « Audité le")}{' '}{date} ».</span>
            </li>
            <li className="cm-list__item" style={{ color: 'rgba(246, 251, 250, 0.86)' }}>
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>{t("Après")}{' '}{BADGE_REFRESH_DAYS} {t("jours, le badge affiche « à actualiser » jusqu’au prochain audit.")}</span>
            </li>
            <li className="cm-list__item" style={{ color: 'rgba(246, 251, 250, 0.86)' }}>
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>{t("Le badge reste neutre : aucune couleur de score, le chiffre et le libellé suffisent dans le rapport.")}</span>
            </li>
          </ul>
          {badge ? (
            <p className="cm-small" style={{ color: 'rgba(246, 251, 250, 0.7)' }}>
              {t("Émis le")}{' '}<span className="cm-tnum">{formatAuditDate(badge.issuedAt)}</span> {t("· à actualiser après le")}{' '}
              <span className="cm-tnum">{formatAuditDate(badge.refreshAfter)}</span>.
            </p>
          ) : null}
        </div>

        <div className="cm-row">
          <Link href={`/rapport/${reportId}`} className={buttonClass('secondary')}>
            {t("Voir le rapport public →")}{' '}</Link>
          <Link href="/" className={buttonClass('secondary')}>
            {t("Découvrir Clairmark")}{' '}</Link>
        </div>
      </div>
    </div>
  );
}
