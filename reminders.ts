// =====================================================================
// VELYNK · SMART INVOICE REMINDERS
// =====================================================================
// Inspired by QuickBooks/FreshBooks "smart reminders", scoped to what can
// actually ship without a vendor integration: we compute WHO needs a
// nudge and WHEN, and generate a ready-to-send message. Sending itself
// uses `mailto:` and WhatsApp's `wa.me` click-to-chat links, which work
// today with zero API keys, zero approval process, and zero ongoing
// cost - unlike the WhatsApp Business Platform's send API (needs a Meta
// approval + message template) or a transactional email provider (needs
// a paid plan). When you're ready for fully automated, no-click sending,
// swap `buildMailtoLink`/`buildWhatsAppLink` for real API calls behind
// functions/api/send-reminder.ts - everything else here stays the same.
// =====================================================================

export type ReminderStage = 'upcoming' | 'due_today' | 'overdue_mild' | 'overdue_severe';

export interface ReminderInfo {
  invoice: any;
  client: any;
  stage: ReminderStage;
  daysUntilDue: number; // negative if overdue
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / DAY_MS);
}

/** Invoices that are neither paid nor a draft still awaiting the client to be sent count for reminders. */
function isReminderEligible(invoice: any): boolean {
  return invoice.status && invoice.status !== 'paid' && invoice.status !== 'draft' && invoice.status !== 'void' && invoice.status !== 'cancelled';
}

export function getReminderStage(invoice: any, todayDate: Date = new Date()): ReminderStage | null {
  if (!isReminderEligible(invoice) || !invoice.dueDate) return null;
  const due = new Date(invoice.dueDate);
  const diff = daysBetween(due, todayDate); // days until due (negative = overdue)
  if (diff > 3) return null; // not yet worth surfacing
  if (diff > 0) return 'upcoming'; // due within the next 1-3 days
  if (diff === 0) return 'due_today';
  if (diff >= -14) return 'overdue_mild'; // up to 2 weeks late
  return 'overdue_severe'; // 2+ weeks late
}

export const REMINDER_STAGE_LABEL: Record<ReminderStage, string> = {
  upcoming: 'Due soon',
  due_today: 'Due today',
  overdue_mild: 'Overdue',
  overdue_severe: 'Seriously overdue',
};

export const REMINDER_STAGE_COLOR: Record<ReminderStage, string> = {
  upcoming: 'bg-amber-100 text-amber-700',
  due_today: 'bg-orange-100 text-orange-700',
  overdue_mild: 'bg-rose-100 text-rose-700',
  overdue_severe: 'bg-red-200 text-red-800',
};

/**
 * A reminder is only re-surfaced once per day per stage, so the follow-up
 * list doesn't nag about an invoice you already sent a reminder for this
 * morning - but it WILL resurface if the invoice escalates to a worse
 * stage (e.g. upcoming -> overdue), since that's genuinely new information.
 */
export function needsReminderNow(invoice: any, stage: ReminderStage, todayDate: Date = new Date()): boolean {
  if (!invoice.lastReminderSentAt || invoice.lastReminderStage !== stage) return true;
  const last = new Date(invoice.lastReminderSentAt);
  return daysBetween(todayDate, last) >= 1;
}

export function getInvoicesNeedingReminder(invoices: any[], clients: any[], todayDate: Date = new Date()): ReminderInfo[] {
  const out: ReminderInfo[] = [];
  for (const invoice of invoices) {
    const stage = getReminderStage(invoice, todayDate);
    if (!stage || !needsReminderNow(invoice, stage, todayDate)) continue;
    const client = clients.find((c: any) => c.id === invoice.clientId);
    const due = new Date(invoice.dueDate);
    out.push({ invoice, client, stage, daysUntilDue: daysBetween(due, todayDate) });
  }
  // Worst first: severe overdue > mild overdue > due today > upcoming.
  const order: ReminderStage[] = ['overdue_severe', 'overdue_mild', 'due_today', 'upcoming'];
  return out.sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage));
}

/**
 * Invoice total including per-line tax and discount.
 *
 * Exported because the collections view (statements, ageing, WhatsApp
 * drafts) must use exactly the same arithmetic as the reminder engine -
 * two implementations of a total is how a statement stops reconciling.
 */
export function invoiceTotal(invoice: any): number {
  return (invoice.items || []).reduce((s: number, i: any) => {
    const line = (i.quantity || 0) * (i.rate || 0);
    const tax = (line * (i.taxRate || 0)) / 100;
    const discount = i.discount || 0;
    return s + line + tax - discount;
  }, 0);
}

export function buildReminderMessage(
  info: ReminderInfo,
  business: any,
  fmt: (n: number) => string
): { subject: string; body: string; whatsappText: string } {
  const { invoice, client, stage } = info;
  const total = fmt(invoiceTotal(invoice));
  const clientName = client?.name || 'there';
  const businessName = business?.businessName || 'us';

  const tone: Record<ReminderStage, string> = {
    upcoming: `just a friendly heads-up that invoice ${invoice.number} for ${total} is due on ${invoice.dueDate}.`,
    due_today: `invoice ${invoice.number} for ${total} is due today. If you've already paid, please disregard this message.`,
    overdue_mild: `invoice ${invoice.number} for ${total} was due on ${invoice.dueDate} and is now overdue. Could you let us know when we can expect payment?`,
    overdue_severe: `invoice ${invoice.number} for ${total} has been outstanding since ${invoice.dueDate}. Please reach out if there's anything preventing payment so we can help resolve it.`,
  };

  const body = `Hi ${clientName},\n\nThis is ${tone[stage]}\n\nThanks for your business!\n${businessName}`;
  return {
    subject: `Reminder: Invoice ${invoice.number}${stage.startsWith('overdue') ? ' (overdue)' : ''}`,
    body,
    whatsappText: body,
  };
}

export function buildMailtoLink(clientEmail: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(clientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Client-side click-to-chat link - works with any phone number, no WhatsApp Business API needed. */
export function buildWhatsAppLink(clientPhone: string, text: string): string {
  const digitsOnly = (clientPhone || '').replace(/[^\d]/g, '');
  return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(text)}`;
}
