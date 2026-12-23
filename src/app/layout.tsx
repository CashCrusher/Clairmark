import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const inter = localFont({
  src: [{ path: '../fonts/InterVariable.woff2', weight: '100 900', style: 'normal' }],
  variable: '--font-inter',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

const interDisplay = localFont({
  src: [
    { path: '../fonts/InterDisplay-SemiBold.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/InterDisplay-Bold.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-display',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

export const metadata: Metadata = {
  title: {
    default: 'Clairmark — Voyez ce qui freine la confiance, puis prouvez vos progrès.',
    template: '%s · Clairmark',
  },
  description:
    'Clairmark analyse la preuve sociale de votre site SaaS, lui donne un score sur 100, explique quoi corriger et propose un badge daté qui renvoie vers un rapport public.',
  applicationName: 'Clairmark',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#F6FBFA',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${interDisplay.variable}`}>
      <body>{children}</body>
    </html>
  );
}
