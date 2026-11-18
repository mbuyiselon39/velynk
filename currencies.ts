/* =====================================================================
   VELYNK · CURRENCY REGISTRY
   ---------------------------------------------------------------------
   One list, one source of truth.

   Before this module the app carried three separate currency lists that
   disagreed with each other:
     - App.tsx       14 entries (the Settings picker)
     - InvoiceBuilder 8 entries (so an invoice could not be issued in the
                      currency the business had already chosen)
     - geoCurrency.ts 14 codes (auto-detection)
   Anything outside those lists silently fell back to the first entry, which
   meant a Turkish user saw a dollar sign on a lira amount.

   This module carries the 34 currencies that account for the overwhelming
   majority of world trade and remittances, and everything else imports it.
   Adding a currency is now a one-line change here.

   DESIGN DECISION - display, not conversion.
   Velynk does not hold FX positions. A business invoices in its own
   currency, and that invoice is worth exactly what it says. Silently
   restating historical invoice totals at today's rate would produce books
   that do not reconcile, so selecting a currency here changes how money is
   formatted and labelled, not what the money is. Conversion is available
   through finance.ts `convertCurrency` for callers that supply their own
   rate, and is never applied implicitly.
   ===================================================================== */

export interface Currency {
  /** ISO-4217 alphabetic code. */
  code: string;
  /** Symbol used in the compact formatter (headers, chips, tables). */
  symbol: string;
  /** English name, shown in the picker. */
  name: string;
  /** Flag emoji for quick visual scanning. */
  flag: string;
  /** Minor units. 0 for JPY, KRW, VND, CLP and other zero-decimal currencies. */
  decimals: number;
  /**
   * Whether the symbol is written after the amount, as in "1 000,00 €".
   * Drives the compact formatter only; the precise formatter defers to Intl,
   * which knows the actual convention per locale.
   */
  symbolAfter?: boolean;
  /**
   * Preferred BCP-47 locale for number grouping and separators.
   *
   * Deliberately a locale that writes Latin digits. Amounts are typed into
   * Latin-digit inputs, and a ledger that renders Bengali or Arabic-Indic
   * numerals beside Latin input is harder to check, not more localised.
   */
  locale: string;
  /** Rough size of the economy, used only to order the picker sensibly. */
  rank: number;
}

/* Ordered by rank. The picker shows this order, with the user's own
   currency promoted to the top at render time. */
export const CURRENCIES: Currency[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', flag: '🇺🇸', decimals: 2, locale: 'en-US', rank: 1 },
  { code: 'EUR', symbol: '€', name: 'Euro', flag: '🇪🇺', decimals: 2, symbolAfter: true, locale: 'de-DE', rank: 2 },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', flag: '🇨🇳', decimals: 2, locale: 'zh-CN', rank: 3 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', flag: '🇯🇵', decimals: 0, locale: 'ja-JP', rank: 4 },
  { code: 'GBP', symbol: '£', name: 'British Pound', flag: '🇬🇧', decimals: 2, locale: 'en-GB', rank: 5 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', flag: '🇮🇳', decimals: 2, locale: 'en-IN', rank: 6 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', flag: '🇨🇦', decimals: 2, locale: 'en-CA', rank: 7 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', flag: '🇦🇺', decimals: 2, locale: 'en-AU', rank: 8 },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', flag: '🇧🇷', decimals: 2, locale: 'pt-BR', rank: 9 },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', flag: '🇰🇷', decimals: 0, locale: 'ko-KR', rank: 10 },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', flag: '🇲🇽', decimals: 2, locale: 'es-MX', rank: 11 },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', flag: '🇨🇭', decimals: 2, locale: 'de-CH', rank: 12 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', flag: '🇸🇬', decimals: 2, locale: 'en-SG', rank: 13 },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar', flag: '🇭🇰', decimals: 2, locale: 'en-HK', rank: 14 },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona', flag: '🇸🇪', decimals: 2, symbolAfter: true, locale: 'sv-SE', rank: 15 },
  { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone', flag: '🇳🇴', decimals: 2, symbolAfter: true, locale: 'nb-NO', rank: 16 },
  { code: 'DKK', symbol: 'kr', name: 'Danish Krone', flag: '🇩🇰', decimals: 2, symbolAfter: true, locale: 'da-DK', rank: 17 },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', flag: '🇳🇿', decimals: 2, locale: 'en-NZ', rank: 18 },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', flag: '🇿🇦', decimals: 2, locale: 'en-ZA', rank: 19 },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', flag: '🇦🇪', decimals: 2, symbolAfter: true, locale: 'en-AE', rank: 20 },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', flag: '🇸🇦', decimals: 2, symbolAfter: true, locale: 'en-SA', rank: 21 },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', flag: '🇹🇷', decimals: 2, locale: 'tr-TR', rank: 22 },
  { code: 'PLN', symbol: 'zł', name: 'Polish Zloty', flag: '🇵🇱', decimals: 2, symbolAfter: true, locale: 'pl-PL', rank: 23 },
  { code: 'TWD', symbol: 'NT$', name: 'New Taiwan Dollar', flag: '🇹🇼', decimals: 2, locale: 'zh-TW', rank: 24 },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', flag: '🇹🇭', decimals: 2, locale: 'th-TH', rank: 25 },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', flag: '🇮🇩', decimals: 0, locale: 'id-ID', rank: 26 },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', flag: '🇲🇾', decimals: 2, locale: 'ms-MY', rank: 27 },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', flag: '🇵🇭', decimals: 2, locale: 'en-PH', rank: 28 },
  { code: 'VND', symbol: '₫', name: 'Vietnamese Dong', flag: '🇻🇳', decimals: 0, symbolAfter: true, locale: 'vi-VN', rank: 29 },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', flag: '🇳🇬', decimals: 2, locale: 'en-NG', rank: 30 },
  { code: 'EGP', symbol: 'E£', name: 'Egyptian Pound', flag: '🇪🇬', decimals: 2, locale: 'en-EG', rank: 31 },
  { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee', flag: '🇵🇰', decimals: 2, locale: 'en-PK', rank: 32 },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', flag: '🇧🇩', decimals: 2, locale: 'en-BD', rank: 33 },
  { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling', flag: '🇰🇪', decimals: 2, locale: 'en-KE', rank: 34 },
];

