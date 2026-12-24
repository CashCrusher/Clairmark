import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './vitrine.css';
import './landing.css';
import './product.css';
import './i18n.css';
import { getLocale, getT } from '@/i18n/server';
import { OG_LOCALE, dirFor, HTML_LANG } from '@/i18n/config';
import { I18nProvider } from '@/i18n/client';

const inter = localFont({
  src: [{ path: '../fonts/InterVariable.woff2', weight: '100 900', style: 'normal' }],
  variable: '--font-inter',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

const interDisplay = localFont({
  src: [
    { path: '../fonts/InterDisplay-Medium.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/InterDisplay-SemiBold.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/InterDisplay-Bold.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-display',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

// JetBrains Mono : uniquement pour les données chiffrées (scores, points, dates).
const jetbrainsMono = localFont({
  src: [
    { path: '../fonts/JetBrainsMono-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/JetBrainsMono-Medium.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-mono',
  display: 'swap',
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
});

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getT(locale);
  const base = (
    process.env.CLAIRMARK_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3001'
  ).replace(/\/+$/, '');
  const defaultTitle = t('Clairmark — Voyez ce qui freine la confiance, puis prouvez vos progrès.');
  const description = t(
    'Clairmark analyse la preuve sociale de votre site SaaS, lui donne un score sur 100, explique quoi corriger et propose un badge daté qui renvoie vers un rapport public.',
  );
  const ogDescription = t(
    'Audit de preuve sociale pour SaaS : un score sur 100, daté, avec les preuves citées et les actions concrètes à mener.',
  );
  const imageAlt = t('Clairmark — audit de preuve sociale');
  const ogImage = locale === 'en' ? '/opengraph-image' : `/${locale}/opengraph-image`;
  return {
    metadataBase: new URL(base),
    title: {
      default: defaultTitle,
      template: '%s · Clairmark',
    },
    description,
    applicationName: 'Clairmark',
    alternates: {
      canonical: locale === 'en' ? '/' : `/${locale}`,
      languages: {
        en: '/',
        fr: '/fr',
        he: '/he',
        'x-default': '/',
      },
    },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: 'Clairmark',
      title: defaultTitle,
      description: ogDescription,
      images: [{ url: ogImage, width: 1200, height: 630, alt: imageAlt }],
    },
    twitter: {
      card: 'summary_large_image',
      title: defaultTitle,
      description: ogDescription,
      images: [ogImage],
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFFFFF',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html
      lang={HTML_LANG[locale]}
      dir={dirFor(locale)}
      className={`${inter.variable} ${interDisplay.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <I18nProvider locale={locale}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
