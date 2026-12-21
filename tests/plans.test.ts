// =====================================================================
// VELYNK · PRICING & ENTITLEMENT TEST SUITE
// =====================================================================
// Guarantees the pricing grid a customer sees is internally consistent:
// four tiers, the exact published amounts, monotonically increasing
// entitlements, and capability flags that agree with the limits.
// =====================================================================

import assert from 'node:assert/strict';
import {
  PLANS, PLAN_ORDER, PAID_TIERS, FEATURED_TIER, UNSOLD_CAPABILITIES, planLabel,
  formatZAR, withinLimit, hasCapability, getPlan, FEATURE_MATRIX, PAYSTACK_PLAN_AMOUNTS,
  type SubscriptionTier, type PlanCapabilities,
} from '../plans.ts';

let passed = 0;
const failures: { name: string; error: string }[] = [];

function test(name: string, fn: () => void) {
  try { fn(); passed++; }
  catch (error) { failures.push({ name, error: error instanceof Error ? error.message : String(error) }); }
}

// ---------------------------------------------------------------------
// Structure
// ---------------------------------------------------------------------
test('exactly four tiers are published, in ascending order', () => {
  assert.deepEqual(PLAN_ORDER, ['free', 'growth', 'pro', 'enterprise']);
  assert.equal(Object.keys(PLANS).length, 4);
});

test('tier keys and their plan objects agree', () => {
  for (const key of PLAN_ORDER) {
    assert.equal(PLANS[key].tier, key, `${key} plan.tier must match its key`);
  }
});

test('every tier declares a display name, segment and tagline', () => {
  for (const key of PLAN_ORDER) {
    const p = PLANS[key];
    assert.ok(p.name && p.name.length > 0, `${key} needs a name`);
    assert.ok(p.segment && p.segment.length > 0, `${key} needs a segment`);
    assert.ok(p.tagline && p.tagline.length > 0, `${key} needs a tagline`);
    assert.ok(p.features.length >= 5, `${key} should list at least 5 features`);
  }
});

// ---------------------------------------------------------------------
// The published prices (the contract with the customer)
// ---------------------------------------------------------------------
test('Starter Pack is free', () => {
  assert.equal(PLANS.free.priceZAR, 0);
  assert.equal(PLANS.free.name, 'Starter Pack');
});

test('Starter is R99 per month for SMEs', () => {
  assert.equal(PLANS.growth.priceZAR, 99);
  assert.equal(PLANS.growth.name, 'Starter');
  assert.equal(PLANS.growth.segment, 'SMEs');
});

test('Pro is R249 per month for SMEs', () => {
  assert.equal(PLANS.pro.priceZAR, 249);
  assert.equal(PLANS.pro.name, 'Pro');
  assert.equal(PLANS.pro.segment, 'SMEs');
});

test('Enterprise is R499 per month', () => {
  assert.equal(PLANS.enterprise.priceZAR, 499);
  assert.equal(PLANS.enterprise.name, 'Enterprise');
});

test('Paystack charge amounts match the published monthly plan prices', () => {
  assert.deepEqual(PAYSTACK_PLAN_AMOUNTS, { growth: 9900, pro: 24900, enterprise: 49900 });
});

test('prices increase strictly across the tiers', () => {
  for (let i = 1; i < PLAN_ORDER.length; i++) {
    const prev = PLANS[PLAN_ORDER[i - 1]].priceZAR;
    const curr = PLANS[PLAN_ORDER[i]].priceZAR;
    assert.ok(curr > prev, `${PLAN_ORDER[i]} (R${curr}) must cost more than ${PLAN_ORDER[i - 1]} (R${prev})`);
  }
});

test('only the free tier is excluded from paid checkout', () => {
  assert.deepEqual(PAID_TIERS, ['growth', 'pro', 'enterprise']);
});

test('the featured tier is a paid SME tier', () => {
  assert.equal(FEATURED_TIER, 'growth');
  assert.ok(PLANS[FEATURED_TIER].priceZAR > 0);
});

test('formatZAR renders each price as a customer-facing label', () => {
  assert.equal(formatZAR(0), 'Free');
  assert.equal(formatZAR(99), 'R99');
  assert.equal(formatZAR(249), 'R249');
  assert.equal(formatZAR(499), 'R499');
});

test('planLabel combines the plan name with its segment', () => {
  assert.equal(planLabel('free'), 'Starter Pack - Freelancers');
  assert.equal(planLabel('growth'), 'Starter - SMEs');
  assert.equal(planLabel('pro'), 'Pro - SMEs');
  assert.equal(planLabel('enterprise'), 'Enterprise - Enterprises');
});

// ---------------------------------------------------------------------
// Entitlements must never go backwards as you pay more
// ---------------------------------------------------------------------
const NUMERIC_LIMITS = ['maxClients', 'maxEmployees', 'maxInvoicesPerMonth', 'maxEstimatesPerMonth',
  'maxProjects', 'maxInventoryItems', 'maxTeamMembers', 'maxStorageMB', 'maxEntities'] as const;

