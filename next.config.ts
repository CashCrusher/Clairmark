import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Navigateur d'audit : paquets chargés à l'exécution, jamais empaquetés par webpack.
  // (@sparticuz/chromium contient le binaire Chromium pour Vercel ; playwright-core le pilote.)
  serverExternalPackages: ['playwright-core', '@sparticuz/chromium'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};

export default nextConfig;
