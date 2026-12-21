import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const indexPath = resolve(root, "index.html");
const entryPath = resolve(root, "main.tsx");
const packagePath = resolve(root, "package.json");

const fail = (message) => {
  console.error(`[Velynk build preflight] ${message}`);
  process.exit(1);
};

if (!existsSync(indexPath)) fail("index.html is missing.");
if (!existsSync(entryPath)) fail("main.tsx is missing.");
if (!existsSync(packagePath)) fail("package.json is missing.");

const index = readFileSync(indexPath, "utf8");

if (/src=["']\/src\/main\.tsx["']/.test(index)) {
  fail("index.html still references /src/main.tsx. The repository entry point is /main.tsx.");
}

if (!/src=["']\/main\.tsx["']/.test(index)) {
  fail("index.html does not reference /main.tsx.");
}

// ---------------------------------------------------------------------
// Required modules: the client-side helpers and the server function set.
// A deleted file in either place is either a broken import (client) or a
// silently dead endpoint (server), so fail loudly here instead.
// ---------------------------------------------------------------------
const required = [
  // Client-side modules
  "finance.ts",
  "plans.ts",
  "routes.ts",
  "seo.ts",
  "_auth.ts",
  "scan-receipt.ts",
  "ai-generate.ts",
  "public-invoice.ts",
  "LandingPage.tsx",
  "ToolsPages.tsx",
  "PublicSite.tsx",
  "CalcSection.tsx",
  "calc-ui.tsx",
  "CommandPalette.tsx",
  // Server functions
  "functions/api/_auth.ts",
  "functions/api/ai-generate.ts",
  "functions/api/scan-receipt.ts",
  "functions/api/paystack-initialize.ts",
  "functions/api/paystack-verify.ts",
  "functions/api/paystack-webhook.ts",
  "functions/api/paystack-manage-link.ts",
  "functions/api/paystack-cancel-subscription.ts",
  "supabase-migration-mfa.sql",
  "OtpCodeInput.tsx",
  "MfaSettings.tsx",
  "PaystackManageSubscription.tsx",
  "functions/api/public-invoice.ts",
  // Currency registry and its tests
  "currencies.ts",
  "tests/currencies.test.ts",
  // Receivables engine (statements, ageing, VAT201, reminders, WhatsApp)
  "receivables.ts",
  "tests/receivables.test.ts",
  // Infrastructure
  "_redirects",
  "_headers",
  "sw.js",
];

for (const file of required) {
  if (!existsSync(resolve(root, file))) {
    fail(`required file "${file}" is missing.`);
  }
}

// ---------------------------------------------------------------------
// House style: no em dashes in shipped source. En dashes and hyphens are
// fine; the em dash is deliberately excluded from the product's copy.
// ---------------------------------------------------------------------
const emDash = "\u2014";
const sourceFiles = ["index.html", "plans.ts", "routes.ts", "finance.ts", "currencies.ts", "receivables.ts", "App.tsx", "LandingPage.tsx", "PublicSite.tsx", "ToolsPages.tsx", "CalcSection.tsx"];
for (const file of sourceFiles) {
  const full = resolve(root, file);
  if (!existsSync(full)) continue;
  const contents = readFileSync(full, "utf8");
  if (contents.includes(emDash)) {
    fail(`"${file}" contains an em dash. Use a plain hyphen instead.`);
  }
}

// ---------------------------------------------------------------------
// Pricing gate: the price a customer is shown must be the price the plan
// model charges. Repricing touches seven files, so it is checked rather
// than trusted - a stale "R79" in marketing copy is a refund.
// ---------------------------------------------------------------------
const planSource = readFileSync(resolve(root, "plans.ts"), "utf8");
const tierPrice = (tier) => {
  const match = new RegExp(`const ${tier}: PlanLimits = \\{[\\s\\S]*?priceZAR: (\\d+)`).exec(planSource);
  return match ? Number(match[1]) : null;
};
const prices = {
  growth: tierPrice("GROWTH"),
  pro: tierPrice("PRO"),
  enterprise: tierPrice("ENTERPRISE"),
};
for (const [tier, value] of Object.entries(prices)) {
  if (value === null) fail(`plans.ts does not declare a priceZAR for ${tier}.`);
}
const charged = readFileSync(resolve(root, "functions/api/paystack-initialize.ts"), "utf8");
const verified = readFileSync(resolve(root, "functions/api/paystack-verify.ts"), "utf8");
const amountCatalogue = planSource.split("export const PAYSTACK_PLAN_AMOUNTS = {")[1]?.split("}")[0] || "";
for (const [tier, value] of Object.entries(prices)) {
  const expected = value * 100;
  if (!amountCatalogue.includes(`${tier}: PLANS.${tier}.priceZAR * 100`)) {
    fail(`plans.ts must derive the ${tier} Paystack amount from its published priceZAR.`);
  }
  if (!charged.includes(`${tier}: { amount: PAYSTACK_PLAN_AMOUNTS.${tier}`)) {
    fail(`paystack-initialize.ts does not use the canonical ${tier} charge amount (${expected} cents).`);
  }
  if (!verified.includes(`${tier}: { amount: PAYSTACK_PLAN_AMOUNTS.${tier}`)) {
    fail(`paystack-verify.ts does not verify against the canonical ${tier} charge amount (${expected} cents).`);
  }
}
const published = readFileSync(resolve(root, "index.html"), "utf8");
for (const [tier, value] of Object.entries(prices)) {
  if (!published.includes(`"price": "${value}"`)) {
    fail(`index.html structured data does not publish the ${tier} price of R${value}.`);
  }
}

// ---------------------------------------------------------------------
// Palette gate: the retired identity hues must not reappear. The palette
// rework moved the brand to cobalt; a stray teal or magenta hex would quietly
// reintroduce the old look, so it fails the build instead.
// Status colours (emerald, amber, rose, red) are intentionally NOT listed:
// they carry meaning and are allowed to stay.
// ---------------------------------------------------------------------
const retiredHues = ["#22d3ee", "#8b5cf6", "#6366f1", "#e879f9", "#f0abfc", "#a855f7"];
// The same hues written as rgb()/rgba() triples. The hex list alone missed a
// retired violet that survived as rgba(168, 85, 247, ...) in a hand-written
// dark-mode rule, so both spellings are checked.
const retiredTriples = [
  "34, 211, 238", "34,211,238",
  "139, 92, 246", "139,92,246",
  "99, 102, 241", "99,102,241",
  "232, 121, 249", "232,121,249",
  "240, 171, 252", "240,171,252",
  "168, 85, 247", "168,85,247",
];
const paletteFiles = ["index.css", "App.tsx", "LandingPage.tsx", "PublicSite.tsx", "ToolsPages.tsx", "AuthScreen.tsx", "CalcSection.tsx", "CommandPalette.tsx", "ReceivablesSection.tsx"];
for (const file of paletteFiles) {
  const full = resolve(root, file);
  if (!existsSync(full)) continue;
  const contents = readFileSync(full, "utf8").toLowerCase();
  for (const hue of retiredHues) {
    if (contents.includes(hue)) {
      fail(`"${file}" still contains the retired palette colour ${hue}.`);
    }
  }
  for (const triple of retiredTriples) {
    if (contents.includes(triple)) {
      fail(`"${file}" still contains the retired palette triple rgb(${triple}).`);
    }
  }
}

console.log("[Velynk build preflight] OK - entry points, required modules and house style are consistent.");
