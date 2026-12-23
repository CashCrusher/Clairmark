'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';
import { logoutAction } from '@/lib/clairmark/server/auth-actions';

const ADMIN_NAV = [
  { href: '/admin', label: 'Tableau de bord', exact: true },
  { href: '/admin/audits', label: 'Audits', exact: false },
  { href: '/admin/sites', label: 'Sites', exact: false },
  { href: '/admin/demandes', label: 'Demandes', exact: false },
  { href: '/admin/contestations', label: 'Contestations', exact: false },
  { href: '/admin/grille', label: 'Grille', exact: false },
] as const;

export function AdminNav({ csrf, adminEmail }: { csrf: string; adminEmail: string }) {
  const pathname = usePathname();
  const isActive = (href: string, exact: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <>
      <aside className="cm-sidebar" aria-label="Navigation administration">
        <div className="cm-sidebar__brand">
          <Logo href="/admin" size="md" />
          <span className="cm-pill cm-pill--outline" style={{ marginTop: 8 }}>
            Administration
          </span>
        </div>
        <nav className="cm-sidebar__nav" aria-label="Administration">
          {ADMIN_NAV.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`cm-appnav__link${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="cm-sidebar__foot">
          <Link href="/app" className="cm-appnav__link cm-appnav__link--soft">
            <span aria-hidden="true">←</span>
            <span>Espace client</span>
          </Link>
          <p className="cm-small cm-muted" style={{ overflowWrap: 'anywhere', padding: '0 6px' }}>
            {adminEmail}
          </p>
          <form action={logoutAction}>
            <input type="hidden" name="csrf" value={csrf} />
            <button type="submit" className="cm-btn cm-btn--ghost cm-btn--sm cm-btn--block">
              Se déconnecter
            </button>
          </form>
        </div>
      </aside>

      <header className="cm-appbar">
        <Logo href="/admin" size="sm" />
        <span className="cm-pill">Administration</span>
      </header>

      <nav className="cm-admin-tabs" aria-label="Navigation administration mobile">
        {ADMIN_NAV.map((item) => {
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`cm-admin-tabs__link${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              {item.label}
            </Link>
          );
        })}
        <Link href="/app" className="cm-admin-tabs__link">
          Espace client
        </Link>
      </nav>
    </>
  );
}
