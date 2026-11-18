/* =====================================================================
   VELYNK · CURRENCY TESTS
   ---------------------------------------------------------------------
   Run: node --experimental-strip-types tests/currencies.test.ts

   These pin the properties that broke before the registry existed:
   one list, correct symbol per currency, correct decimal count, and a
   predictable fallback that never invents a symbol.
   ===================================================================== */

import {
  CURRENCIES, CURRENCY_CODES, DEFAULT_CURRENCY, formatMoney,
  formatCurrencyPrecise, getCurrency, isSupportedCurrency, normalizeCurrencyCode,
  currencyOptions, currencyLabel, currencySymbol,
} from '../currencies.ts';

let passed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (err) {
    failures.push(`${name}: ${(err as Error).message}`);
  }
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

function eq(actual: unknown, expected: unknown, msg = '') {
  if (actual !== expected) {
    throw new Error(`${msg} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

// --- Registry integrity ---------------------------------------------------
test('carries at least 30 currencies', () => {
  assert(CURRENCIES.length >= 30, `only ${CURRENCIES.length} currencies`);
});

test('every code is a unique 3-letter ISO code', () => {
  const seen = new Set<string>();
  for (const c of CURRENCIES) {
    assert(/^[A-Z]{3}$/.test(c.code), `bad code ${c.code}`);
    assert(!seen.has(c.code), `duplicate ${c.code}`);
    seen.add(c.code);
  }
  eq(seen.size, CURRENCIES.length, 'size mismatch');
});

test('every currency has a symbol, a name, a flag and a locale', () => {
  for (const c of CURRENCIES) {
    assert(c.symbol.length > 0, `${c.code} has no symbol`);
    assert(c.name.length > 3, `${c.code} has no name`);
    assert(c.flag.length > 0, `${c.code} has no flag`);
    assert(/^[a-z]{2}-[A-Z]{2}$/.test(c.locale), `${c.code} locale ${c.locale} is malformed`);
  }
});

test('decimals are 0 or 2 only', () => {
  for (const c of CURRENCIES) {
    assert(c.decimals === 0 || c.decimals === 2, `${c.code} has ${c.decimals} decimals`);
  }
});

test('zero-decimal currencies are exactly the ones that have no minor unit', () => {
  const zero = CURRENCIES.filter((c) => c.decimals === 0).map((c) => c.code).sort();
  eq(zero.join(','), 'IDR,JPY,KRW,VND', 'zero-decimal set');
});

test('every currency renders Latin digits', () => {
  // Amounts are typed in Latin digits, so a ledger must not switch numeral
  // systems on render. Bengali and Arabic-Indic digits are correct in prose but
  // wrong beside a Latin-digit input.
  for (const c of CURRENCIES) {
    const out = formatMoney(1234.5, c.code);
    assert(/[0-9]/.test(out), `${c.code} rendered no Latin digit: ${out}`);
    assert(!/[\u09E6-\u09EF\u0660-\u0669\u06F0-\u06F9]/.test(out), `${c.code} used non-Latin digits: ${out}`);
  }
});

test('the default currency is present', () => {
  assert(isSupportedCurrency(DEFAULT_CURRENCY), `${DEFAULT_CURRENCY} not supported`);
});

test('ranks are unique so the picker order is stable', () => {
  const ranks = CURRENCIES.map((c) => c.rank);
  eq(new Set(ranks).size, ranks.length, 'duplicate rank');
});

test('code list matches the registry order', () => {
  eq(CURRENCY_CODES.length, CURRENCIES.length, 'length');
  eq(CURRENCY_CODES[0], 'USD', 'first');
});

// --- Lookup and fallback --------------------------------------------------
test('getCurrency resolves any case', () => {
  eq(getCurrency('zar').code, 'ZAR', 'lowercase');
  eq(getCurrency('ZAr').code, 'ZAR', 'mixed');
});

test('getCurrency falls back to the default, not to the first entry', () => {
  eq(getCurrency('XXX').code, DEFAULT_CURRENCY, 'unknown code');
  eq(getCurrency(undefined).code, DEFAULT_CURRENCY, 'undefined');
  eq(getCurrency(null).code, DEFAULT_CURRENCY, 'null');
  eq(getCurrency(42).code, DEFAULT_CURRENCY, 'number');
  eq(getCurrency('').code, DEFAULT_CURRENCY, 'empty string');
});

test('isSupportedCurrency is case-insensitive and type-safe', () => {
  assert(isSupportedCurrency('usd'), 'lowercase usd');
  assert(isSupportedCurrency('GBP'), 'uppercase gbp');
  assert(!isSupportedCurrency('XYZ'), 'unknown code should be false');
  assert(!isSupportedCurrency(null), 'null should be false');
  assert(!isSupportedCurrency(123), 'number should be false');
});

test('normalizeCurrencyCode returns null rather than a wrong default', () => {
  eq(normalizeCurrencyCode(' inr '), 'INR', 'trims and upper-cases');
  eq(normalizeCurrencyCode('XYZ'), null, 'unknown');
  eq(normalizeCurrencyCode(undefined), null, 'undefined');
});

// --- Formatting -----------------------------------------------------------
test('formatMoney places the symbol first for a prefix currency', () => {
  eq(formatMoney(1234.5, 'USD'), '$1,234.50', 'USD');
  eq(formatMoney(1234.5, 'ZAR'), 'R1\u00a0234,50', 'ZAR uses the en-ZA narrow space');
});

test('formatMoney places the symbol after for a suffix currency', () => {
  const out = formatMoney(1234.5, 'EUR');
  assert(out.endsWith('€'), `expected trailing euro sign, got ${out}`);
  assert(out.includes('1.234,50'), `expected European grouping, got ${out}`);
});

test('zero-decimal currencies never show cents', () => {
  eq(formatMoney(1500, 'JPY'), '¥1,500', 'JPY');
  eq(formatMoney(1500.99, 'JPY'), '¥1,501', 'JPY rounds to whole units');
  assert(!formatMoney(1500, 'KRW').includes('.'), 'KRW must not show a decimal point');
  assert(!formatMoney(1500, 'IDR').includes(','), 'IDR must not show a decimal separator');
});

test('two-decimal currencies always show both decimals', () => {
  eq(formatMoney(5, 'GBP'), '£5.00', 'GBP pads to cents');
  eq(formatMoney(0, 'USD'), '$0.00', 'zero');
});

test('negative amounts keep a leading minus outside the symbol', () => {
  eq(formatMoney(-42.5, 'USD'), '-$42.50', 'USD negative');
  const eur = formatMoney(-42.5, 'EUR');
  assert(eur.startsWith('-'), `EUR negative should start with minus, got ${eur}`);
});

test('non-finite input formats as zero instead of throwing', () => {
  eq(formatMoney(NaN, 'USD'), '$0.00', 'NaN');
  eq(formatMoney(Infinity, 'USD'), '$0.00', 'Infinity');
});

test('unknown code formats with the default symbol rather than undefined', () => {
  const out = formatMoney(10, 'ZZZ');
  assert(!out.includes('undefined'), 'must not leak undefined');
  eq(out, formatMoney(10, DEFAULT_CURRENCY), 'should equal the default output');
});

test('formatCurrencyPrecise produces an Intl currency string', () => {
  const usd = formatCurrencyPrecise(1234.5, 'USD', 'en-US');
  eq(usd, '$1,234.50', 'en-US USD');
  const zar = formatCurrencyPrecise(1234.5, 'ZAR', 'en-ZA');
  assert(zar.includes('R') && zar.includes('234'), `unexpected ZAR output: ${zar}`);
});

test('formatCurrencyPrecise never throws on an unknown locale', () => {
  const out = formatCurrencyPrecise(10, 'USD', 'xx-YY');
  assert(typeof out === 'string' && out.length > 0, 'should still return a string');
});

// --- Picker helpers -------------------------------------------------------
test('currencyOptions puts the current currency first and lists the rest once', () => {
  const opts = currencyOptions('ZAR');
  eq(opts[0].code, 'ZAR', 'current first');
  eq(opts.length, CURRENCIES.length, 'no duplicates');
  eq(opts.filter((c) => c.code === 'ZAR').length, 1, 'ZAR appears once');
});

test('currencyOptions with no argument promotes the default', () => {
  eq(currencyOptions()[0].code, DEFAULT_CURRENCY, 'default first');
});

test('currencyLabel reads like a picker row', () => {
  eq(currencyLabel('ZAR'), '🇿🇦 ZAR - South African Rand', 'ZAR label');
});

test('currencySymbol returns the bare symbol', () => {
  eq(currencySymbol('GBP'), '£', 'GBP');
  eq(currencySymbol('XYZ'), getCurrency(DEFAULT_CURRENCY).symbol, 'fallback');
});

// --- Coverage of the old hardcoded lists ----------------------------------
test('every currency the app previously hardcoded is still supported', () => {
  // These are the 14 from App.tsx plus the extras InvoiceBuilder carried.
  const legacy = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'CNY', 'INR',
    'MXN', 'BRL', 'ZAR', 'SGD', 'TRY'];
  for (const code of legacy) {
    assert(isSupportedCurrency(code), `${code} was dropped from the supported list`);
  }
});

// --- Report ---------------------------------------------------------------
if (failures.length) {
  console.error(`\nVELYNK currencies: ${passed}/${passed + failures.length} tests passed\n`);
  for (const f of failures) console.error(`  x  ${f}`);
  process.exit(1);
}
console.log(`\nVELYNK currencies: ${passed}/${passed} tests passed`);
console.log(`All ${CURRENCIES.length} currencies format correctly.\n`);
