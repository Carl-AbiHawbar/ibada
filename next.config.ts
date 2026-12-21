import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// Product photos uploaded in production are served from Supabase Storage.
const supabaseHost = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : null;

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  // Written into the build, so each deployment reads the database afresh (see src/server/next/cache.ts).
  env: { DATA_CACHE_VERSION: process.env.VERCEL_DEPLOYMENT_ID || Date.now().toString(36) },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: supabaseHost
      ? [{ protocol: 'https', hostname: supabaseHost, pathname: '/storage/v1/object/public/**' }]
      : [],
  },
  // sharp is loaded at runtime by src/server/images.ts; make sure deployments ship it.
  outputFileTracingIncludes: {
    '/admin/**': ['./node_modules/sharp/**/*', './node_modules/@img/**/*'],
  },
  experimental: {
    // Styles arrive inside the page's HTML: first-time visitors (ad clicks) on weak data see the page about twice
    // as fast, because nothing else has to download before it can show.
    inlineCss: true,
    // Room for one 5 MB photo per upload request.
    serverActions: { bodySizeLimit: '6mb' },
  },
  async headers() {
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
      { key: 'X-Frame-Options', value: 'DENY' },
      ...(process.env.APP_ENV === 'production'
        ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]
        : []),
    ];
    return [
      { source: '/:path*', headers: security },
      {
        source: '/admin/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/admin/' },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
