import { useMemo, useState } from 'react';
import html2pdf from 'html2pdf.js';
import {
  Plus, Trash2, Download, Printer, Share2, Save, X, UserPlus,
  Lock, ChevronDown, Copy, FileText,
} from 'lucide-react';
import { INVOICE_TEMPLATES, renderInvoiceWithTemplate, type InvoiceLineItem } from '../lib/invoiceTemplates';
import type { SubscriptionTier } from '../lib/plans';

// ---------------------------------------------------------------------
// Lightweight local form controls (kept self-contained so this component
// has zero dependency on App.tsx internals).
// ---------------------------------------------------------------------
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</label>
      {children}
    </div>
  );
}
const inputCls = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 transition-all';

const currencies = [
  { code: 'USD', symbol: '$' }, { code: 'EUR', symbol: '\u20ac' }, { code: 'GBP', symbol: '\u00a3' },
  { code: 'ZAR', symbol: 'R' }, { code: 'INR', symbol: '\u20b9' }, { code: 'JPY', symbol: '\u00a5' },
  { code: 'CAD', symbol: 'C$' }, { code: 'AUD', symbol: 'A$' },
];

interface InvoiceBuilderProps {
  business: any;
  clients: any[];
  setClients: (c: any[]) => void;
  tier: SubscriptionTier;
  unlockedTemplates: string[];
  onUpgradeNeeded: () => void;
  onSave: (payload: { number: string; clientId: string; date: string; dueDate: string; notes: string; terms: string; items: any[]; templateId: string; currency: string }) => void;
  onClose: () => void;
}