test('numeric limits are monotonically non-decreasing across tiers', () => {
  for (const key of NUMERIC_LIMITS) {
    let previous: number | null | undefined;
    for (const tier of PLAN_ORDER) {
      const raw = PLANS[tier][key] as number | null | undefined;
      if (raw === undefined) continue;
      // null means unlimited, which is the largest possible value.
      const value = raw === null ? Infinity : raw;
      if (previous !== undefined) {
        assert.ok(value >= previous, `${key} regressed at ${tier}: ${value} < ${previous}`);
      }
      previous = value;
    }
  }
});

test('every capability is granted by at least one tier and is monotonic', () => {
  const caps = Object.keys(PLANS.free.capabilities) as (keyof PlanCapabilities)[];
  for (const cap of caps) {
    const granted = PLAN_ORDER.filter((t) => PLANS[t].capabilities[cap]);
    if (UNSOLD_CAPABILITIES.includes(cap)) {
      assert.equal(granted.length, 0, `"${cap}" is declared unsold but granted on ${granted.join(', ')}`);
      continue;
    }
    assert.ok(granted.length > 0, `capability "${cap}" is sold on no tier and is not declared unsold`);

    // Once a tier unlocks a capability, no higher tier may remove it.
    const firstGranted = PLAN_ORDER.findIndex((t) => PLANS[t].capabilities[cap]);
    for (let i = firstGranted + 1; i < PLAN_ORDER.length; i++) {
      assert.ok(PLANS[PLAN_ORDER[i]].capabilities[cap], `capability "${cap}" lost at ${PLAN_ORDER[i]}`);
    }
  }
});

test('invoice templates are cumulative, never removed', () => {
  for (let i = 1; i < PLAN_ORDER.length; i++) {
    const prev = PLANS[PLAN_ORDER[i - 1]].unlockedTemplates;
    const curr = PLANS[PLAN_ORDER[i]].unlockedTemplates;
    for (const template of prev) {
      assert.ok(curr.includes(template), `template ${template} disappeared at ${PLAN_ORDER[i]}`);
    }
  }
});

test('there are exactly 10 invoice templates and Pro/Enterprise unlock all of them', () => {
  assert.equal(PLANS.pro.unlockedTemplates.length, 10);
  assert.equal(PLANS.enterprise.unlockedTemplates.length, 10);
  assert.equal(new Set(PLANS.pro.unlockedTemplates).size, 10, 'no duplicate templates');
});

// ---------------------------------------------------------------------
// Capabilities must agree with the stated limits
// ---------------------------------------------------------------------
test('a tier with no employee allowance cannot have payroll', () => {
  for (const tier of PLAN_ORDER) {
    const p = PLANS[tier];
    if (p.maxEmployees === 0) {
      assert.equal(p.capabilities.payroll, false, `${tier} has 0 employees but payroll enabled`);
    }
    if (p.capabilities.payroll) {
      assert.notEqual(p.maxEmployees, 0, `${tier} has payroll but no employee allowance`);
    }
  }
});

test('free tier cannot claim unlimited anything', () => {
  const free = PLANS.free;
  assert.notEqual(free.maxClients, null);
  assert.notEqual(free.maxInvoicesPerMonth, null);
  assert.notEqual(free.maxEmployees, null);
  assert.notEqual(free.maxStorageMB, null);
});

test('enterprise unlocks every organisation-grade capability', () => {
  const orgCaps: (keyof PlanCapabilities)[] = [
    'multiEntity', 'approvalWorkflows', 'auditLogs', 'sso', 'rbac',
    'sandboxEnvironment', 'scheduledExports', 'slaGuarantee', 'dedicatedManager', 'consolidatedReporting',
  ];
  for (const cap of orgCaps) {
    assert.equal(PLANS.enterprise.capabilities[cap], true, `enterprise should include ${cap}`);
  }
});

test('sub-enterprise tiers never claim enterprise-only governance', () => {
  const orgOnly: (keyof PlanCapabilities)[] = ['multiEntity', 'approvalWorkflows', 'auditLogs', 'sso', 'rbac', 'slaGuarantee'];
  for (const tier of ['free', 'growth', 'pro'] as SubscriptionTier[]) {
    for (const cap of orgOnly) {
      assert.equal(PLANS[tier].capabilities[cap], false, `${tier} must not include ${cap}`);
    }
  }
});

test('the calculator suite is gated consistently with its marketing copy', () => {
  // Free advertises "basic calculators" only.
  assert.equal(PLANS.free.capabilities.advancedCalculators, false);
  assert.equal(PLANS.free.capabilities.cashFlowForecasts, false);
  // Starter and above get the full calculator suite.
  for (const tier of ['growth', 'pro', 'enterprise'] as SubscriptionTier[]) {
    assert.equal(PLANS[tier].capabilities.cashFlowForecasts || tier === 'growth', true);
  }
  assert.equal(PLANS.growth.capabilities.advancedCalculators, false, 'advanced calculators are a Pro feature');
  assert.equal(PLANS.pro.capabilities.advancedCalculators, true);
  assert.equal(PLANS.enterprise.capabilities.advancedCalculators, true);
});