/** Fast lookup by code. */
const BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));

/** The fallback when a code is unknown or missing. */
export const DEFAULT_CURRENCY = 'ZAR';

/** Every supported ISO code, in registry order. */
export const CURRENCY_CODES = CURRENCIES.map((c) => c.code);

/** All supported codes as a Set, for O(1) membership checks. */
export const SUPPORTED_CURRENCY_CODES = new Set(CURRENCY_CODES);

/** True when `code` is a currency this build can format. */
export function isSupportedCurrency(code: unknown): code is string {
  return typeof code === 'string' && SUPPORTED_CURRENCY_CODES.has(code.toUpperCase());
}

/**
 * Resolve a code to its currency record, falling back to `DEFAULT_CURRENCY`
 * rather than to the first array entry - a wrong-but-plausible symbol is
 * worse than a consistent default.
 */
export function getCurrency(code: unknown): Currency {
  if (typeof code === 'string') {
    const hit = BY_CODE.get(code.toUpperCase());
    if (hit) return hit;
  }
  return BY_CODE.get(DEFAULT_CURRENCY)!;
}

/**
 * Normalise an arbitrary code to a supported one, or null if unsupported.
 * Used by auto-detection, where an unknown code must not silently become USD.
 */
export function normalizeCurrencyCode(code: unknown): string | null {
  if (typeof code !== 'string') return null;
  const upper = code.toUpperCase().trim();
  return SUPPORTED_CURRENCY_CODES.has(upper) ? upper : null;
}

/**
 * Compact, predictable formatting for dense UI: stat cards, table cells,
 * invoice line items. Uses the currency's own symbol and decimal count, so a
 * yen amount never shows cents and a won amount never shows a decimal point.
 *
 * Grouping is done with the currency's locale, which gets thousands
 * separators right (1.234,56 in much of Europe, 1,234.56 in the US) without
 * requiring Intl currency data for every code.
 */
export function formatMoney(amount: number, code: unknown): string {
  const currency = getCurrency(code);
  const value = Number.isFinite(amount) ? amount : 0;
  const negative = value < 0;
  const abs = Math.abs(value);

  let grouped: string;
  try {
    grouped = abs.toLocaleString(currency.locale, {
      minimumFractionDigits: currency.decimals,
      maximumFractionDigits: currency.decimals,
    });
  } catch {
    // A locale the runtime does not know: fall back to plain fixed-point
    // rather than throwing inside a render.
    grouped = abs.toFixed(currency.decimals);
  }

  const body = currency.symbolAfter
    ? `${grouped}\u00a0${currency.symbol}`
    : `${currency.symbol}${grouped}`;

  return negative ? `-${body}` : body;
}

/**
 * Precise formatting using Intl's currency data, where available. This is the
 * right choice for printed documents - an invoice, a quote, a payslip - where
 * the currency should appear exactly as the reader's locale expects
 * ("R\u00a01\u00a0234,56" rather than "R1234.56").
 *
 * Falls back to `formatMoney` when Intl rejects the code, so a runtime with a
 * reduced ICU data set still produces a sensible string.
 */
export function formatCurrencyPrecise(amount: number, code: unknown, locale?: string): string {
  const currency = getCurrency(code);
  const value = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(locale || currency.locale, {
      style: 'currency',
      currency: currency.code,
      minimumFractionDigits: currency.decimals,
      maximumFractionDigits: currency.decimals,
    }).format(value);
  } catch {
    return formatMoney(value, currency.code);
  }
}

/** Just the symbol, for tight spaces such as input adornments. */
export function currencySymbol(code: unknown): string {
  return getCurrency(code).symbol;
}

/** Select options for the picker, with the current choice first. */
export function currencyOptions(current?: string): Currency[] {
  const active = getCurrency(current);
  return [active, ...CURRENCIES.filter((c) => c.code !== active.code)];
}

/**
 * A short human label, e.g. "🇿🇦 ZAR - South African Rand".
 */
export function currencyLabel(code: unknown): string {
  const c = getCurrency(code);
  return `${c.flag} ${c.code} - ${c.name}`;
}

/* =====================================================================
   PERSISTENCE
   ---------------------------------------------------------------------
   A visitor who picks Nigerian Naira on the VAT calculator should still see
   Naira on the break-even calculator, and on their next visit. One key, one
   choice, shared by the public tools and the in-app suite.
   ===================================================================== */

export const CURRENCY_STORAGE_KEY = 'velynk_display_currency';

/** Read the visitor's saved currency, falling back to `DEFAULT_CURRENCY`. */
export function readStoredCurrency(): string {
  try {
    const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
    const normalised = normalizeCurrencyCode(saved);
    if (normalised) return normalised;
  } catch {}
  return DEFAULT_CURRENCY;
}

/** Persist the visitor's currency choice. Non-fatal if storage is blocked. */
export function storeCurrency(code: string) {
  try {
    const normalised = normalizeCurrencyCode(code);
    if (normalised) localStorage.setItem(CURRENCY_STORAGE_KEY, normalised);
  } catch {}
}
