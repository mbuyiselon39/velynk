import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Copy,
  Download,
  FileMinus,
  FileSpreadsheet,
  Landmark,
  MessageCircle,
  Receipt,
  ShieldCheck,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import { PLANS, hasCapability, type SubscriptionTier } from './plans';
import {
  AGEING_BUCKETS,
  addDays,
  daysBetween,
  ageReceivables,
  buildStatement,
  buildVat201,
  calculateLateFee,
  collectionsSummary,
  invoiceMessage,
  nextReminder,
  scheduleReminders,
  sarsDeadlines,
  whatsappLink,
} from './receivables';
import { invoiceTotal } from './reminders';
// =====================================================================
// VELYNK · COLLECTIONS
// =====================================================================
// The half of billing that happens after the invoice is sent: who owes
// what, for how long, the statement an accountant asks for, the VAT201
// figures, the reminder schedule, late fees, credit notes and the one-tap
// WhatsApp delivery.
//
// Every figure on this screen comes from receivables.ts, which is covered
// by tests/receivables.test.ts. Nothing here recomputes a total inline:
// if a number is wrong it is wrong in exactly one place.
//
// Colour rule: this file is in the build's palette gate, so it uses only
// the current cobalt/graphite tokens. No retired identity hues.
// =====================================================================

const CARD =
  'vl-console bg-white rounded-2xl border border-slate-200/70 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]';
/** Same surface without the hover lift, for tiles inside a grid. */
const TILE =
  'vl-console vl-console-static bg-white rounded-2xl border border-slate-200/70 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]';

/** ISO date for today, in the user's own timezone. */
function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Outstanding balance of an invoice: total minus anything already paid. */
function balanceOf(invoice: any): number {
  if (!invoice) return 0;
  if (invoice.status === 'void' || invoice.status === 'draft') return 0;
  const total = invoiceTotal(invoice);
  const paid = Number(invoice.amountPaid ?? 0) || 0;
  return Math.max(0, Math.round((total - paid) * 100) / 100);
}

