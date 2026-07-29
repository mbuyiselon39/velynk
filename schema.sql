// =====================================================================
// VELYNK · INVOICE TEMPLATE LIBRARY
// =====================================================================
// A gallery of production-quality, print-perfect HTML invoice templates.
// Each design draws inspiration from a well-known open-source invoice
// project's visual language and layout conventions, reinterpreted as an
// original Velynk template with consistent data-binding so any template
// can render any invoice.
//
//   classic-ledger    - inspired by sparksuite/simple-html-invoice-template
//   mono-typewriter   - inspired by saburali/Invoice (retro monospace)
//   mageplaza-bold     - inspired by mageplaza/pdf-invoice-templates
//   go-receipt        - inspired by go2ismail/Invoice
//   rimiti-elegant    - inspired by rimiti/html-invoice-template
//   spr-statement     - inspired by tophermade/sprInvoice
//   kimai-timesheet   - inspired by kimai/invoice-templates
//   usgc-federal      - inspired by usgraphics/usgc-invoice
//   edison-pro        - inspired by edisonneza/jspdf-invoice-template
//   anvil-letter      - inspired by anvilco/html-pdf-invoice-template
// =====================================================================

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  rate: number;
  taxRate: number;
  unit?: string;
}

export interface InvoiceRenderContext {
  invoiceNumber: string;
  date: string;
  dueDate: string;
  status?: string;
  business: {
    name: string;
    address: string;
    email: string;
    phone: string;
    taxId: string;
    website?: string;
  };
  client: {
    name: string;
    company?: string;
    address: string;
    email: string;
    phone?: string;
    taxId?: string;
  };
  items: InvoiceLineItem[];
  notes: string;
  terms?: string;
  currencySymbol: string;
}

