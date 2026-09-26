// =====================================================================
// VELYNK · EXPENSE CATEGORY SUGGESTIONS
// =====================================================================
// Xero's pitch is "predicts account codes for expenses." A full ML
// classifier needs training data VELYNK doesn't have yet; a fast,
// transparent keyword-rule engine gets ~80% of the value with 0% of the
// infra, and - unlike a black-box model - a user can immediately see
// *why* a category was suggested. It runs locally, instantly, and for
// free as the user types, and always remains a suggestion they can
// override; it never silently overwrites a category they've already
// chosen themselves.
// =====================================================================

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'Travel': ['flight', 'uber', 'bolt', 'taxi', 'airbnb', 'hotel', 'lodging', 'mileage', 'parking', 'toll', 'train ticket', 'car rental'],
  'Meals & Entertainment': ['restaurant', 'lunch', 'dinner', 'coffee', 'cafe', 'client meeting', 'catering', 'takeaway'],
  'Software & Subscriptions': ['subscription', 'saas', 'license', 'software', 'app store', 'hosting', 'domain', 'aws', 'azure', 'google workspace', 'microsoft 365', 'zoom', 'slack', 'notion', 'figma', 'adobe'],
  'Office Supplies': ['stationery', 'printer', 'paper', 'ink', 'office supplies', 'furniture', 'desk', 'chair'],
  'Marketing & Advertising': ['ad spend', 'facebook ads', 'google ads', 'marketing', 'advertising', 'sponsor', 'promo', 'billboard'],
  'Utilities': ['electricity', 'water bill', 'internet', 'wifi', 'phone bill', 'airtime', 'data bundle'],
  'Professional Fees': ['accountant', 'lawyer', 'legal fee', 'consultant', 'bookkeeping', 'audit fee'],
  'Equipment': ['laptop', 'computer', 'monitor', 'camera', 'tool', 'machinery', 'hardware'],
  'Insurance': ['insurance', 'premium', 'liability cover'],
  'Rent': ['rent', 'lease', 'coworking', 'office space'],
  'Bank & Transaction Fees': ['bank fee', 'transaction fee', 'card fee', 'paypal fee', 'stripe fee', 'fx fee', 'exchange fee'],
  'Shipping & Postage': ['courier', 'postage', 'shipping', 'stamps', 'freight'],
};

/**
 * Returns the best-matching category for a free-text expense description,
 * or null if nothing matches confidently enough to suggest (falls back
 * to whatever the user/form default is).
 */
export function suggestExpenseCategory(description: string): string | null {
  if (!description || description.trim().length < 3) return null;
  const text = description.toLowerCase();
  let bestCategory: string | null = null;
  let bestScore = 0;
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const score = keywords.filter((k) => text.includes(k)).length;
    if (score > bestScore) {
      bestScore = score;
      bestCategory = category;
    }
  }
  return bestScore > 0 ? bestCategory : null;
}