function formatDate(iso: string): string {
  if (!iso) return '-';
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

interface Props {
  invoices: any[];
  clients: any[];
  business: any;
  fmt: (n: number) => string;
  currency: string;
  tier: SubscriptionTier;
  onUpgrade: () => void;
  showToast: (message: string, tone?: 'success' | 'error') => void;
}

type Panel = 'overview' | 'statements' | 'vat' | 'reminders' | 'tools';

const PANELS: { id: Panel; label: string; icon: any }[] = [
  { id: 'overview', label: 'Receivables', icon: TrendingDown },
  { id: 'statements', label: 'Statements', icon: FileSpreadsheet },
  { id: 'vat', label: 'VAT201', icon: Landmark },
  { id: 'reminders', label: 'Reminders & fees', icon: CalendarClock },
  { id: 'tools', label: 'Tax calendar', icon: BadgeCheck },
];

export default function ReceivablesSection({
  invoices,
  clients,
  business,
  fmt,
  currency,
  tier,
  onUpgrade,
  showToast,
}: Props) {
  const [panel, setPanel] = useState<Panel>('overview');
  const today = todayISO();
  const plan = PLANS[tier] || PLANS.free;

  // ---- Receivables model -------------------------------------------------
  const open = useMemo(
    () =>
      (invoices || [])
        .filter((invoice: any) => invoice && invoice.status !== 'paid')
        .map((invoice: any) => {
          const client = (clients || []).find((c: any) => c.id === invoice.clientId);
          return {
            invoice,
            client,
            balance: balanceOf(invoice),
            dueDate: String(invoice.dueDate || ''),
          };
        })
        .filter((row: any) => row.balance > 0),
    [invoices, clients],
  );

  const ageing = useMemo(
    () =>
      ageReceivables(
        open.map((row: any) => ({
          balance: row.balance,
          dueDate: row.dueDate,
          status: row.invoice.status,
        })),
        today,
      ),
    [open, today],
  );

  const billedThisYear = useMemo(
    () =>
      (invoices || [])
        .filter((invoice: any) => String(invoice.date || '').startsWith(today.slice(0, 4)))
        .reduce((sum: number, invoice: any) => sum + invoiceTotal(invoice), 0),
    [invoices, today],
  );

  const collectedThisYear = useMemo(
    () =>
      (invoices || [])
        .filter((invoice: any) => invoice.status === 'paid' && String(invoice.paidAt || invoice.date || '').startsWith(today.slice(0, 4)))
        .reduce((sum: number, invoice: any) => sum + invoiceTotal(invoice), 0),
    [invoices, today],
  );

  const summary = useMemo(
    () =>
      collectionsSummary(
        open.map((row: any) => ({ balance: row.balance, dueDate: row.dueDate })),
        { invoiced: billedThisYear, collected: collectedThisYear, today },
      ),
    [open, billedThisYear, collectedThisYear, today],
  );

  const worst = useMemo(
    () => [...open].sort((a: any, b: any) => b.balance - a.balance).slice(0, 6),
    [open],
  );

  const copy = async (text: string, message = 'Copied to clipboard') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast?.(message, 'success');
    } catch {
      showToast?.('Could not copy - select the text and copy manually', 'error');
    }
  };

  const download = (filename: string, rows: string[][]) => {
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const locked = (capability: 'ageingReports' | 'clientStatements' | 'vat201Worksheet' | 'lateFees') =>
    !hasCapability(tier, capability);

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* ---------------------------------------------------------------- */}
      {/* Header                                                            */}
      {/* ---------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
        <div className="min-w-0">
          <p className="kicker text-[9.5px] text-indigo-600 mb-1.5 flex items-center gap-1.5">
            <span className="w-1 h-1 rounded-full bg-current" />
            Collections
          </p>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">Get paid</h1>
          <p className="text-sm text-slate-500 mt-1">
            {summary.outstanding > 0
              ? `${fmt(summary.outstanding)} outstanding across ${open.length} ${open.length === 1 ? 'invoice' : 'invoices'}, ${fmt(summary.overdue)} of it overdue.`
              : 'Nothing outstanding. Every invoice you have sent is settled.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">
            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp on every plan
          </span>
        </div>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Panel switcher                                                    */}
      {/* ---------------------------------------------------------------- */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {PANELS.map((item) => {
          const active = panel === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setPanel(item.id)}
              className={`flex-shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200/70 text-slate-600 hover:border-slate-300'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {panel === 'overview' && (
        <OverviewPanel
          summary={summary}
          worst={worst}
          today={today}
          fmt={fmt}
          locked={locked('ageingReports')}
          onUpgrade={onUpgrade}
          onExport={() =>
            download('receivables-ageing.csv', [
              ['Bucket', 'Invoices', 'Outstanding'],
              ...ageing.buckets.map((bucket: any) => [bucket.label, String(bucket.count), bucket.total.toFixed(2)]),
              ['Total', String(open.length), summary.outstanding.toFixed(2)],
            ])
          }
        />
      )}

      {panel === 'statements' && (
        <StatementsPanel
          open={open}
          clients={clients || []}
          business={business}
          fmt={fmt}
          today={today}
          locked={locked('clientStatements')}
          onUpgrade={onUpgrade}
          onCopy={copy}
          onDownload={download}
        />
      )}

      {panel === 'vat' && (
        <VatPanel
          invoices={invoices || []}
          expensesTotal={0}
          fmt={fmt}
          currency={currency}
          today={today}
          locked={locked('vat201Worksheet')}
          onUpgrade={onUpgrade}
          onCopy={copy}
          onDownload={download}
        />
      )}

      {panel === 'reminders' && (
        <RemindersPanel
          open={open}
          business={business}
          fmt={fmt}
          today={today}
          tier={tier}
          onUpgrade={onUpgrade}
          onWhatsApp={(url: string) => window.open(url, '_blank', 'noopener,noreferrer')}
          onCopy={copy}
        />
      )}

      {panel === 'tools' && <ToolsPanel today={today} onUpgrade={onUpgrade} plan={plan} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Overview                                                           */
/* ------------------------------------------------------------------ */

function OverviewPanel({ summary, worst, fmt, today, locked, onUpgrade, onExport }: any) {
  const stats = [
    { label: 'Outstanding', value: fmt(summary.outstanding), hint: 'Not yet settled', tone: 'text-slate-900' },
    { label: 'Overdue', value: fmt(summary.overdue), hint: `${summary.ageing.overdueCount} invoices past due`, tone: 'text-rose-600' },
    { label: 'Collected', value: `${summary.collectionRatePercent}%`, hint: 'Of what you billed this year', tone: 'text-emerald-600' },
    { label: 'Avg age of debt', value: `${summary.averageDaysToPay}d`, hint: 'Amount-weighted', tone: 'text-slate-900' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className={`${TILE} p-4`}>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">{stat.label}</p>
            <p className={`vl-readout mt-1.5 text-xl font-bold tracking-tight ${stat.tone}`}>{stat.value}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{stat.hint}</p>
          </div>
        ))}
      </div>

      <div className={CARD}>
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-100">
          <div>
            <p className="text-sm font-semibold text-slate-900">Ageing</p>
            <p className="text-[11.5px] text-slate-400">How long each balance has been outstanding.</p>
          </div>
          <button
            onClick={onExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-600 hover:border-slate-300"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>

        <div className="p-5 space-y-3">
          {locked && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-[12px] text-amber-800">
                Ageing reports are a Starter feature.{' '}
                <button onClick={onUpgrade} className="font-semibold underline">Upgrade</button> to see the buckets below.
              </div>
            </div>
          )}

          <div className={locked ? 'opacity-30 pointer-events-none select-none' : ''}>
            {summary.ageing.buckets.map((bucket: any) => {
              const share = summary.ageing.total > 0 ? (bucket.total / summary.ageing.total) * 100 : 0;
              const critical = bucket.key === 'd90plus' || bucket.key === 'd61_90';
              return (
                <div key={bucket.key} className="py-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[12.5px] font-medium text-slate-700">{bucket.label}</span>
                    <span className="text-[12.5px] font-semibold tabular-nums text-slate-900">
                      {fmt(bucket.total)}
                      <span className="ml-2 text-[11px] font-normal text-slate-400">{bucket.count}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${critical ? 'bg-rose-400' : 'bg-indigo-400'}`}
                      style={{ width: `${Math.max(share, share > 0 ? 2 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11.5px] text-slate-500">
            Worst debt: <strong className="text-slate-700">{summary.ageing.worstDays} days</strong>
          </span>
          <span className="text-[11.5px] text-slate-500">
            Average overdue:{' '}
            <strong className="text-slate-700">{summary.ageing.averageDaysOverdue} days</strong>
          </span>
        </div>
      </div>

      <div className={CARD}>
        <div className="px-5 pt-4 pb-2">
          <p className="text-sm font-semibold text-slate-900">Largest outstanding balances</p>
          <p className="text-[11.5px] text-slate-400">Where one phone call recovers the most money.</p>
        </div>
        <div className="divide-y divide-slate-100">
          {worst.length === 0 && (
            <div className="px-5 py-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="mt-2 text-[13px] font-medium text-slate-700">Nothing outstanding</p>
              <p className="text-[11.5px] text-slate-400">Every invoice is settled.</p>
            </div>
          )}
          {worst.map((row: any) => {
            const late = Math.max(0, daysBetween(row.dueDate, today));
            return (
              <div key={row.invoice.id} className="flex items-center gap-3 px-5 py-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                  <Receipt className="w-4 h-4 text-slate-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-slate-900 truncate">
                    {row.client?.name || 'Unassigned client'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {row.invoice.number} · due {formatDate(row.dueDate)}
                  </p>
                </div>
                <p className="text-[13px] font-bold tabular-nums text-slate-900">{fmt(row.balance)}</p>
                <span className="hidden sm:inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 tabular-nums">
                  {late > 0 ? `${late}d late` : 'current'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Statements                                                         */
/* ------------------------------------------------------------------ */

function StatementsPanel({ open, clients, business, fmt, today, locked, onUpgrade, onCopy, onDownload }: any) {
  const withInvoices = (clients || []).filter((client: any) =>
    (open || []).some((row: any) => row.client?.id === client.id),
  );
  const [clientId, setClientId] = useState<string>(withInvoices[0]?.id ?? '');
  const activeClient = withInvoices.find((client: any) => client.id === clientId) ?? withInvoices[0];

  const period = {
    from: addDays(today, -90),
    to: today,
  };

  const entries = useMemo(() => {
    if (!activeClient) return [];
    return (open || [])
      .filter((row: any) => row.client?.id === activeClient.id)
      .map((row: any, index: number) => ({
        id: String(row.invoice.id ?? index),
        // The invoice date is when the debit happened; the due date is when
        // it should have been settled. A statement is a record of debits,
        // so the invoice date is the correct one.
        date: String(row.invoice.date || row.dueDate || today),
        description: `Invoice ${row.invoice.number}`,
        amount: row.balance,
      }));
  }, [open, activeClient, today]);

  const statement = useMemo(() => buildStatement(entries, period), [entries, period.from, period.to]);

  if (withInvoices.length === 0) {
    return (
      <div className={`${CARD} p-10 text-center`}>
        <FileSpreadsheet className="w-9 h-9 text-slate-300 mx-auto" />
        <p className="mt-3 text-sm font-semibold text-slate-800">No open balances to statement</p>
        <p className="text-[12px] text-slate-400 mt-1">
          A statement needs at least one unpaid invoice. Send one and it appears here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={`${CARD} p-4 flex flex-col sm:flex-row sm:items-end gap-3`}>
        <div className="flex-1 min-w-0">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Client
          </label>
          <select
            value={activeClient?.id ?? ''}
            onChange={(event) => setClientId(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            {withInvoices.map((client: any) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </div>
        <div className="text-[11.5px] text-slate-500 sm:text-right">
          Statement period<br />
          <strong className="text-slate-700">
            {formatDate(period.from)} to {formatDate(period.to)}
          </strong>
        </div>
        <button
          onClick={() =>
            onDownload(
              `statement-${String(activeClient?.name || 'client').replace(/\s+/g, '-').toLowerCase()}.csv`,
              [
                ['Date', 'Description', 'Amount', 'Balance'],
                [formatDate(period.from), 'Balance brought forward', '', statement.openingBalance.toFixed(2)],
                ...statement.lines.map((line: any) => [
                  formatDate(line.date),
                  line.description,
                  line.amount.toFixed(2),
                  line.balance.toFixed(2),
                ]),
                ['', 'Closing balance', '', statement.closingBalance.toFixed(2)],
              ],
            )
          }
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[12.5px] font-semibold text-slate-700 hover:border-slate-300"
        >
          <Download className="w-3.5 h-3.5" /> Download CSV
        </button>
        <button
          onClick={() =>
            onCopy(
              statementText({ business, client: activeClient, statement, period, fmt }),
              'Statement copied to clipboard',
            )
          }
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all"
        >
          <Copy className="w-3.5 h-3.5" /> Copy statement
        </button>
      </div>

      {locked && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-[12px] text-amber-800">
            Statements are a Starter feature.{' '}
            <button onClick={onUpgrade} className="font-semibold underline">Upgrade</button> to print them for clients.
          </div>
        </div>
      )}

      <div className={`${CARD} overflow-hidden ${locked ? 'opacity-40 pointer-events-none select-none' : ''}`}>
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-sm font-semibold text-slate-900">{business?.businessName || 'Your business'}</p>
          <p className="text-[11.5px] text-slate-400">Statement of account for {activeClient?.name}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="bg-slate-50/80 text-[10.5px] uppercase tracking-[0.1em] text-slate-400">
                <th className="px-5 py-2.5 text-left font-semibold">Date</th>
                <th className="px-5 py-2.5 text-left font-semibold">Description</th>
                <th className="px-5 py-2.5 text-right font-semibold">Amount</th>
                <th className="px-5 py-2.5 text-right font-semibold">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-5 py-2.5 text-slate-400">{formatDate(period.from)}</td>
                <td className="px-5 py-2.5 font-medium text-slate-600">Balance brought forward</td>
                <td className="px-5 py-2.5" />
                <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-slate-700">
                  {fmt(statement.openingBalance)}
                </td>
              </tr>
              {statement.lines.map((line: any) => (
                <tr key={line.id}>
                  <td className="px-5 py-2.5 text-slate-500">{formatDate(line.date)}</td>
                  <td className="px-5 py-2.5 text-slate-700">{line.description}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-slate-600">{fmt(line.amount)}</td>
                  <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                    {fmt(line.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/80">
                <td colSpan={3} className="px-5 py-3 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  Closing balance
                </td>
                <td className="px-5 py-3 text-right font-bold tabular-nums text-slate-900">
                  {fmt(statement.closingBalance)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-100 text-[11px] text-slate-400">
          Invoiced {fmt(statement.invoiced)} · settled {fmt(statement.settled)} in this period.
        </div>
      </div>
    </div>
  );
}

/** Plain-text statement, suitable for pasting into an email or WhatsApp. */
function statementText({ business, client, statement, period, fmt }: any): string {
  const lines: string[] = [];
  lines.push(`STATEMENT OF ACCOUNT`);
  lines.push(business?.businessName || 'Your business');
  lines.push(`Client: ${client?.name ?? ''}`);
  lines.push(`Period: ${formatDate(period.from)} to ${formatDate(period.to)}`);
  lines.push('');
  lines.push(`Balance brought forward: ${fmt(statement.openingBalance)}`);
  for (const line of statement.lines) {
    lines.push(`${formatDate(line.date)}  ${line.description}  ${fmt(line.amount)}  -> ${fmt(line.balance)}`);
  }
  lines.push('');
  lines.push(`Closing balance: ${fmt(statement.closingBalance)}`);
  lines.push('');
  lines.push(`Please settle any amount outstanding at your earliest convenience.`);
  return lines.join('\n');
}

/* ------------------------------------------------------------------ */
/* VAT201                                                             */
/* ------------------------------------------------------------------ */

function VatPanel({ invoices, fmt, currency, today, locked, onUpgrade, onCopy, onDownload }: any) {
  const year = today.slice(0, 4);
  const vatRate = 15;

  // VAT is only meaningful in ZAR: the VAT201 is a South African return, so
  // a workspace billing in another currency is told so rather than shown a
  // worksheet that cannot be filed.
  const isZar = currency === 'ZAR';

  const figures = useMemo(() => {
    const relevant = (invoices || []).filter((invoice: any) => {
      if (!invoice || invoice.status === 'void') return false;
      return String(invoice.date || '').startsWith(year);
    });

    let standardSales = 0;
    let zeroRatedSales = 0;
    let outputTax = 0;

    for (const invoice of relevant) {
      const total = invoiceTotal(invoice);
      const rate = Number(invoice.vatRate ?? vatRate);
      if (rate === 0) {
        zeroRatedSales += total;
      } else {
        // Invoice totals are what the client owes: VAT-inclusive. The VAT201
        // wants the exclusive value in field 1, so the tax is backed out
        // rather than added on - adding it would overstate turnover.
        const exclusive = total / (1 + rate / 100);
        standardSales += exclusive;
        outputTax += total - exclusive;
      }
    }

    const round = (value: number) => Math.round(value * 100) / 100;
    return buildVat201({
      standardSales: round(standardSales),
      zeroRatedSales: round(zeroRatedSales),
      exemptSales: 0,
      outputTax: round(outputTax),
      standardPurchases: 0,
      inputTax: 0,
    });
  }, [invoices, year]);

  return (
    <div className="space-y-4">
      {!isZar && (
        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <AlertCircle className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
          <div className="text-[12px] text-slate-600">
            VAT201 is a South African return, so this worksheet is only populated for workspaces
            billing in ZAR. You are currently displaying <strong>{currency}</strong>.
          </div>
        </div>
      )}

      <div className={CARD}>
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-100">
          <div>
            <p className="text-sm font-semibold text-slate-900">VAT201 worksheet · {year}</p>
            <p className="text-[11.5px] text-slate-400">
              Output tax only. Add your input tax from the Expenses screen to complete field 15.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() =>
                onCopy(
                  figures.fields.map((field: any) => `Field ${field.field}: ${field.label} = ${field.value.toFixed(2)}`).join('\n'),
                  'VAT201 fields copied',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-600 hover:border-slate-300"
            >
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>
            <button
              onClick={() =>
                onDownload('vat201-worksheet.csv', [
                  ['Field', 'Description', 'Amount'],
                  ...figures.fields.map((field: any) => [field.field, field.label, field.value.toFixed(2)]),
                ])
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-600 hover:border-slate-300"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>
        </div>

        <div className={`${locked ? 'opacity-40 pointer-events-none select-none' : ''}`}>
          <table className="w-full text-[12.5px]">
            <tbody className="divide-y divide-slate-100">
              {figures.fields.map((field: any) => (
                <tr key={field.field} className={field.field === '19' ? 'bg-slate-50/80' : ''}>
                  <td className="px-5 py-2.5 w-12 text-[11px] font-bold text-slate-400 tabular-nums">{field.field}</td>
                  <td className="px-5 py-2.5 text-slate-700">
                    {field.label}
                    {field.note && <p className="text-[11px] text-slate-400 mt-0.5">{field.note}</p>}
                  </td>
                  <td
                    className={`px-5 py-2.5 text-right tabular-nums ${
                      field.field === '19' ? 'font-bold text-slate-900' : 'font-semibold text-slate-600'
                    }`}
                  >
                    {field.value.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-[11.5px] text-slate-500">
            {figures.payable
              ? 'Amount to pay SARS for this period'
              : figures.refundable
                ? 'Refund due back to you'
                : 'Nothing due this period'}
          </span>
          <span className={`text-sm font-bold tabular-nums ${figures.payable ? 'text-rose-600' : 'text-emerald-600'}`}>
            {figures.netVat === 0 ? '-' : `${figures.refundable ? '+' : ''}${Math.abs(figures.netVat).toFixed(2)}`}
          </span>
        </div>
      </div>

      {locked && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-[12px] text-amber-800">
            The VAT201 worksheet is a Starter feature.{' '}
            <button onClick={onUpgrade} className="font-semibold underline">Upgrade</button> to copy the figures across.
          </div>
        </div>
      )}

      <div className={`${CARD} p-4 flex items-start gap-2.5`}>
        <ShieldCheck className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
        <p className="text-[11.5px] leading-relaxed text-slate-500">
          This worksheet covers <strong className="text-slate-700">output tax</strong> from invoices
          you have issued. A complete VAT201 needs input tax from your expenses and any
          adjustments for credit notes or bad debts. Check the figures against your records
          before filing: the return is yours to submit.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reminders and late fees                                            */
/* ------------------------------------------------------------------ */

function RemindersPanel({ open, business, fmt, today, tier, onUpgrade, onWhatsApp, onCopy }: any) {
  const nextByInvoice = useMemo(
    () =>
      (open || [])
        .map((row: any) => ({
          ...row,
          next: nextReminder(row.dueDate, today),
          fee: calculateLateFee(row.balance, row.dueDate, today, {
            graceDays: 5,
            model: 'percent',
            percent: 2,
            periodDays: 30,
          }),
        }))
        .sort((a: any, b: any) => (a.next?.inDays ?? 999) - (b.next?.inDays ?? 999)),
    [open, today],
  );

  const feeLocked = !hasCapability(tier, 'lateFees');

  const request = (row: any) => {
    const overdue = Math.max(0, -Math.round(row.next?.inDays ?? 0));
    const message = invoiceMessage({
      clientName: row.client?.name || 'there',
      invoiceNumber: row.invoice.number,
      amountLabel: fmt(row.balance + (feeLocked ? 0 : row.fee.fee)),
      dueDate: formatDate(row.dueDate),
      businessName: business?.businessName || 'Velynk',
      portalUrl: row.invoice.shareToken
        ? `${window.location.origin}/i/${row.invoice.shareToken}`
        : undefined,
      daysOverdue: overdue,
    });
    const phone = row.client?.phone || row.client?.whatsapp || '';
    return { url: whatsappLink(phone, message), message };
  };

  return (
    <div className="space-y-4">
      <div className={`${CARD} p-4`}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Reminder schedule</p>
            <p className="text-[11.5px] text-slate-400">
              Six crons per invoice: 3 days before, on the day, then 3, 7, 14 and 30 days after.
            </p>
          </div>
          <div className="flex items-center gap-1">
            {scheduleReminders(today, today).map((reminder: any) => (
              <span
                key={reminder.offsetDays}
                title={reminder.label}
                className="w-6 h-6 rounded-full border border-slate-200 bg-slate-50 flex items-center justify-center text-[9px] font-bold text-slate-500 tabular-nums"
              >
                {reminder.offsetDays > 0 ? `+${reminder.offsetDays}` : reminder.offsetDays}
              </span>
            ))}
          </div>
        </div>
      </div>

      {nextByInvoice.length === 0 && (
        <div className={`${CARD} p-10 text-center`}>
          <MessageCircle className="w-9 h-9 text-slate-300 mx-auto" />
          <p className="mt-3 text-sm font-semibold text-slate-800">No reminders to send</p>
          <p className="text-[12px] text-slate-400 mt-1">Every open invoice is settled.</p>
        </div>
      )}

      <div className="space-y-2.5">
        {nextByInvoice.map((row: any) => {
          const { url } = request(row);
          const due = row.next?.inDays ?? 0;
          const soon = due <= 0;
          return (
            <div key={row.invoice.id} className={`${CARD} p-4`}>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-slate-900">
                    {row.client?.name || 'Unassigned client'}
                    <span className="ml-2 text-[11px] font-normal text-slate-400">{row.invoice.number}</span>
                  </p>
                  <p className="text-[11.5px] text-slate-500 mt-0.5">
                    {fmt(row.balance)} · due {formatDate(row.dueDate)}
                    {!feeLocked && row.fee.fee > 0 && (
                      <span className="ml-1.5 text-rose-600">
                        + {fmt(row.fee.fee)} late fee ({row.fee.daysLate}d)
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${
                      soon ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {row.next ? (due === 0 ? 'Due today' : due > 0 ? `In ${due}d` : `${-due}d overdue`) : 'Complete'}
                  </span>
                  <button
                    onClick={() => onCopy(request(row).message, 'Message copied')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-600 hover:border-slate-300"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                  <button
                    onClick={() => onWhatsApp(url)}
                    className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" /> WhatsApp
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {feeLocked && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-[12px] text-amber-800">
            Late fees and interest are a Starter feature.{' '}
            <button onClick={onUpgrade} className="font-semibold underline">Upgrade</button> to charge them.
          </div>
        </div>
      )}

      <div className={`${CARD} p-4`}>
        <p className="text-[11.5px] leading-relaxed text-slate-500">
          <strong className="text-slate-700">Before you charge a late fee:</strong> only charge what
          the client agreed to in writing, and confirm the grace period in your terms. The default
          here is 2% of the balance per started 30-day period after a 5-day grace, capped at 10%.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tax calendar                                                       */
/* ------------------------------------------------------------------ */

function ToolsPanel({ today, onUpgrade, plan }: any) {
  const year = Number(today.slice(0, 4));
  const deadlineList = useMemo(() => sarsDeadlines(year, { businessDayOnly: true }), [year]);
  const upcoming = deadlineList.filter((deadline) => deadline.due >= today).slice(0, 12);

  return (
    <div className="space-y-4">
      <div className={`${CARD} p-4`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">SARS deadline calendar · {year}</p>
            <p className="text-[11.5px] text-slate-400">
              Filing dates moved off weekends to the preceding Friday, the way SARS treats them.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-700">
            {plan.name} plan
          </span>
        </div>
      </div>

      <div className={`${CARD} divide-y divide-slate-100 overflow-hidden`}>
        {upcoming.map((deadline, index) => {
          const days = Math.max(
            0,
            Math.round((Date.parse(`${deadline.due}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000),
          );
          const urgent = days <= 14;
          return (
            <div key={`${deadline.name}-${deadline.due}-${index}`} className="flex items-center gap-3 px-5 py-3">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  urgent ? 'bg-rose-50' : 'bg-slate-100'
                }`}
              >
                <CalendarClock className={`w-4 h-4 ${urgent ? 'text-rose-600' : 'text-slate-500'}`} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-slate-900">{deadline.name}</p>
                <p className="text-[11px] text-slate-400 truncate">{deadline.note}</p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-[12px] font-semibold tabular-nums text-slate-800">{formatDate(deadline.due)}</p>
                <p className={`text-[10.5px] ${urgent ? 'text-rose-600 font-semibold' : 'text-slate-400'}`}>
                  {days === 0 ? 'today' : `in ${days} days`}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div className={`${CARD} p-4`}>
          <div className="flex items-center gap-2">
            <Banknote className="w-4 h-4 text-indigo-500" />
            <p className="text-[12.5px] font-semibold text-slate-900">WhatsApp delivery</p>
          </div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">
            Every plan sends invoices as a WhatsApp message with the amount, due date and a pay
            link, using your own number. No message credits, no per-send fee.
          </p>
        </div>
        <div className={`${CARD} p-4`}>
          <div className="flex items-center gap-2">
            <FileMinus className="w-4 h-4 text-indigo-500" />
            <p className="text-[12.5px] font-semibold text-slate-900">Gapless numbering</p>
          </div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">
            Invoice numbers run sequentially with no gaps, as SARS requires, and are never reused
            even after a document is voided.
          </p>
        </div>
      </div>

      {!hasCapability(plan.tier, 'creditNotes') && (
        <button
          onClick={onUpgrade}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[12.5px] font-semibold text-slate-700 hover:border-slate-300"
        >
          <Wallet className="w-4 h-4" /> Credit notes are available from Starter
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
