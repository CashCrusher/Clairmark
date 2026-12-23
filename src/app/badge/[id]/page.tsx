import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { ScoreBadge } from '@/components/ScoreBadge';
import { badgeSvgWidth } from '@/lib/clairmark/badge-svg';
import { getEnv } from '@/lib/clairmark/env';
import { BADGE_REFRESH_DAYS, bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { getAuditDetails } from '@/lib/clairmark/storage/repo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const details = await getAuditDetails(id);
  const base: Metadata = { title: 'Badge public', robots: { index: false, follow: false } };
  if (!details || details.audit.status !== 'termine' || details.audit.score === null) return base;
  const { audit, report } = details;
  const score: number = details.audit.score;
  const band = bandForScore(score);
  const date = formatAuditDate(audit.completedAt ?? audit.createdAt);
  const slug = report?.publicSlug ?? report?.id ?? audit.id;
  const title = `Badge public de ${audit.domain} : ${score}/100 · ${band.label}`;
  const description = `Badge Clairmark de ${audit.domain} : ${score}/100, audité le ${date}. Badge neutre et daté, il renvoie vers le rapport public complet.`;
  const image = `/rapport/${slug}/opengraph-image`;
  return {
    ...base,
    title,
    description,
    openGraph: {
      type: 'website',
      locale: 'fr_FR',
      siteName: 'Clairmark',
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: `Badge Clairmark de ${audit.domain} : ${score}/100` }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function BadgePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const details = await getAuditDetails(id);
  const score = details?.audit.score ?? null;
  if (!details || details.audit.status !== 'termine' || score === null) notFound();
  const { audit, badge, report } = details;
  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatAuditDate(auditedAtIso);
  const stale = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
  const appUrl = getEnv().appUrl;
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const reportUrl = `${appUrl}/rapport/${reportId}`;
  const svgUrl = `${appUrl}/badge/${audit.id}/svg`;
  const width = badgeSvgWidth({ score, date, stale });
  const embed = `<a href="${reportUrl}"><img src="${svgUrl}" alt="Badge Clairmark — ${score}/100, audité le ${date}" width="${width}" height="58"></a>`;

  return (
    <div className="cm-theme-dark" style={{ minHeight: '100vh', paddingBlock: 'clamp(24px, 5vw, 56px)' }}>
      <div className="cm-container cm-narrow cm-stack--lg cm-stack">
        <div className="cm-between">
          <Logo tone="dark" size="md" href="/" />
          <Link href={`/audit/${audit.id}`} className={buttonClass('secondary', 'sm')}>
            Résultat de l’audit
          </Link>
        </div>

        <div className="cm-stack" style={{ gap: 12 }}>
          <span className="cm-eyebrow" style={{ color: 'var(--cm-lagoon)' }}>
            Badge public
          </span>
          <h1 className="cm-h1" style={{ color: 'var(--cm-paper)', fontSize: 'clamp(2rem, 5vw, 2.75rem)' }}>
            Le badge de {audit.domain}
          </h1>
          <p style={{ color: 'rgba(246, 251, 250, 0.82)', maxWidth: '62ch' }}>
            Un badge neutre, daté et non modifiable. Le score est le chiffre le plus gros, la date d’audit est toujours visible, et
            le badge renvoie vers le rapport public.
          </p>
        </div>

        <div className="cm-stack" style={{ gap: 14 }}>
          <span className="cm-caption" style={{ color: 'var(--cm-lagoon)' }}>
            Aperçu sur fond sombre
          </span>
          <ScoreBadge score={score} date={date} stale={stale} variant="dark" />
          <span className="cm-caption" style={{ color: 'var(--cm-lagoon)' }}>
            Aperçu sur fond clair (version intégrée sur votre site)
          </span>
          <div style={{ background: 'var(--cm-paper)', borderRadius: 16, padding: 20, display: 'flex', justifyContent: 'center' }}>
            <ScoreBadge score={score} date={date} stale={stale} href={`/rapport/${reportId}`} />
          </div>
        </div>

        <div className="cm-card cm-stack" style={{ gap: 10 }}>
          <h2 className="cm-h3" style={{ color: 'var(--cm-paper)' }}>
            Intégrer le badge sur votre site
          </h2>
          <p className="cm-small" style={{ color: 'rgba(246, 251, 250, 0.78)' }}>
            Copiez ce code dans le pied de page de votre site. L’image est servie en SVG par Clairmark et pointe vers le rapport
            public.
          </p>
          <code className="cm-code" style={{ background: 'rgba(0, 0, 0, 0.32)', whiteSpace: 'normal', wordBreak: 'break-all' }}>
            {embed}
          </code>
          <p className="cm-small" style={{ color: 'rgba(246, 251, 250, 0.78)' }}>
            Lien de l’image : <span className="cm-tnum" style={{ wordBreak: 'break-all' }}>{svgUrl}</span>
          </p>
        </div>

        <div className="cm-card cm-stack" style={{ gap: 8 }}>
          <h2 className="cm-h3" style={{ color: 'var(--cm-paper)' }}>
            Les règles du badge
          </h2>
          <ul className="cm-list">
            <li className="cm-list__item" style={{ color: 'rgba(246, 251, 250, 0.86)' }}>
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>Le score provient de l’audit et n’est pas modifiable côté client.</span>
            </li>
            <li className="cm-list__item" style={{ color: 'rgba(246, 251, 250, 0.86)' }}>
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>La date d’audit est obligatoire : « Audité le {date} ».</span>
            </li>
            <li className="cm-list__item" style={{ color: 'rgba(246, 251, 250, 0.86)' }}>
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>
                Après {BADGE_REFRESH_DAYS} jours, le badge affiche « à actualiser » jusqu’au prochain audit.
              </span>
            </li>
            <li className="cm-list__item" style={{ color: 'rgba(246, 251, 250, 0.86)' }}>
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>Le badge reste neutre : aucune couleur de score, le chiffre et le libellé suffisent dans le rapport.</span>
            </li>
          </ul>
          {badge ? (
            <p className="cm-small" style={{ color: 'rgba(246, 251, 250, 0.7)' }}>
              Émis le <span className="cm-tnum">{formatAuditDate(badge.issuedAt)}</span> · à actualiser après le{' '}
              <span className="cm-tnum">{formatAuditDate(badge.refreshAfter)}</span>.
            </p>
          ) : null}
        </div>

        <div className="cm-row">
          <Link href={`/rapport/${reportId}`} className={buttonClass('secondary')}>
            Voir le rapport public →
          </Link>
          <Link href="/" className={buttonClass('secondary')}>
            Découvrir Clairmark
          </Link>
        </div>
      </div>
    </div>
  );
}
