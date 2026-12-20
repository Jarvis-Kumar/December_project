declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackPageView(page: string, studioTab?: string): void {
  if (typeof window === 'undefined') return;

  const pagePath =
    page === 'studio' && studioTab
      ? `/studio/${studioTab}`
      : page === 'home'
        ? '/'
        : `/${page}`;

  const pageTitle =
    page === 'studio' && studioTab
      ? `ALGOEDIT - ${studioTab}`
      : `ALGOEDIT - ${page}`;

  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'page_view',
      page_path: pagePath,
      page_title: pageTitle,
      page_location: window.location.href,
    });

    if (typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: pagePath,
        page_title: pageTitle,
        page_location: window.location.href,
      });
    }
  } catch {
    // Never break UI navigation if analytics is blocked by an ad-blocker
  }
}