export default function InvoiceBuilder({ business, clients, setClients, unlockedTemplates, onUpgradeNeeded, onSave, onClose }: InvoiceBuilderProps) {
  const [clientMode, setClientMode] = useState<'existing' | 'new'>(clients.length ? 'existing' : 'new');
  const [clientId, setClientId] = useState('');
  const [buyer, setBuyer] = useState({ name: '', company: '', address: '', email: '', phone: '', taxId: '' });
  const [seller, setSeller] = useState({
    name: business?.businessName || '', address: business?.address || '',
    email: business?.email || '', phone: business?.phone || '', taxId: business?.taxId || '',
  });
  const [invoiceNumber, setInvoiceNumber] = useState(`INV-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900) + 100)}`);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [items, setItems] = useState<InvoiceLineItem[]>([{ description: '', quantity: 1, rate: 0, taxRate: 0, unit: 'hr' }]);
  const [notes, setNotes] = useState('Thank you for your business!');
  const [terms, setTerms] = useState('Payment due within 30 days.');
  const [currency, setCurrency] = useState(business?.currency || 'ZAR');
  const [templateId, setTemplateId] = useState(unlockedTemplates[0] || 'classic-ledger');
  const [showTemplates, setShowTemplates] = useState(false);

  const currencySymbol = currencies.find(c => c.code === currency)?.symbol || '$';

  const selectExistingClient = (id: string) => {
    setClientId(id);
    const c = clients.find((cl: any) => cl.id === id);
    if (c) setBuyer({ name: c.name || '', company: c.company || '', address: c.address || '', email: c.email || '', phone: c.phone || '', taxId: c.taxId || '' });
  };

  const addItem = () => setItems([...items, { description: '', quantity: 1, rate: 0, taxRate: 0, unit: 'hr' }]);
  const updateItem = (idx: number, field: keyof InvoiceLineItem, value: any) => {
    setItems(items.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  };
  const removeItem = (idx: number) => setItems(items.filter((_, i) => i !== idx));

  const { subtotal, tax, total } = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.rate) || 0), 0);
    const tax = items.reduce((s, i) => s + ((Number(i.quantity) || 0) * (Number(i.rate) || 0) * (Number(i.taxRate) || 0)) / 100, 0);
    return { subtotal, tax, total: subtotal + tax };
  }, [items]);

  const renderCtx = {
    invoiceNumber, date, dueDate,
    business: { name: seller.name || 'Your Business', address: seller.address, email: seller.email, phone: seller.phone, taxId: seller.taxId },
    client: { name: buyer.name || 'Client Name', company: buyer.company, address: buyer.address, email: buyer.email, phone: buyer.phone, taxId: buyer.taxId },
    items, notes, terms, currencySymbol,
  };

  const previewHTML = useMemo(() => renderInvoiceWithTemplate(templateId, renderCtx), [templateId, seller, buyer, invoiceNumber, date, dueDate, items, notes, terms, currencySymbol]);

  const buildPdfElement = () => {
    const el = document.createElement('div');
    el.innerHTML = previewHTML;
    return el;
  };

  const handleDownload = () => {
    const el = buildPdfElement();
    document.body.appendChild(el);
    html2pdf().set({ margin: 0, filename: `Invoice-${invoiceNumber}.pdf`, html2canvas: { scale: 2 }, jsPDF: { unit: 'pt', format: 'a4', orientation: 'portrait' } }).from(el).save().then(() => el.remove());
  };

  const handlePrint = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(previewHTML);
    w.document.close();
    setTimeout(() => w.print(), 300);
  };

  const handleShare = async () => {
    try {
      const el = buildPdfElement();
      document.body.appendChild(el);
      const blob: Blob = await html2pdf().set({ margin: 0, html2canvas: { scale: 2 }, jsPDF: { unit: 'pt', format: 'a4' } }).from(el).outputPdf('blob');
      el.remove();
      const file = new File([blob], `Invoice-${invoiceNumber}.pdf`, { type: 'application/pdf' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `Invoice ${invoiceNumber}`, text: `Invoice ${invoiceNumber} for ${buyer.name || 'client'} - Total ${currencySymbol}${total.toFixed(2)}` });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `Invoice-${invoiceNumber}.pdf`; a.click();
        navigator.clipboard?.writeText(`Invoice ${invoiceNumber} - ${currencySymbol}${total.toFixed(2)} due ${dueDate}`).catch(() => {});
      }
    } catch {
      handleDownload();
    }
  };

  const handleSaveAsClient = () => {
    if (!buyer.name) return;
    const newClient = { id: crypto.randomUUID(), ...buyer, createdAt: new Date().toISOString().split('T')[0], totalBilled: 0 };
    setClients([...clients, newClient]);
    setClientId(newClient.id);
    setClientMode('existing');
  };

  const handleSave = () => {
    onSave({
      number: invoiceNumber,
      clientId: clientMode === 'existing' ? clientId : '',
      date, dueDate, notes, terms,
      items: items.map(i => ({ id: crypto.randomUUID(), description: i.description, quantity: i.quantity, rate: i.rate, taxRate: i.taxRate, discount: 0, unit: i.unit || 'hr' })),
      templateId, currency,
    });
  };

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/40 backdrop-blur-sm flex items-stretch sm:items-center sm:p-6 justify-center animate-fadeIn">
      <div className="bg-slate-50 w-full h-full sm:h-[92vh] sm:max-w-6xl sm:rounded-[28px] overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-500" />
            <h2 className="text-base font-bold text-slate-900">Invoice Builder</h2>
            <span className="hidden sm:inline text-xs text-slate-400 ml-2">Fill in details on the left, see a live preview on the right</span>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl"><X className="w-5 h-5 text-slate-400" /></button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_1fr] overflow-hidden">
          {/* FORM */}
          <div className="overflow-y-auto p-5 space-y-5 border-r border-slate-100">
            {/* Client */}
            <div className="bg-white rounded-2xl border border-slate-100 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Bill To</h3>
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
                  <button onClick={() => setClientMode('existing')} className={`px-3 py-1 rounded-md font-medium ${clientMode === 'existing' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'}`}>Existing</button>
                  <button onClick={() => setClientMode('new')} className={`px-3 py-1 rounded-md font-medium ${clientMode === 'new' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'}`}>New</button>
                </div>
              </div>
              {clientMode === 'existing' ? (
                <Field label="Select Client">
                  <select value={clientId} onChange={e => selectExistingClient(e.target.value)} className={inputCls}>
                    <option value="">Choose a client...</option>
                    {clients.map((c: any) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` (${c.company})` : ''}</option>)}
                  </select>
                </Field>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Client Name"><input className={inputCls} value={buyer.name} onChange={e => setBuyer({ ...buyer, name: e.target.value })} placeholder="Jane Doe" /></Field>
                  <Field label="Company"><input className={inputCls} value={buyer.company} onChange={e => setBuyer({ ...buyer, company: e.target.value })} placeholder="Acme Inc." /></Field>
                  <Field label="Email"><input className={inputCls} value={buyer.email} onChange={e => setBuyer({ ...buyer, email: e.target.value })} placeholder="jane@acme.com" /></Field>
                  <Field label="Phone"><input className={inputCls} value={buyer.phone} onChange={e => setBuyer({ ...buyer, phone: e.target.value })} /></Field>
                  <div className="col-span-2"><Field label="Address"><input className={inputCls} value={buyer.address} onChange={e => setBuyer({ ...buyer, address: e.target.value })} /></Field></div>
                  <button onClick={handleSaveAsClient} className="col-span-2 flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-600 py-2 rounded-lg hover:bg-indigo-50"><UserPlus className="w-3.5 h-3.5" /> Save as new client</button>
                </div>
              )}
            </div>

            {/* Seller (from) */}
            <div className="bg-white rounded-2xl border border-slate-100 p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">From (Your Business)</h3>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Business Name"><input className={inputCls} value={seller.name} onChange={e => setSeller({ ...seller, name: e.target.value })} /></Field>
                <Field label="Tax ID"><input className={inputCls} value={seller.taxId} onChange={e => setSeller({ ...seller, taxId: e.target.value })} /></Field>
                <div className="col-span-2"><Field label="Address"><input className={inputCls} value={seller.address} onChange={e => setSeller({ ...seller, address: e.target.value })} /></Field></div>
                <Field label="Email"><input className={inputCls} value={seller.email} onChange={e => setSeller({ ...seller, email: e.target.value })} /></Field>
                <Field label="Phone"><input className={inputCls} value={seller.phone} onChange={e => setSeller({ ...seller, phone: e.target.value })} /></Field>
              </div>
            </div>

            {/* Invoice meta */}
            <div className="bg-white rounded-2xl border border-slate-100 p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Invoice Details</h3>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Invoice #"><input className={inputCls} value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} /></Field>
                <Field label="Date"><input type="date" className={inputCls} value={date} onChange={e => setDate(e.target.value)} /></Field>
                <Field label="Due Date"><input type="date" className={inputCls} value={dueDate} onChange={e => setDueDate(e.target.value)} /></Field>
              </div>
              <div className="mt-3"><Field label="Currency">
                <select className={inputCls} value={currency} onChange={e => setCurrency(e.target.value)}>
                  {currencies.map(c => <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>)}
                </select>
              </Field></div>
            </div>

            {/* Line items */}
            <div className="bg-white rounded-2xl border border-slate-100 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Line Items</h3>
                <button onClick={addItem} className="text-xs font-medium text-indigo-600 flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add item</button>
              </div>
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 space-y-2">
                    <input className={`${inputCls} text-xs`} placeholder="Description of service/product" value={item.description} onChange={e => updateItem(idx, 'description', e.target.value)} />
                    <div className="grid grid-cols-5 gap-2 items-center">
                      <input type="number" className={`${inputCls} text-xs`} placeholder="Qty" value={item.quantity} onChange={e => updateItem(idx, 'quantity', Number(e.target.value))} />
                      <input type="number" className={`${inputCls} text-xs`} placeholder="Rate" value={item.rate} onChange={e => updateItem(idx, 'rate', Number(e.target.value))} />
                      <input type="number" className={`${inputCls} text-xs`} placeholder="Tax %" value={item.taxRate} onChange={e => updateItem(idx, 'taxRate', Number(e.target.value))} />
                      <input className={`${inputCls} text-xs`} placeholder="Unit" value={item.unit} onChange={e => updateItem(idx, 'unit', e.target.value)} />
                      <button onClick={() => removeItem(idx)} disabled={items.length === 1} className="p-2 hover:bg-red-50 rounded-lg disabled:opacity-30"><Trash2 className="w-4 h-4 text-red-400" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl bg-slate-900 text-white p-4 text-sm space-y-1">
                <div className="flex justify-between text-slate-300"><span>Subtotal</span><span>{currencySymbol}{subtotal.toFixed(2)}</span></div>
                <div className="flex justify-between text-slate-300"><span>Tax</span><span>{currencySymbol}{tax.toFixed(2)}</span></div>
                <div className="flex justify-between font-bold text-lg pt-1 border-t border-white/10"><span>Total</span><span>{currencySymbol}{total.toFixed(2)}</span></div>
              </div>
            </div>

            {/* Notes */}
            <div className="bg-white rounded-2xl border border-slate-100 p-4 space-y-3">
              <Field label="Notes"><textarea className={inputCls} rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></Field>
              <Field label="Payment Terms"><input className={inputCls} value={terms} onChange={e => setTerms(e.target.value)} /></Field>
            </div>
          </div>

          {/* PREVIEW */}
          <div className="flex flex-col overflow-hidden bg-slate-100">
            <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-100 flex-shrink-0">
              <div className="relative">
                <button onClick={() => setShowTemplates(!showTemplates)} className="flex items-center gap-2 text-sm font-medium text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-50 border border-slate-200">
                  {INVOICE_TEMPLATES.find(t => t.id === templateId)?.name} <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {showTemplates && (
                  <div className="absolute top-full left-0 mt-1 w-72 bg-white rounded-2xl shadow-xl border border-slate-100 p-2 z-20 max-h-80 overflow-y-auto">
                    {INVOICE_TEMPLATES.map(t => {
                      const unlocked = unlockedTemplates.includes(t.id);
                      return (
                        <button key={t.id} onClick={() => { if (unlocked) { setTemplateId(t.id); setShowTemplates(false); } else { onUpgradeNeeded(); setShowTemplates(false); } }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-sm flex items-center justify-between gap-2 hover:bg-slate-50 ${templateId === t.id ? 'bg-indigo-50' : ''}`}>
                          <span><span className="font-medium text-slate-800">{t.name}</span><span className="block text-[11px] text-slate-400">{t.description}</span></span>
                          {!unlocked && <Lock className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="flex gap-1.5">
                <button onClick={handlePrint} className="p-2 hover:bg-slate-100 rounded-lg" title="Print"><Printer className="w-4 h-4 text-slate-500" /></button>
                <button onClick={handleShare} className="p-2 hover:bg-slate-100 rounded-lg" title="Share"><Share2 className="w-4 h-4 text-slate-500" /></button>
                <button onClick={handleDownload} className="p-2 hover:bg-slate-100 rounded-lg" title="Download PDF"><Download className="w-4 h-4 text-slate-500" /></button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 sm:p-8 flex justify-center">
              <div className="bg-white shadow-xl rounded-lg overflow-hidden" style={{ width: '100%', maxWidth: 720 }}>
                <iframe title="Invoice preview" srcDoc={previewHTML} className="w-full border-0" style={{ height: 900 }} />
              </div>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-white border-t border-slate-100 flex-shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400"><Copy className="w-3.5 h-3.5" /> Your data stays private and is saved to your account.</div>
          <div className="flex gap-2 ml-auto">
            <button onClick={onClose} className="rounded-xl border-2 border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
            <button onClick={handleSave} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg flex items-center gap-2"><Save className="w-4 h-4" /> Save Invoice</button>
          </div>
        </div>
      </div>
    </div>
  );
}
