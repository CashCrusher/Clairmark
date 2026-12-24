'use client';


import { useT } from '@/i18n/client';
import { LocaleSwitcher } from './LocaleSwitcher';
import { splitLocalePath } from '@/i18n/config';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';
import { logoutAction } from '@/lib/clairmark/server/auth-actions';

const NAV_ITEMS = [
  { href: '/app', label: 'Mes sites', exact: true, icon: 'sites' },
  { href: '/app/compte', label: 'Compte', exact: false, icon: 'compte' },
  { href: '/app/aide', label: 'Aide', exact: false, icon: 'aide' },
] as const;

function NavIcon({ name }: { name: 'sites' | 'compte' | 'aide' }) {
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
  if (name === 'sites') {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="7" rx="2" />
        <rect x="3" y="13" width="18" height="7" rx="2" />
        <path d="M7 7.5h2M7 16.5h2" />
      </svg>
    );
  }
  if (name === 'compte') {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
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
  const isActive = (href: string, exact: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  const initials = (userName || userEmail).trim().slice(0, 1).toUpperCase();

  return (
    <>
      <aside className="cm-sidebar" aria-label={t("Navigation de l’espace client")}>
        <div className="cm-sidebar__brand">
          <Logo href="/app" size="md" />
          <span className="cm-pill cm-pill--outline" style={{ marginTop: 8 }}>
            {t("Espace client")}{' '}</span>
        </div>
        <nav className="cm-sidebar__nav" aria-label={t("Espace client")}>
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
          <Link href="/audit" className="cm-appnav__link cm-appnav__link--soft">
            <span aria-hidden="true">+</span>
            <span>{t("Auditer un autre site")}</span>
          </Link>
          <div className="cm-sidebar__user">
            <span className="cm-avatar" aria-hidden="true">
              {initials}
            </span>
            <div style={{ minWidth: 0 }}>
              <p className="cm-small" style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                {userName || t("Compte Clairmark")}
              </p>
              <p className="cm-small cm-muted" style={{ overflowWrap: 'anywhere' }}>
                {userEmail}
              </p>
            </div>
          </div>
          <div className="cm-sidebar__locale">
            <LocaleSwitcher />
          </div>
          <form action={logoutAction}>
            <input type="hidden" name="csrf" value={csrf} />
            <button type="submit" className="cm-btn cm-btn--ghost cm-btn--sm cm-btn--block">
              {t("Se déconnecter")}{' '}</button>
          </form>
        </div>
      </aside>

      <header className="cm-appbar">
        <Logo href="/app" size="sm" />
        <div className="cm-row" style={{ gap: 8, flexWrap: 'nowrap', alignItems: 'center' }}>
          <span className="cm-pill cm-pill--outline" style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {userEmail}
          </span>
          <LocaleSwitcher />
        </div>
      </header>

      <nav className="cm-bottomnav" aria-label={t("Navigation mobile de l’espace client")}>
        {NAV_ITEMS.map((item) => {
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
