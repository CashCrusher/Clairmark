'use client';

import { useT } from '@/i18n/client';
import { splitLocalePath } from '@/i18n/config';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';
import { logoutAction } from '@/lib/clairmark/server/auth-actions';

type NavIconName = 'home' | 'audits' | 'sites' | 'widget' | 'billing' | 'settings' | 'aide';

const NAV_ITEMS: { href: string; label: string; exact: boolean; icon: NavIconName }[] = [
  { href: '/app', label: 'Vue d’ensemble', exact: true, icon: 'home' },
  { href: '/app/audits', label: 'Audits', exact: false, icon: 'audits' },
  { href: '/app/sites', label: 'Sites', exact: false, icon: 'sites' },
  { href: '/app/widgets', label: 'Widget', exact: false, icon: 'widget' },
  { href: '/app/facturation', label: 'Abonnement', exact: false, icon: 'billing' },
  { href: '/app/parametres', label: 'Paramètres', exact: false, icon: 'settings' },
  { href: '/app/aide', label: 'Aide', exact: false, icon: 'aide' },
];

/** Onglets de la barre mobile (les autres pages restent accessibles depuis la barre du haut et l’accueil). */
const MOBILE_HREFS = ['/app', '/app/audits', '/app/widgets', '/app/facturation', '/app/parametres'];

function NavIcon({ name }: { name: NavIconName }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };
  if (name === 'home') {
    return (
      <svg {...common}>
        <path d="M4 11.5 12 4l8 7.5" />
        <path d="M6 10v10h12V10" />
      </svg>
    );
  }
  if (name === 'audits') {
    return (
      <svg {...common}>
        <path d="M8 4h8l3 3v13H5V4z" />
        <path d="M9 12h6M9 16h4" />
      </svg>
    );
  }
  if (name === 'sites') {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="7" rx="2" />
        <rect x="3" y="13" width="18" height="7" rx="2" />
        <path d="M7 7.5h2M7 16.5h2" />
      </svg>
    );
  }
  if (name === 'widget') {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M3 9h18M8 14h8" />
      </svg>
    );
  }
  if (name === 'billing') {
    return (
      <svg {...common}>
        <rect x="2.5" y="5" width="19" height="14" rx="2" />
        <path d="M2.5 10h19M6 15h4" />
      </svg>
    );
  }
  if (name === 'settings') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4.4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4.4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.6 2.6 0 1 1 3.8 2.3c-.9.5-1.3 1.1-1.3 2.2M12 17.2v.1" />
    </svg>
  );
}

export function AppNav({ csrf, userName, userEmail }: { csrf: string; userName: string; userEmail: string }) {
  const t = useT();
  const pathname = splitLocalePath(usePathname() || '/').path;
  const isActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    // « Sites » ne doit pas s’allumer sur /app/sites/[id] uniquement ? Il couvre aussi les fiches site.
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  const initials = (userName || userEmail).trim().slice(0, 1).toUpperCase();
  const mobileItems = NAV_ITEMS.filter((item) => MOBILE_HREFS.includes(item.href));

  return (
    <>
      <aside className="cm-sidebar" aria-label={t('Navigation de l’espace client')}>
        <div className="cm-sidebar__brand">
          <Logo href="/app" size="md" />
          <span className="cm-pill cm-pill--outline" style={{ marginTop: 8 }}>
            {t('Espace client')}
          </span>
        </div>
        <nav className="cm-sidebar__nav" aria-label={t('Espace client')}>
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`cm-appnav__link${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <NavIcon name={item.icon} />
                <span>{t(item.label)}</span>
              </Link>
            );
          })}
        </nav>
        <div className="cm-sidebar__foot">
          <Link href="/" className="cm-appnav__link cm-appnav__link--soft">
            <span aria-hidden="true">←</span>
            <span>{t('Voir le site public')}</span>
          </Link>
          <Link href="/app/parametres" className="cm-sidebar__user cm-sidebar__user--link">
            <span className="cm-avatar" aria-hidden="true">
              {initials}
            </span>
            <div style={{ minWidth: 0 }}>
              <p className="cm-small" style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                {userName || t('Compte Clairmark')}
              </p>
              <p className="cm-small cm-muted" style={{ overflowWrap: 'anywhere' }}>
                {userEmail}
              </p>
            </div>
          </Link>
          <form action={logoutAction}>
            <input type="hidden" name="csrf" value={csrf} />
            <button type="submit" className="cm-btn cm-btn--ghost cm-btn--sm cm-btn--block">
              {t('Se déconnecter')}
            </button>
          </form>
        </div>
      </aside>

      <header className="cm-appbar">
        <Logo href="/app" size="sm" />
        <div className="cm-row" style={{ gap: 8, flexWrap: 'nowrap', alignItems: 'center', minWidth: 0 }}>
          <Link href="/" className="cm-btn cm-btn--ghost cm-btn--sm cm-appbar__public">
            {t('Site public')}
          </Link>
          <Link
            href="/app/parametres"
            className="cm-appbar__account"
            aria-label={t('Mon compte et les paramètres')}
            title={userEmail}
          >
            <span className="cm-avatar" aria-hidden="true">
              {initials}
            </span>
          </Link>
        </div>
      </header>

      <nav className="cm-bottomnav" aria-label={t('Navigation mobile de l’espace client')}>
        {mobileItems.map((item) => {
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`cm-bottomnav__link${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <NavIcon name={item.icon} />
              <span>{t(item.label)}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