function money(ctx: InvoiceRenderContext, n: number) {
  return `${ctx.currencySymbol}${n.toFixed(2)}`;
}
function calc(ctx: InvoiceRenderContext) {
  const subtotal = ctx.items.reduce((s, i) => s + i.quantity * i.rate, 0);
  const tax = ctx.items.reduce((s, i) => s + (i.quantity * i.rate * i.taxRate) / 100, 0);
  return { subtotal, tax, total: subtotal + tax };
}
function esc(s: string | undefined | null) {
  return (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function baseDoc(title: string, style: string, body: string) {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${esc(title)}</title><style>${style}</style></head><body>${body}</body></html>`;
}

// ---------------------------------------------------------------------
// 1. CLASSIC LEDGER - inspired by simple-html-invoice-template
// ---------------------------------------------------------------------
function classicLedger(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    body{font-family:Helvetica,Arial,sans-serif;color:#333;margin:0;padding:48px;}
    .wrap{max-width:820px;margin:0 auto;}
    table{width:100%;border-collapse:collapse;}
    .head td{padding:0;vertical-align:top;}
    .title{font-size:28px;font-weight:bold;color:#333;text-transform:uppercase;letter-spacing:2px;}
    .meta{margin-top:10px;font-size:12px;color:#666;}
    .items{margin-top:36px;}
    .items th{background:#eee;padding:10px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#555;border-bottom:2px solid #ddd;}
    .items td{padding:10px;border-bottom:1px solid #eee;font-size:13px;}
    .items tr:nth-child(even) td{background:#fafafa;}
    .totals{margin-top:20px;width:280px;margin-left:auto;font-size:13px;}
    .totals td{padding:6px 0;}
    .totals .grand td{border-top:2px solid #333;font-weight:bold;font-size:16px;padding-top:10px;}
    .notes{margin-top:40px;font-size:12px;color:#777;border-top:1px solid #eee;padding-top:16px;}
  `;
  const body = `<div class="wrap">
    <table class="head"><tr>
      <td><div style="font-size:16px;font-weight:bold">${esc(ctx.business.name)}</div><div class="meta">${esc(ctx.business.address)}<br/>${esc(ctx.business.email)} · ${esc(ctx.business.phone)}</div></td>
      <td style="text-align:right"><div class="title">Invoice</div><div class="meta">No. ${esc(ctx.invoiceNumber)}<br/>Date: ${esc(ctx.date)}<br/>Due: ${esc(ctx.dueDate)}</div></td>
    </tr></table>
    <div style="margin-top:32px;font-size:12px;color:#999;text-transform:uppercase;letter-spacing:.5px;">Bill To</div>
    <div style="font-size:14px;font-weight:bold;margin-top:4px;">${esc(ctx.client.name)}</div>
    <div class="meta">${esc(ctx.client.address)}<br/>${esc(ctx.client.email)}</div>
    <table class="items"><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Tax</th><th style="text-align:right">Amount</th></tr>
      ${ctx.items.map(i => `<tr><td>${esc(i.description) || 'Service'}</td><td>${i.quantity}</td><td>${money(ctx, i.rate)}</td><td>${i.taxRate}%</td><td style="text-align:right">${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
    </table>
    <table class="totals">
      <tr><td>Subtotal</td><td style="text-align:right">${money(ctx, subtotal)}</td></tr>
      <tr><td>Tax</td><td style="text-align:right">${money(ctx, tax)}</td></tr>
      <tr class="grand"><td>Total Due</td><td style="text-align:right">${money(ctx, total)}</td></tr>
    </table>
    ${ctx.notes ? `<div class="notes">${esc(ctx.notes)}</div>` : ''}
  </div>`;
  return baseDoc(`Invoice ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// 2. MONO TYPEWRITER - inspired by saburali/Invoice
// ---------------------------------------------------------------------
function monoTypewriter(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    body{font-family:'Courier New',monospace;color:#1a1a1a;margin:0;padding:48px;background:#fdfcf7;}
    .wrap{max-width:760px;margin:0 auto;border:1px dashed #999;padding:32px;}
    .dashline{border-top:1px dashed #999;margin:16px 0;}
    .row{display:flex;justify-content:space-between;font-size:13px;}
    table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12px;}
    th{text-align:left;border-bottom:1px solid #333;padding:6px 4px;text-transform:uppercase;}
    td{padding:6px 4px;border-bottom:1px dotted #ccc;}
    .totals{margin-top:12px;font-size:13px;}
    .totals .row{padding:2px 0;}
    .grand{font-weight:bold;font-size:16px;border-top:1px solid #333;padding-top:8px;margin-top:6px;}
  `;
  const body = `<div class="wrap">
    <div style="text-align:center;font-size:20px;letter-spacing:4px;">* INVOICE *</div>
    <div class="dashline"></div>
    <div class="row"><span>${esc(ctx.business.name)}</span><span>#${esc(ctx.invoiceNumber)}</span></div>
    <div class="row"><span>${esc(ctx.business.email)}</span><span>${esc(ctx.date)}</span></div>
    <div class="dashline"></div>
    <div>BILL TO: ${esc(ctx.client.name)}</div>
    <div>${esc(ctx.client.address)}</div>
    <table><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amt</th></tr>
      ${ctx.items.map(i => `<tr><td>${esc(i.description) || 'Service'}</td><td>${i.quantity}</td><td>${money(ctx, i.rate)}</td><td>${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
    </table>
    <div class="totals">
      <div class="row"><span>Subtotal</span><span>${money(ctx, subtotal)}</span></div>
      <div class="row"><span>Tax</span><span>${money(ctx, tax)}</span></div>
      <div class="row grand"><span>TOTAL DUE</span><span>${money(ctx, total)}</span></div>
    </div>
    <div class="dashline"></div>
    <div style="font-size:11px;color:#555;">${esc(ctx.notes || 'Thank you for your business.')}</div>
  </div>`;
  return baseDoc(`Invoice ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// 3. MAGEPLAZA BOLD - inspired by mageplaza/pdf-invoice-templates
// ---------------------------------------------------------------------
function mageplazaBold(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    body{font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;margin:0;padding:0;}
    .band{background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;padding:40px 48px;}
    .band h1{margin:0;font-size:26px;letter-spacing:1px;}
    .band .sub{opacity:.85;font-size:13px;margin-top:6px;}
    .wrap{max-width:820px;margin:0 auto;padding:0 48px 48px;}
    .info{display:flex;justify-content:space-between;margin-top:-24px;}
    .card{background:#fff;box-shadow:0 4px 16px rgba(0,0,0,.08);border-radius:12px;padding:20px;width:47%;font-size:12px;color:#475569;}
    .card h3{margin:0 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#7c3aed;}
    table{width:100%;border-collapse:collapse;margin-top:32px;}
    th{background:#f1f5f9;padding:10px;font-size:11px;text-transform:uppercase;text-align:left;color:#64748b;}
    td{padding:10px;border-bottom:1px solid #f1f5f9;font-size:13px;}
    .totals{margin-top:16px;width:280px;margin-left:auto;font-size:13px;}
    .totals div{display:flex;justify-content:space-between;padding:6px 0;}
    .grand{background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;border-radius:8px;padding:12px 16px!important;margin-top:8px;font-weight:bold;font-size:16px;}
  `;
  const body = `
    <div class="band"><h1>INVOICE</h1><div class="sub">No. ${esc(ctx.invoiceNumber)} &middot; Issued ${esc(ctx.date)} &middot; Due ${esc(ctx.dueDate)}</div></div>
    <div class="wrap">
      <div class="info">
        <div class="card"><h3>From</h3><strong>${esc(ctx.business.name)}</strong><br/>${esc(ctx.business.address)}<br/>${esc(ctx.business.email)}</div>
        <div class="card"><h3>Bill To</h3><strong>${esc(ctx.client.name)}</strong><br/>${esc(ctx.client.address)}<br/>${esc(ctx.client.email)}</div>
      </div>
      <table><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Tax</th><th style="text-align:right">Amount</th></tr>
        ${ctx.items.map(i => `<tr><td>${esc(i.description) || 'Service'}</td><td>${i.quantity}</td><td>${money(ctx, i.rate)}</td><td>${i.taxRate}%</td><td style="text-align:right">${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
      </table>
      <div class="totals">
        <div><span>Subtotal</span><span>${money(ctx, subtotal)}</span></div>
        <div><span>Tax</span><span>${money(ctx, tax)}</span></div>
        <div class="grand"><span>Total Due</span><span>${money(ctx, total)}</span></div>
      </div>
      ${ctx.notes ? `<div style="margin-top:32px;font-size:12px;color:#64748b;">${esc(ctx.notes)}</div>` : ''}
    </div>
  `;
  return baseDoc(`Invoice ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// 4. GO RECEIPT - inspired by go2ismail/Invoice
// ---------------------------------------------------------------------
function goReceipt(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    body{font-family:Arial,sans-serif;color:#222;margin:0;padding:40px;}
    .wrap{max-width:700px;margin:0 auto;border:2px solid #222;}
    .section{padding:20px;border-bottom:2px solid #222;}
    .row{display:flex;justify-content:space-between;}
    table{width:100%;border-collapse:collapse;}
    th{text-align:left;padding:8px;border-bottom:1px solid #222;font-size:11px;text-transform:uppercase;}
    td{padding:8px;border-bottom:1px solid #ddd;font-size:13px;}
    .box{background:#f5f5f5;padding:16px;text-align:right;font-size:18px;font-weight:bold;}
  `;
  const body = `<div class="wrap">
    <div class="section row"><div><strong style="font-size:18px">${esc(ctx.business.name)}</strong><br/><span style="font-size:12px;color:#555">${esc(ctx.business.address)}</span></div><div style="text-align:right"><strong style="font-size:22px;letter-spacing:2px;">RECEIPT</strong><br/><span style="font-size:12px">#${esc(ctx.invoiceNumber)}</span></div></div>
    <div class="section row" style="font-size:12px;"><span>Billed to: <strong>${esc(ctx.client.name)}</strong></span><span>Date: ${esc(ctx.date)}</span></div>
    <div class="section" style="border-bottom:none;padding-bottom:0;">
      <table><tr><th>Item</th><th>Qty</th><th>Price</th><th style="text-align:right">Total</th></tr>
      ${ctx.items.map(i => `<tr><td>${esc(i.description) || 'Service'}</td><td>${i.quantity}</td><td>${money(ctx, i.rate)}</td><td style="text-align:right">${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
      </table>
    </div>
    <div class="box">Amount Due: ${money(ctx, total)}</div>
    <div class="section" style="border-bottom:none;font-size:11px;color:#666;">Subtotal ${money(ctx, subtotal)} + Tax ${money(ctx, tax)} · Due ${esc(ctx.dueDate)}${ctx.notes ? ` · ${esc(ctx.notes)}` : ''}</div>
  </div>`;
  return baseDoc(`Receipt ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// 5. RIMITI ELEGANT - inspired by rimiti/html-invoice-template
// ---------------------------------------------------------------------
function rimitiElegant(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    body{font-family:Georgia,'Times New Roman',serif;color:#2b2b2b;margin:0;padding:56px;}
    .wrap{max-width:780px;margin:0 auto;border:1px solid #c9b48a;padding:40px;}
    .title{text-align:center;font-size:24px;letter-spacing:6px;text-transform:uppercase;color:#7a5c2e;border-bottom:1px solid #c9b48a;padding-bottom:16px;margin-bottom:24px;}
    .row{display:flex;justify-content:space-between;font-size:13px;margin-bottom:24px;}
    table{width:100%;border-collapse:collapse;}
    th{text-align:left;padding:8px 6px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#7a5c2e;border-bottom:1px solid #c9b48a;}
    td{padding:8px 6px;border-bottom:1px solid #eee0c8;font-size:13px;}
    .totals{margin-top:24px;width:260px;margin-left:auto;font-size:13px;}
    .totals div{display:flex;justify-content:space-between;padding:5px 0;}
    .grand{border-top:1px solid #7a5c2e;font-weight:bold;font-size:17px;padding-top:10px!important;color:#7a5c2e;}
    .sign{margin-top:56px;display:flex;justify-content:space-between;font-size:12px;color:#666;}
    .sign div{border-top:1px solid #999;padding-top:6px;width:200px;text-align:center;}
  `;
  const body = `<div class="wrap">
    <div class="title">Invoice</div>
    <div class="row"><div><strong>${esc(ctx.business.name)}</strong><br/>${esc(ctx.business.address)}<br/>${esc(ctx.business.email)}</div><div style="text-align:right">No. ${esc(ctx.invoiceNumber)}<br/>Date: ${esc(ctx.date)}<br/>Due: ${esc(ctx.dueDate)}</div></div>
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#7a5c2e;">Billed To</div>
    <div style="font-size:14px;margin:4px 0 20px;">${esc(ctx.client.name)} &middot; ${esc(ctx.client.address)}</div>
    <table><tr><th>Description</th><th>Qty</th><th>Rate</th><th style="text-align:right">Amount</th></tr>
      ${ctx.items.map(i => `<tr><td>${esc(i.description) || 'Service'}</td><td>${i.quantity}</td><td>${money(ctx, i.rate)}</td><td style="text-align:right">${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>${money(ctx, subtotal)}</span></div>
      <div><span>Tax</span><span>${money(ctx, tax)}</span></div>
      <div class="grand"><span>Total</span><span>${money(ctx, total)}</span></div>
    </div>
    <div class="sign"><div>Authorized Signature</div><div>Date</div></div>
  </div>`;
  return baseDoc(`Invoice ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// 6. SPR STATEMENT - inspired by tophermade/sprInvoice
// ---------------------------------------------------------------------
function sprStatement(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    body{font-family:Arial,sans-serif;color:#222;margin:0;padding:40px;}
    .wrap{max-width:800px;margin:0 auto;}
    .header{display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid #0f172a;padding-bottom:16px;}
    .header h1{font-size:22px;margin:0;color:#0f172a;}
    table{width:100%;border-collapse:collapse;margin-top:24px;}
    th{background:#0f172a;color:#fff;padding:10px;text-align:left;font-size:11px;text-transform:uppercase;}
    td{padding:10px;border-bottom:1px solid #e2e8f0;font-size:13px;}
    .balance{margin-top:0;background:#fef3c7;border:2px solid #f59e0b;border-radius:8px;padding:20px;text-align:center;margin-top:24px;}
    .balance .label{font-size:12px;text-transform:uppercase;color:#92400e;letter-spacing:1px;}
    .balance .amt{font-size:32px;font-weight:bold;color:#92400e;margin-top:4px;}
    .meta{font-size:12px;color:#555;margin-top:6px;}
  `;
  const body = `<div class="wrap">
    <div class="header"><div><h1>${esc(ctx.business.name)}</h1><div class="meta">${esc(ctx.business.address)}</div></div><div style="text-align:right"><div style="font-size:18px;font-weight:bold;">STATEMENT</div><div class="meta">Invoice #${esc(ctx.invoiceNumber)}</div></div></div>
    <div class="meta" style="margin-top:16px;">Account: ${esc(ctx.client.name)} &middot; Statement Date: ${esc(ctx.date)} &middot; Due Date: ${esc(ctx.dueDate)}</div>
    <table><tr><th>Description</th><th>Qty</th><th>Rate</th><th style="text-align:right">Amount</th></tr>
      ${ctx.items.map(i => `<tr><td>${esc(i.description) || 'Service'}</td><td>${i.quantity}</td><td>${money(ctx, i.rate)}</td><td style="text-align:right">${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
      <tr><td colspan="3" style="text-align:right;color:#555;">Subtotal</td><td style="text-align:right">${money(ctx, subtotal)}</td></tr>
      <tr><td colspan="3" style="text-align:right;color:#555;">Tax</td><td style="text-align:right">${money(ctx, tax)}</td></tr>
    </table>
    <div class="balance"><div class="label">Balance Due</div><div class="amt">${money(ctx, total)}</div></div>
    ${ctx.notes ? `<div class="meta" style="margin-top:20px;">${esc(ctx.notes)}</div>` : ''}
  </div>`;
  return baseDoc(`Statement ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// 7. KIMAI TIMESHEET - inspired by kimai/invoice-templates
// ---------------------------------------------------------------------
function kimaiTimesheet(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    body{font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;margin:0;padding:44px;}
    .wrap{max-width:820px;margin:0 auto;}
    .head{display:flex;justify-content:space-between;border-bottom:2px solid #0891b2;padding-bottom:16px;}
    .tag{display:inline-block;background:#ecfeff;color:#0891b2;font-size:11px;padding:3px 10px;border-radius:999px;text-transform:uppercase;letter-spacing:.5px;font-weight:bold;}
    table{width:100%;border-collapse:collapse;margin-top:28px;}
    th{text-align:left;padding:9px;font-size:11px;text-transform:uppercase;color:#0891b2;border-bottom:2px solid #cffafe;}
    td{padding:9px;border-bottom:1px solid #f1f5f9;font-size:13px;}
    .hours{color:#0891b2;font-weight:600;}
    .totals{margin-top:18px;width:280px;margin-left:auto;font-size:13px;}
    .totals div{display:flex;justify-content:space-between;padding:6px 0;}
    .grand{border-top:2px solid #0891b2;font-weight:bold;font-size:16px;color:#0891b2;padding-top:10px!important;}
  `;
  const body = `<div class="wrap">
    <div class="head"><div><span class="tag">Time-Based Invoice</span><h2 style="margin:8px 0 0;">${esc(ctx.business.name)}</h2><div style="font-size:12px;color:#64748b;">${esc(ctx.business.email)}</div></div><div style="text-align:right"><div style="font-size:20px;font-weight:bold;">#${esc(ctx.invoiceNumber)}</div><div style="font-size:12px;color:#64748b;">Period ending ${esc(ctx.date)}<br/>Due ${esc(ctx.dueDate)}</div></div></div>
    <div style="margin-top:20px;font-size:13px;">Client: <strong>${esc(ctx.client.name)}</strong> &middot; ${esc(ctx.client.address)}</div>
    <table><tr><th>Task</th><th>Hours</th><th>Rate/hr</th><th style="text-align:right">Amount</th></tr>
      ${ctx.items.map(i => `<tr><td>${esc(i.description) || 'Work performed'}</td><td class="hours">${i.quantity} ${i.unit || 'hr'}</td><td>${money(ctx, i.rate)}</td><td style="text-align:right">${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>${money(ctx, subtotal)}</span></div>
      <div><span>Tax</span><span>${money(ctx, tax)}</span></div>
      <div class="grand"><span>Total Due</span><span>${money(ctx, total)}</span></div>
    </div>
    ${ctx.notes ? `<div style="margin-top:28px;font-size:12px;color:#64748b;">${esc(ctx.notes)}</div>` : ''}
  </div>`;
  return baseDoc(`Invoice ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// 8. USGC FEDERAL - inspired by usgraphics/usgc-invoice
// ---------------------------------------------------------------------
function usgcFederal(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    body{font-family:'Courier New',monospace;color:#111;margin:0;padding:40px;background:#fff;}
    .wrap{max-width:800px;margin:0 auto;border:3px double #111;padding:0;}
    .strip{background:#111;color:#fff;padding:10px 20px;font-size:12px;letter-spacing:2px;text-transform:uppercase;display:flex;justify-content:space-between;}
    .content{padding:24px;}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;font-size:12px;margin-bottom:20px;}
    .grid .cell{border:1px solid #111;padding:10px;}
    .grid .cell .k{font-size:10px;text-transform:uppercase;color:#555;letter-spacing:1px;}
    table{width:100%;border-collapse:collapse;border:1px solid #111;font-size:12px;}
    th{border:1px solid #111;padding:8px;text-align:left;text-transform:uppercase;background:#eee;}
    td{border:1px solid #111;padding:8px;}
    .totals{margin-top:16px;width:100%;border:1px solid #111;font-size:13px;}
    .totals td{border:1px solid #111;padding:8px;}
    .stamp{margin-top:20px;font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#555;text-align:center;}
  `;
  const body = `<div class="wrap">
    <div class="strip"><span>Form INV-01</span><span>Invoice No. ${esc(ctx.invoiceNumber)}</span></div>
    <div class="content">
      <div class="grid">
        <div class="cell"><div class="k">Issuing Entity</div>${esc(ctx.business.name)}<br/>${esc(ctx.business.address)}</div>
        <div class="cell"><div class="k">Remit To / Bill To</div>${esc(ctx.client.name)}<br/>${esc(ctx.client.address)}</div>
        <div class="cell"><div class="k">Date Issued</div>${esc(ctx.date)}</div>
        <div class="cell"><div class="k">Payment Due</div>${esc(ctx.dueDate)}</div>
      </div>
      <table><tr><th>Line</th><th>Description</th><th>Qty</th><th>Unit Rate</th><th>Amount</th></tr>
        ${ctx.items.map((i, idx) => `<tr><td>${String(idx + 1).padStart(2, '0')}</td><td>${esc(i.description) || 'Service'}</td><td>${i.quantity}</td><td>${money(ctx, i.rate)}</td><td>${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
      </table>
      <table class="totals">
        <tr><td>Subtotal</td><td style="text-align:right">${money(ctx, subtotal)}</td></tr>
        <tr><td>Tax Assessed</td><td style="text-align:right">${money(ctx, tax)}</td></tr>
        <tr><td><strong>Total Amount Due</strong></td><td style="text-align:right"><strong>${money(ctx, total)}</strong></td></tr>
      </table>
      <div class="stamp">*** Official Invoice Record - Retain For Files ***</div>
    </div>
  </div>`;
  return baseDoc(`Invoice ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// 9. EDISON PRO - inspired by edisonneza/jspdf-invoice-template
// ---------------------------------------------------------------------
function edisonPro(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    body{font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;margin:0;padding:44px;}
    .wrap{max-width:820px;margin:0 auto;}
    .head{display:flex;justify-content:space-between;align-items:flex-start;}
    .logo-box{width:64px;height:64px;border-radius:12px;background:#1e293b;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:22px;}
    .qr{width:64px;height:64px;background:repeating-linear-gradient(45deg,#1e293b,#1e293b 4px,#fff 4px,#fff 8px);border-radius:6px;}
    table{width:100%;border-collapse:collapse;margin-top:32px;}
    th{padding:10px;background:#1e293b;color:#fff;font-size:11px;text-transform:uppercase;text-align:left;}
    th:first-child{border-radius:6px 0 0 6px;} th:last-child{border-radius:0 6px 6px 0;text-align:right;}
    td{padding:10px;border-bottom:1px solid #f1f5f9;font-size:13px;}
    .totals{margin-top:16px;width:280px;margin-left:auto;font-size:13px;}
    .totals div{display:flex;justify-content:space-between;padding:6px 0;}
    .grand{background:#1e293b;color:#fff;border-radius:8px;padding:12px 16px!important;font-weight:bold;font-size:16px;margin-top:8px;}
    .sign-row{display:flex;justify-content:space-between;margin-top:56px;}
    .sign-row div{width:220px;border-top:1px solid #cbd5e1;padding-top:6px;font-size:11px;color:#64748b;text-align:center;}
  `;
  const body = `<div class="wrap">
    <div class="head">
      <div style="display:flex;gap:14px;align-items:center;"><div class="logo-box">${esc(ctx.business.name.charAt(0) || 'V')}</div><div><strong style="font-size:16px">${esc(ctx.business.name)}</strong><br/><span style="font-size:12px;color:#64748b">${esc(ctx.business.address)}</span></div></div>
      <div style="display:flex;gap:14px;align-items:center;"><div style="text-align:right"><div style="font-size:20px;font-weight:bold;">INVOICE</div><div style="font-size:12px;color:#64748b;">#${esc(ctx.invoiceNumber)}<br/>${esc(ctx.date)}</div></div><div class="qr"></div></div>
    </div>
    <div style="margin-top:28px;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.5px;">Bill To</div>
    <div style="font-size:14px;font-weight:bold;margin-top:2px;">${esc(ctx.client.name)}</div>
    <div style="font-size:12px;color:#64748b;">${esc(ctx.client.address)} &middot; ${esc(ctx.client.email)}</div>
    <table><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
      ${ctx.items.map(i => `<tr><td>${esc(i.description) || 'Service'}</td><td>${i.quantity}</td><td>${money(ctx, i.rate)}</td><td style="text-align:right">${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>${money(ctx, subtotal)}</span></div>
      <div><span>Tax</span><span>${money(ctx, tax)}</span></div>
      <div class="grand"><span>Total Due</span><span>${money(ctx, total)}</span></div>
    </div>
    <div class="sign-row"><div>Authorized By</div><div>Date</div></div>
  </div>`;
  return baseDoc(`Invoice ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// 10. ANVIL LETTER - inspired by anvilco/html-pdf-invoice-template
// ---------------------------------------------------------------------
function anvilLetter(ctx: InvoiceRenderContext): string {
  const { subtotal, tax, total } = calc(ctx);
  const style = `
    @page{size:letter;margin:0.75in;}
    body{font-family:'Helvetica Neue',Arial,sans-serif;color:#111827;margin:0;padding:0;}
    .wrap{display:flex;max-width:860px;margin:0 auto;padding:48px 0;}
    .sidebar{width:220px;background:#f9fafb;padding:32px 24px;border-right:1px solid #e5e7eb;font-size:12px;color:#4b5563;}
    .sidebar h4{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:#9ca3af;margin:20px 0 4px;}
    .main{flex:1;padding:32px 40px;}
    .main h1{font-size:24px;margin:0 0 24px;}
    table{width:100%;border-collapse:collapse;}
    th{text-align:left;padding:8px 0;font-size:11px;text-transform:uppercase;color:#9ca3af;border-bottom:1px solid #e5e7eb;}
    td{padding:10px 0;border-bottom:1px solid #f3f4f6;font-size:13px;}
    .totals{margin-top:16px;width:100%;font-size:13px;}
    .totals div{display:flex;justify-content:space-between;padding:5px 0;}
    .grand{border-top:2px solid #111827;font-weight:bold;font-size:17px;padding-top:10px!important;}
  `;
  const body = `<div class="wrap">
    <div class="sidebar">
      <div style="font-weight:bold;font-size:14px;color:#111827;">${esc(ctx.business.name)}</div>
      <div>${esc(ctx.business.address)}</div>
      <h4>Contact</h4>${esc(ctx.business.email)}<br/>${esc(ctx.business.phone)}
      <h4>Invoice No.</h4>${esc(ctx.invoiceNumber)}
      <h4>Date Issued</h4>${esc(ctx.date)}
      <h4>Due Date</h4>${esc(ctx.dueDate)}
      <h4>Bill To</h4><strong>${esc(ctx.client.name)}</strong><br/>${esc(ctx.client.address)}
    </div>
    <div class="main">
      <h1>Invoice</h1>
      <table><tr><th>Description</th><th>Qty</th><th>Rate</th><th style="text-align:right">Amount</th></tr>
        ${ctx.items.map(i => `<tr><td>${esc(i.description) || 'Service'}</td><td>${i.quantity}</td><td>${money(ctx, i.rate)}</td><td style="text-align:right">${money(ctx, i.quantity * i.rate)}</td></tr>`).join('')}
      </table>
      <div class="totals">
        <div><span>Subtotal</span><span>${money(ctx, subtotal)}</span></div>
        <div><span>Tax</span><span>${money(ctx, tax)}</span></div>
        <div class="grand"><span>Total Due</span><span>${money(ctx, total)}</span></div>
      </div>
      ${ctx.notes ? `<div style="margin-top:32px;font-size:12px;color:#6b7280;">${esc(ctx.notes)}</div>` : ''}
    </div>
  </div>`;
  return baseDoc(`Invoice ${ctx.invoiceNumber}`, style, body);
}

// ---------------------------------------------------------------------
// REGISTRY
// ---------------------------------------------------------------------
export interface InvoiceTemplateMeta {
  id: string;
  name: string;
  description: string;
  inspiredBy: string;
  render: (ctx: InvoiceRenderContext) => string;
}

export const INVOICE_TEMPLATES: InvoiceTemplateMeta[] = [
  { id: 'classic-ledger', name: 'Classic Ledger', description: 'Clean, minimal table-based layout', inspiredBy: 'simple-html-invoice-template', render: classicLedger },
  { id: 'mono-typewriter', name: 'Mono Typewriter', description: 'Retro monospace receipt style', inspiredBy: 'saburali/Invoice', render: monoTypewriter },
  { id: 'mageplaza-bold', name: 'Bold Gradient', description: 'Vivid header band with card layout', inspiredBy: 'mageplaza/pdf-invoice-templates', render: mageplazaBold },
  { id: 'go-receipt', name: 'Boxed Receipt', description: 'Bordered receipt with highlighted total', inspiredBy: 'go2ismail/Invoice', render: goReceipt },
  { id: 'rimiti-elegant', name: 'Elegant Serif', description: 'Formal serif design with signature line', inspiredBy: 'rimiti/html-invoice-template', render: rimitiElegant },
  { id: 'spr-statement', name: 'Account Statement', description: 'Statement-of-account with balance callout', inspiredBy: 'sprInvoice', render: sprStatement },
  { id: 'kimai-timesheet', name: 'Timesheet Invoice', description: 'Hours & rate breakdown for services', inspiredBy: 'kimai/invoice-templates', render: kimaiTimesheet },
  { id: 'usgc-federal', name: 'Federal Form', description: 'Technical, monospace compliance-style form', inspiredBy: 'usgraphics/usgc-invoice', render: usgcFederal },
  { id: 'edison-pro', name: 'Structured Pro', description: 'Structured PDF layout with sign-off lines', inspiredBy: 'jspdf-invoice-template', render: edisonPro },
  { id: 'anvil-letter', name: 'Letter Sidebar', description: 'Print-perfect US Letter with sidebar', inspiredBy: 'html-pdf-invoice-template', render: anvilLetter },
];

export function getTemplate(id: string): InvoiceTemplateMeta {
  return INVOICE_TEMPLATES.find(t => t.id === id) || INVOICE_TEMPLATES[0];
}

export function renderInvoiceWithTemplate(templateId: string, ctx: InvoiceRenderContext): string {
  return getTemplate(templateId).render(ctx);
}
