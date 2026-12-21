import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic, Plus_Jakarta_Sans } from 'next/font/google';
import { draftMode } from 'next/headers';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AnnouncementBar } from '@/components/shop/announcement-bar';
import { CartButton } from '@/components/shop/cart/cart-button';
import { CartDrawer } from '@/components/shop/cart/cart-drawer';
import { CartProvider } from '@/components/shop/cart/cart-provider';
import { ShopFooter } from '@/components/shop/footer';
import { FreeDeliveryBadge } from '@/components/shop/free-delivery/free-delivery-badge';
import { ShopHeader } from '@/components/shop/header';
import { MetaPageViews, MetaPixelNoscript } from '@/components/shop/meta-pixel';
import { UtmCapture } from '@/components/shop/utm-capture';
import { getEnv, metaPixelId, tiktokPixelId } from '@/env';
import { dirOf, routing } from '@/i18n/routing';
import { pixelLoaderScript } from '@/lib/pixel-loader';
import { cn } from '@/lib/utils';
import { getSettingsCached } from '@/server/next/storefront-data';
import '../globals.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-arabic',
  display: 'swap',
  preload: false,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: '#012755',
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'seo' });
  return {
    metadataBase: new URL(getEnv().SITE_URL),
    title: { default: t('defaultTitle'), template: '%s · IBADA' },
    description: t('defaultDescription'),
    applicationName: 'IBADA',
    openGraph: { siteName: 'IBADA', type: 'website', locale: locale === 'ar' ? 'ar_LB' : 'en_US' },
    formatDetection: { telephone: false },
    // Meta Business domain verification for ibadashop.com (IBADA business portfolio).
    other: { 'facebook-domain-verification': '3l8bb2zmi9v6x02q5wwuvqti2c1snu' },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [t, settings, draft] = await Promise.all([
    getTranslations({ locale, namespace: 'common' }),
    getSettingsCached(),
    draftMode(),
  ]);
  const pixelId = metaPixelId(getEnv());
  const loader = pixelLoaderScript({ metaId: pixelId, tiktokId: tiktokPixelId(getEnv()) });

  return (
    <html lang={locale} dir={dirOf(locale)} className={cn(jakarta.variable, plexArabic.variable, 'antialiased')}>
      <body className={cn('flex min-h-dvh flex-col bg-white text-ink', locale === 'ar' && 'font-arabic')}>
        {/* First in the page and inline, so ad clicks are counted before any of our JavaScript has loaded. */}
        {loader && <script dangerouslySetInnerHTML={{ __html: loader }} />}
        <UtmCapture />
        {pixelId && (
          <>
            <MetaPageViews />
            <MetaPixelNoscript pixelId={pixelId} />
          </>
        )}
        <NextIntlClientProvider>
          <CartProvider>
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-navy focus:px-4 focus:py-2 focus:text-white"
            >
              {t('skipToContent')}
            </a>
            {draft.isEnabled && (
              <div data-testid="preview-banner" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-navy">
                <span>{t('previewBanner')}</span>
                <a href={`/api/preview/exit?locale=${locale}`} className="underline underline-offset-2">
                  {t('exitPreview')}
                </a>
              </div>
            )}
            <AnnouncementBar locale={locale} />
            <ShopHeader locale={locale} actions={<CartButton />} />
            <main id="main" className="flex-1">
              {children}
            </main>
            <ShopFooter locale={locale} />
            <CartDrawer />
            {settings.deliveryFeeCents === 0 && <FreeDeliveryBadge />}
          </CartProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
