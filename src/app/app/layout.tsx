import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AppNav } from '@/components/AppNav';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { getI18n } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: t('Espace client'), template: `%s · ${t('Espace client Clairmark')}` },
    robots: { index: false, follow: false },
  };
}

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthContext();
  if (!auth) redirect('/connexion');
  const csrf = await getCsrfToken();
  const { t } = await getI18n();

  return (
    <div className="cm-app">
      <a className="cm-skip-link" href="#contenu-app">
        {t('Aller au contenu')}
      </a>
      <AppNav csrf={csrf} userName={auth.user.name} userEmail={auth.user.email} />
      <main id="contenu-app" className="cm-app__main">
        {children}
      </main>
    </div>
  );
}