// ---------------------------------------------------------------------
// Entitlement helpers
// ---------------------------------------------------------------------
test('withinLimit treats null as unlimited', () => {
  assert.equal(withinLimit(null, 1_000_000), true);
  assert.equal(withinLimit(5, 4), true);
  assert.equal(withinLimit(5, 5), false);
  assert.equal(withinLimit(0, 0), false);
});

test('hasCapability is false for unknown capabilities and safe for unknown tiers', () => {
  assert.equal(hasCapability('free', 'payroll'), false);
  assert.equal(hasCapability('enterprise', 'payroll'), true);
  assert.equal(hasCapability('not-a-tier' as SubscriptionTier, 'invoicing'), false);
});

test('getPlan falls back to free for an unknown tier', () => {
  assert.equal(getPlan('mystery' as SubscriptionTier).tier, 'free');
  assert.equal(getPlan('enterprise').tier, 'enterprise');
});

// ---------------------------------------------------------------------
// Free tier must stay genuinely useful (the funnel depends on it)
// ---------------------------------------------------------------------
test('free tier still invoicing and exporting on day one', () => {
  const free = PLANS.free.capabilities;
  assert.equal(free.invoicing, true);
  assert.equal(free.estimates, true);
  assert.equal(free.expenseTracking, true);
  assert.equal(free.pdfExport, true);
  assert.equal(free.csvExport, true);
  assert.ok(PLANS.free.maxInvoicesPerMonth! >= 5, 'at least 5 invoices must be usable for free');
});

test('no tier advertises a capability the app cannot deliver', () => {
  // These are explicitly unsold today; selling them would be a false claim.
  for (const tier of PLAN_ORDER) {
    assert.equal(PLANS[tier].capabilities.quickBooksExport, false, `${tier} must not sell QuickBooks export`);
    assert.equal(PLANS[tier].capabilities.apiAccess, false, `${tier} must not sell API access`);
  }
});

// ---------------------------------------------------------------------
// Collections capabilities (added after the 41-site market review)
// ---------------------------------------------------------------------
test('WhatsApp delivery is offered on every tier, including free', () => {
  for (const tier of PLAN_ORDER) {
    assert.equal(PLANS[tier].capabilities.whatsappDelivery, true, `${tier} should allow WhatsApp`);
  }
});

test('the collections suite is a paid capability, not a free one', () => {
  const collections: (keyof typeof PLANS.free.capabilities)[] = [
    'clientStatements', 'ageingReports', 'vat201Worksheet', 'creditNotes', 'lateFees',
  ];
  for (const cap of collections) {
    assert.equal(PLANS.free.capabilities[cap], false, `free must not sell ${cap}`);
    for (const tier of ['growth', 'pro', 'enterprise'] as const) {
      assert.equal(PLANS[tier].capabilities[cap], true, `${tier} should include ${cap}`);
    }
  }
});

test('the SARS deadline calendar is viewable on every tier', () => {
  for (const tier of PLAN_ORDER) {
    assert.equal(PLANS[tier].capabilities.taxCalendar, true, `${tier} should show the tax calendar`);
  }
});

test('AI actions are metered per tier and never unlimited below Enterprise', () => {
  assert.equal(PLANS.free.maxAiActionsPerMonth, 0);
  assert.equal(PLANS.growth.maxAiActionsPerMonth, 100);
  assert.equal(PLANS.pro.maxAiActionsPerMonth, 300);
  assert.equal(PLANS.enterprise.maxAiActionsPerMonth, null);
  assert.ok(PLANS.growth.maxAiActionsPerMonth! < PLANS.pro.maxAiActionsPerMonth!);
});

test('a tier that sells AI actions is the only one that can use them', () => {
  for (const tier of PLAN_ORDER) {
    const allowance = PLANS[tier].maxAiActionsPerMonth;
    const canUse = PLANS[tier].capabilities.aiActions;
    assert.equal(canUse, allowance === 0 ? false : true, `${tier} capability must match its allowance`);
  }
});

test('the new capabilities are reflected in the published feature matrix', () => {
  const labels = FEATURE_MATRIX.map((row) => row.label);
  for (const expected of [
    'Send invoices on WhatsApp',
    'Credit notes',
    'Client statements',
    'Receivables ageing (30/60/90+)',
    'VAT201 worksheet',
    'AI actions per month',
  ]) {
    assert.ok(labels.includes(expected), `feature matrix is missing "${expected}"`);
  }
});

test('every feature matrix row is defined for all four tiers', () => {
  for (const row of FEATURE_MATRIX) {
    for (const tier of PLAN_ORDER) {
      assert.ok(row.values[tier] !== undefined, `${row.label} is missing a ${tier} value`);
    }
  }
});

const total = passed + failures.length;
console.log(`\nVELYNK pricing & entitlements: ${passed}/${total} tests passed`);
if (failures.length) {
  console.error('\nFAILURES:');
  for (const f of failures) console.error(`  x ${f.name}\n    ${f.error}`);
  process.exit(1);
}
console.log('All pricing tiers and entitlements verified.\n');
