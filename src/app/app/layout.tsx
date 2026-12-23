import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AppNav } from '@/components/AppNav';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';

export const metadata: Metadata = {
  title: { default: 'Espace client', template: '%s · Espace client Clairmark' },
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthContext();
  if (!auth) redirect('/connexion');
  const csrf = await getCsrfToken();

  return (
    <div className="cm-app">
      <a className="cm-skip-link" href="#contenu-app">
        Aller au contenu
      </a>
      <AppNav csrf={csrf} userName={auth.user.name} userEmail={auth.user.email} />
      <main id="contenu-app" className="cm-app__main">
        {children}
      </main>
    </div>
  );
}
