import { useEffect, useState } from 'react';
import html2pdf from 'html2pdf.js';
import { Download, AlertCircle, Loader2 } from 'lucide-react';
import { renderInvoiceWithTemplate } from './invoiceTemplates';

// Reads the token straight out of the URL (/invoice/<token>) - this
// component is rendered by main.tsx in place of the whole app, with no
// Supabase auth context needed, since the point is that the viewer is
// NOT signed in.
function getTokenFromPath(): string | null {
  const match = window.location.pathname.match(/\/invoice\/([^/]+)/);
  return match ? match[1] : null;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  ZAR: 'R', USD: '$', EUR: '\u20AC', GBP: '\u00A3', NGN: '\u20A6', KES: 'KSh', GHS: 'GH\u20B5', INR: '\u20B9',
};

export default function PublicInvoiceView() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    const token = getTokenFromPath();
    if (!token) { setError('This link is missing an invoice reference.'); setLoading(false); return; }
    fetch(`/api/public-invoice?token=${encodeURIComponent(token)}`)
      .then(res => res.json())
      .then(result => {
        if (!result.success) { setError(result.error || 'Could not load this invoice.'); return; }
        setData(result.data);
      })
      .catch(() => setError('Could not load this invoice - please check your connection and try again.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="vl-public-invoice-geniai min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="vl-public-invoice-geniai min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="max-w-sm text-center">
          <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-4" />
          <h1 className="text-lg font-semibold text-slate-900 mb-1">Invoice not found</h1>
          <p className="text-sm text-slate-500">{error}</p>
        </div>
      </div>
    );
  }

  const currencySymbol = CURRENCY_SYMBOLS[data.business?.currency] || data.business?.currency || 'R';
  const html = renderInvoiceWithTemplate('classic-ledger', {
    invoiceNumber: data.invoiceNumber,
    date: data.date,
    dueDate: data.dueDate,
    status: data.status,
    business: {
      name: data.business?.business_name || '',
      address: data.business?.address || '',
      email: data.business?.email || '',
      phone: data.business?.phone || '',
      taxId: data.business?.tax_id || '',
      website: data.business?.website || '',
    },
    client: {
      name: data.client?.name || '',
      company: data.client?.company || '',
      address: data.client?.address || '',
      email: data.client?.email || '',
      phone: data.client?.phone || '',
      taxId: data.client?.tax_id || '',
    },
    items: (data.items || []).map((i: any) => ({
      description: i.description, quantity: i.quantity, rate: i.rate, taxRate: i.tax_rate, discount: i.discount, unit: i.unit,
    })),
    notes: data.notes || '',
    terms: data.terms || '',
    currencySymbol,
  });

  const downloadPDF = () => {
    const el = document.createElement('div');
    el.innerHTML = html;
    document.body.appendChild(el);
    html2pdf().from(el).save(`Invoice-${data.invoiceNumber}.pdf`).then(() => el.remove());
  };

  return (
    <div className="vl-public-invoice-geniai min-h-screen bg-slate-100">
      <div className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-700">Invoice {data.invoiceNumber}</span>
        <button
          onClick={downloadPDF}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white shadow"
        >
          <Download className="w-4 h-4" /> Download PDF
        </button>
      </div>
      <div className="max-w-3xl mx-auto py-8 px-4">
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden" dangerouslySetInnerHTML={{ __html: html }} />
        <p className="text-center text-xs text-slate-400 mt-6">
          Sent securely via <span className="font-semibold text-slate-500">Velynk</span>
        </p>
      </div>
    </div>
  );
}
