import type { NextConfig } from 'next';

// Routes qui lancent un audit (fonction serverless avec Chromium).
// `outputFileTracingIncludes` embarque les fichiers binaires de @sparticuz/chromium
// (lus à l'exécution, donc invisibles pour le traçage statique de Next.js).
const AUDIT_ROUTES = [
  '/api/audit',
  '/api/app/sites/[id]/audits',
  '/api/admin/audits/[id]/relaunch',
  '/app',
  '/app/sites/[id]',
  '/admin/audits',
  '/admin/contestations/[id]',
];

const CHROMIUM_FILES = [
  // Binaire Chromium + polices + libs AL2023 + swiftshader (extrait par @sparticuz/chromium 158).
  './node_modules/@sparticuz/chromium/bin/chromium.br',
  './node_modules/@sparticuz/chromium/bin/fonts.tar.br',
  './node_modules/@sparticuz/chromium/bin/al2023.tar.br',
  './node_modules/@sparticuz/chromium/bin/swiftshader.tar.br',
  './node_modules/@sparticuz/chromium/build/**',
  './node_modules/@sparticuz/chromium/package.json',
  './node_modules/playwright-core/package.json',
  './node_modules/playwright-core/index.js',
  './node_modules/playwright-core/lib/**',
];

// Polices Inter Display lues à l'exécution par les images générées (next/og).
const OG_FONT_ROUTES = ['/opengraph-image', '/rapport/[id]/opengraph-image', '/badge/[id]/png'];

const outputFileTracingIncludes: Record<string, string[]> = {
  ...Object.fromEntries(AUDIT_ROUTES.map((route) => [route, CHROMIUM_FILES])),
  ...Object.fromEntries(OG_FONT_ROUTES.map((route) => [route, ['./src/fonts/og/InterDisplay-*.ttf']])),
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Navigateur d'audit : paquets chargés à l'exécution, jamais empaquetés par webpack.
  // (@sparticuz/chromium contient le binaire Chromium pour Vercel ; playwright-core le pilote.)
  serverExternalPackages: ['playwright-core', '@sparticuz/chromium'],
  outputFileTracingIncludes,
  async redirects() {
    return [
      { source: '/mentions-legales', destination: '/legal/mentions', permanent: true },
      { source: '/confidentialite', destination: '/legal/confidentialite', permanent: true },
      { source: '/reinitialiser-mot-de-passe', destination: '/mot-de-passe/nouveau', permanent: false },
    ];
  },
  async headers() {
    const base = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ];
    return [
      {
        // Script public du widget : chargeable depuis n'importe quel site client.
        source: '/widget.js',
        headers: [
          ...base,
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
        ],
      },
      {
        // Le badge intégré (/badge/[id]/embed) est une route autonome qui pose
        // elle-même ses en-têtes (frame-ancestors *, pas de X-Frame-Options, cache court).
        source: '/((?!badge/[^/]+/embed).*)',
        headers: [...base, { key: 'X-Frame-Options', value: 'SAMEORIGIN' }],
      },
    ];
  },
};

export default nextConfig;
