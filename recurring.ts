// =====================================================================
// VELYNK · RECURRING INVOICES
// =====================================================================
// The upgrade screen already promises "automated recurring invoices" on
// the Growth plan (see the upsell copy in App.tsx) - this file is what
// makes that promise real. An invoice can now carry a `recurring` block:
//   { enabled, frequency: 'weekly'|'monthly'|'quarterly'|'yearly',
//     nextRunDate, endDate?, occurrencesLeft? }
// On each app load we check every recurring invoice; if `nextRunDate` has
// arrived, we clone it into a fresh draft invoice with a new number and
// dates, then advance `nextRunDate` on the template. This runs entirely
// client-side against whatever data is already loaded (local or synced
// from Supabase) - no server cron needed for the common case of "the
// user opens the app at least once around the due date," which covers
// the vast majority of freelancer/small-business usage.
// =====================================================================

export type RecurringFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface RecurringConfig {
  enabled: boolean;
  frequency: RecurringFrequency;
  nextRunDate: string; // ISO date
  endDate?: string; // ISO date, optional
}

export function addInterval(dateStr: string, frequency: RecurringFrequency): string {
  const d = new Date(dateStr);
  switch (frequency) {
    case 'weekly': d.setDate(d.getDate() + 7); break;
    case 'monthly': d.setMonth(d.getMonth() + 1); break;
    case 'quarterly': d.setMonth(d.getMonth() + 3); break;
    case 'yearly': d.setFullYear(d.getFullYear() + 1); break;
  }
  return d.toISOString().split('T')[0];
}

export function isDue(config: RecurringConfig | undefined, todayDate: Date = new Date()): boolean {
  if (!config?.enabled || !config.nextRunDate) return false;
  if (config.endDate && new Date(config.endDate) < todayDate) return false;
  return new Date(config.nextRunDate) <= todayDate;
}

/**
 * Finds every recurring template invoice that's due to fire and returns
 * both the freshly-generated invoice drafts AND the updated templates
 * (with nextRunDate advanced) so the caller can setInvoices() once with
 * everything merged - avoids the caller having to re-derive due dates.
 */
export function runRecurringInvoices(
  invoices: any[],
  genId: () => string,
  todayStr: string,
  todayDate: Date = new Date()
): { newInvoices: any[]; updatedTemplates: Record<string, any>; generatedCount: number } {
  const newInvoices: any[] = [];
  const updatedTemplates: Record<string, any> = {};

  for (const invoice of invoices) {
    if (!isDue(invoice.recurring, todayDate)) continue;

    const dueDate = addInterval(todayStr, invoice.recurring.frequency === 'weekly' ? 'weekly' : invoice.recurring.frequency);
    const clone = {
      ...invoice,
      id: genId(),
      number: `${invoice.number.replace(/-R\d+$/, '')}-R${(invoice.recurring.generatedCount || 0) + 1}`,
      date: todayStr,
      dueDate,
      status: 'draft',
      createdAt: todayStr,
      paidAt: '',
      paymentMethod: '',
      recurring: undefined, // the generated copy is a normal one-off invoice, not itself a template
      generatedFromRecurringId: invoice.id,
    };
    newInvoices.push(clone);

    updatedTemplates[invoice.id] = {
      ...invoice,
      recurring: {
        ...invoice.recurring,
        nextRunDate: addInterval(invoice.recurring.nextRunDate, invoice.recurring.frequency),
        generatedCount: (invoice.recurring.generatedCount || 0) + 1,
      },
    };
  }

  return { newInvoices, updatedTemplates, generatedCount: newInvoices.length };
}
