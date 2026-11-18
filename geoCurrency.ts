// =====================================================================
// VELYNK · GEO-BASED CURRENCY AUTO-DETECTION
// =====================================================================
// Auto-detects the user's local currency using a layered strategy:
//
//   1. IP-geolocation (ipapi.co - free tier, no API key required, ~1000
//      req/day/IP). Returns the ISO country + currency code.
//   2. Browser Intl API fallback: derives currency from
//      `Intl.Locale`/`Intl.NumberFormat` metadata when the network call
//      fails or is blocked (e.g., strict tracking-protection browsers).
//   3. Hard fallback: USD.
//
// The resolved code is cached in localStorage so we don't hit the
// network on every page load. Users can override the auto-detected
// currency at any time via Settings > Business Profile > Currency;
// once they do, we respect that choice and never overwrite it.
// =====================================================================

// Detection reads the same registry the picker offers, so a currency can never
// be detectable but unpickable (or the reverse).
import { SUPPORTED_CURRENCY_CODES as SUPPORTED_CODES, DEFAULT_CURRENCY } from './currencies.ts';

const CACHE_KEY = 'velynk_detected_currency';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const OVERRIDE_KEY = 'velynk_currency_user_set';

// Country -> currency ISO4217 map, used by both the Intl and IP fallback paths.
// Every code here is in the registry; a country that is absent falls through to
// the next detection strategy rather than guessing a currency.
const COUNTRY_TO_CURRENCY: Record<string, string> = {
  US: 'USD', EC: 'USD', SV: 'USD', PA: 'USD',
  CA: 'CAD',
  GB: 'GBP', UK: 'GBP',
  AU: 'AUD', KI: 'AUD', NR: 'AUD', TV: 'AUD',
  NZ: 'NZD',
  JP: 'JPY',
  CH: 'CHF', LI: 'CHF',
  CN: 'CNY',
  IN: 'INR', BT: 'INR',
  MX: 'MXN',
  BR: 'BRL',
  ZA: 'ZAR',
  SG: 'SGD',
  TR: 'TRY',
  KR: 'KRW',
  HK: 'HKD',
  SE: 'SEK',
  NO: 'NOK', SJ: 'NOK', BV: 'NOK',
  DK: 'DKK', FO: 'DKK', GL: 'DKK',
  AE: 'AED',
  SA: 'SAR',
  PL: 'PLN',
  TW: 'TWD',
  TH: 'THB',
  ID: 'IDR',
  MY: 'MYR',
  PH: 'PHP',
  VN: 'VND',
  NG: 'NGN',
  EG: 'EGP',
  PK: 'PKR',
  BD: 'BDT',
  KE: 'KES',
  // Eurozone
  DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', BE: 'EUR',
  AT: 'EUR', PT: 'EUR', IE: 'EUR', FI: 'EUR', GR: 'EUR', LU: 'EUR',
  MT: 'EUR', CY: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR', LV: 'EUR',
  LT: 'EUR', HR: 'EUR',
};

interface CachedDetection {
  currency: string;
  detectedAt: number;
  source: 'ip' | 'intl' | 'fallback';
  country?: string;
}

function normalize(code: string | undefined | null): string | null {
  if (!code) return null;
  const upper = code.toUpperCase();
  return SUPPORTED_CODES.has(upper) ? upper : null;
}

function readCache(): CachedDetection | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedDetection;
    if (Date.now() - parsed.detectedAt > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(detection: CachedDetection) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(detection));
  } catch {
    // localStorage full or unavailable - non-fatal.
  }
}

/** Returns true if the user has explicitly picked a currency in Settings. */
export function hasUserSetCurrency(): boolean {
  try {
    return localStorage.getItem(OVERRIDE_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Call this when the user manually changes the currency in Settings. */
export function markCurrencyAsUserSet() {
  try {
    localStorage.setItem(OVERRIDE_KEY, 'true');
  } catch {}
}

/**
 * Attempt to derive a currency from the browser's own locale metadata.
 * This works offline and does not touch the network.
 */
function detectFromBrowserLocale(): { currency: string | null; country?: string } {
  try {
    // Prefer navigator.language (e.g., "en-ZA") - it usually encodes the
    // country/region, which we can map straight to a currency.
    const langs = [navigator.language, ...(navigator.languages || [])];
    for (const lang of langs) {
      if (!lang) continue;
      const parts = lang.split('-');
      const region = (parts[1] || parts[0]).toUpperCase();
      const mapped = COUNTRY_TO_CURRENCY[region];
      if (mapped && SUPPORTED_CODES.has(mapped)) {
        return { currency: mapped, country: region };
      }
    }
    // Fallback: ask the Intl API for the locale's default currency directly.
    try {
      const fmt = new Intl.NumberFormat(navigator.language, { style: 'currency', currency: 'USD' });
      const opts = fmt.resolvedOptions() as Intl.ResolvedNumberFormatOptions & { currency?: string };
      if (opts.currency && SUPPORTED_CODES.has(opts.currency)) {
        return { currency: opts.currency };
      }
    } catch {}
    return { currency: null };
  } catch {
    return { currency: null };
  }
}

/**
 * Attempt to derive a currency from IP geolocation. Uses ipapi.co which
 * is CORS-friendly and returns both the ISO country + currency directly.
 * Times out fast (2.5s) so it never blocks the UI.
 */
async function detectFromIP(): Promise<{ currency: string | null; country?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch('https://ipapi.co/json/', { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { currency: null };
    const data = await res.json();
    const cur = normalize(data.currency);
    if (cur) return { currency: cur, country: data.country_code };
    // If the reported currency isn't in our supported list, try mapping
    // the country code instead.
    const country = String(data.country_code || '').toUpperCase();
    const mapped = COUNTRY_TO_CURRENCY[country];
    if (mapped) return { currency: mapped, country };
    return { currency: null, country };
  } catch {
    return { currency: null };
  }
}

/**
 * Public API: resolve the best-guess currency for the current user.
 *
 * Order of preference:
 *   1. Cached detection (fresh within 7 days) - instant, offline.
 *   2. IP geolocation lookup - most accurate.
 *   3. Browser locale inference - offline fallback.
 *   4. USD hard fallback.
 *
 * Returns the ISO-4217 currency code (e.g., "ZAR", "USD", "EUR").
 */
export async function detectLocalCurrency(): Promise<CachedDetection> {
  const cached = readCache();
  if (cached) return cached;

  const ipResult = await detectFromIP();
  if (ipResult.currency) {
    const detection: CachedDetection = {
      currency: ipResult.currency,
      detectedAt: Date.now(),
      source: 'ip',
      country: ipResult.country,
    };
    writeCache(detection);
    return detection;
  }

  const localeResult = detectFromBrowserLocale();
  if (localeResult.currency) {
    const detection: CachedDetection = {
      currency: localeResult.currency,
      detectedAt: Date.now(),
      source: 'intl',
      country: localeResult.country,
    };
    writeCache(detection);
    return detection;
  }

  // Fallback prioritises ZAR since South Africa is Velynk's primary market
  // (pricing is quoted in ZAR). Falls through to USD only if ZAR is somehow
  // not in the supported list.
  const detection: CachedDetection = {
    currency: DEFAULT_CURRENCY,
    detectedAt: Date.now(),
    source: 'fallback',
  };
  writeCache(detection);
  return detection;
}

/** Synchronous read of the cached detection (if any). */
export function getCachedCurrency(): CachedDetection | null {
  return readCache();
}
