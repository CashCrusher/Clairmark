import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdminNav } from '@/components/AdminNav';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';

export const metadata: Metadata = {
  title: { default: 'Administration', template: '%s · Administration Clairmark' },
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

/**
 * Toutes les pages /admin sont réservées au rôle admin. Pour tout autre visiteur
 * (anonyme ou compte normal), la réponse est la page 404 standard : l'existence
 * de l'administration n'est pas révélée.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthContext();
  if (!auth || auth.user.role !== 'admin') notFound();
  const csrf = await getCsrfToken();

  return (
    <div className="cm-app cm-admin">
      <a className="cm-skip-link" href="#contenu-admin">
        Aller au contenu
      </a>
      <AdminNav csrf={csrf} adminEmail={auth.user.email} />
      <main id="contenu-admin" className="cm-app__main">
        {children}
      </main>
    </div>
  );
}
