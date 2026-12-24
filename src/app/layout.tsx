import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './vitrine.css';
import './landing.css';
import './product.css';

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

export const metadata: Metadata = {
  metadataBase: new URL(
    (process.env.CLAIRMARK_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001').replace(/\/+$/, ''),
  ),
  title: {
    default: 'Clairmark — Voyez ce qui freine la confiance, puis prouvez vos progrès.',
    template: '%s · Clairmark',
  },
  description:
    'Clairmark analyse la preuve sociale de votre site SaaS, lui donne un score sur 100, explique quoi corriger et propose un badge daté qui renvoie vers un rapport public.',
  applicationName: 'Clairmark',
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    siteName: 'Clairmark',
    title: 'Clairmark — Voyez ce qui freine la confiance, puis prouvez vos progrès.',
    description:
      'Audit de preuve sociale pour SaaS : un score sur 100, daté, avec les preuves citées et les actions concrètes à mener.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Clairmark — audit de preuve sociale' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Clairmark — Voyez ce qui freine la confiance, puis prouvez vos progrès.',
    description:
      'Audit de preuve sociale pour SaaS : un score sur 100, daté, avec les preuves citées et les actions concrètes à mener.',
    images: ['/opengraph-image'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFFFFF',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${interDisplay.variable} ${jetbrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
