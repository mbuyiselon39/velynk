// =====================================================================
// VELYNK · RUNTIME SEO
// =====================================================================
// A single-page app is only crawlable if each route presents its own
// title, description, canonical and structured data. Cloudflare Pages
// serves index.html for every path (see _redirects), so the document head
// is rewritten here on each navigation.
//
// This covers crawlers that execute JavaScript and, more importantly, gives
// every page a unique, accurate title and description for the tabs, shares
// and search results. scripts/generate-sitemap.mjs runs at build time to
// produce dist/sitemap.xml from the same route registry.
// =====================================================================

import { ROUTES, canonicalUrl, SITE_ORIGIN, type RouteMeta } from './routes';

/** Create or replace a <meta> tag identified by name or property. */
function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Create or replace the canonical <link>. */
function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.rel = 'canonical';
    document.head.appendChild(el);
  }
  el.href = href;
}

/** Create or replace the page-level JSON-LD block. */
function setStructuredData(data: Record<string, unknown> | null) {
  const id = 'velynk-page-jsonld';
  const existing = document.getElementById(id);
  if (!data) {
    existing?.remove();
    return;
  }
  const script = (existing as HTMLScriptElement) ?? document.createElement('script');
  script.id = id;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  if (!existing) document.head.appendChild(script);
}

/** Build the JSON-LD payload appropriate to a route. */
function structuredDataFor(route: RouteMeta): Record<string, unknown> {
  const base = {
    '@context': 'https://schema.org',
    url: canonicalUrl(route.path),
    name: route.title,
    description: route.description,
  };

  switch (route.schema) {
    case 'SoftwareApplication':
      return {
        ...base,
        '@type': 'SoftwareApplication',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web, iOS, Android (PWA)',
        offers: [
          { '@type': 'Offer', name: 'Starter Pack', price: '0', priceCurrency: 'ZAR' },
          { '@type': 'Offer', name: 'Starter', price: '79', priceCurrency: 'ZAR' },
          { '@type': 'Offer', name: 'Pro', price: '149', priceCurrency: 'ZAR' },
          { '@type': 'Offer', name: 'Enterprise', price: '299', priceCurrency: 'ZAR' },
        ],
        publisher: { '@type': 'Organization', name: 'Vertex Stream Group', url: 'https://vertexsg.co.za/' },
      };
    case 'WebApplication':
      return {
        ...base,
        '@type': 'WebApplication',
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Any',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'ZAR' },
        isAccessibleForFree: true,
      };
    default:
      return { ...base, '@type': 'WebPage' };
  }
}

/**
 * Apply a route's metadata to the document. Safe to call on every
 * navigation; unknown paths fall back to the home route's metadata so a
 * 404-ish URL still has a sensible title.
 */
export function applyRouteMeta(path: string): void {
  const normalised = path === '/' ? '/' : path.replace(/\/+$/, '');
  const route = ROUTES.find((r) => r.path === normalised) ?? ROUTES[0];

  document.title = route.title;
  setMeta('name', 'description', route.description);
  setMeta('property', 'og:title', route.title);
  setMeta('property', 'og:description', route.description);
  setMeta('property', 'og:url', canonicalUrl(route.path));
  setMeta('property', 'og:type', 'website');
  setMeta('name', 'twitter:title', route.title);
  setMeta('name', 'twitter:description', route.description);
  setCanonical(canonicalUrl(route.path));
  setStructuredData(structuredDataFor(route));

  // Tell the browser where this page sits relative to the site root.
  let breadcrumb = document.head.querySelector<HTMLLinkElement>('link[rel="home"]');
  if (!breadcrumb) {
    breadcrumb = document.createElement('link');
    breadcrumb.rel = 'home';
    document.head.appendChild(breadcrumb);
  }
  breadcrumb.href = SITE_ORIGIN;
}

/**
 * Push a navigation without a full page reload, then update the head.
 * Falls back to a normal navigation if the History API is unavailable.
 */
export function navigate(path: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.history.pushState({ velPath: path }, '', path);
    applyRouteMeta(path);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  } catch {
    window.location.assign(path);
  }
}
