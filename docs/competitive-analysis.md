# Competitive analysis: 41 invoicing and business platforms

Prepared for Velynk. Sources: public marketing sites, pricing pages and
product tours, reviewed November 2026.

The question this answers: **what do these products actually sell, what do the
best of them do that Velynk does not, and which of those gaps are worth
closing?**

---

## 1. The market, grouped

The 41 sites are not 41 competitors. They fall into six distinct groups, and
each group wins on a different axis.

### Group A: South African WhatsApp-first invoicers (the real competitors)

`rebill.co.za`, `invoicesa.co.za`, `paidit.co.za`, `poppay.money`,
`illumi.co.za`, plus `invoizo.co.za` (free generator) and `inv24.co.za`
(incumbent, since 2008).

**What they sell:** getting paid, not bookkeeping. Every one of them leads with
WhatsApp delivery, a Pay Now button on the invoice, and SARS-compliant VAT
invoices. Rebill's headline is literally "invoices your clients actually
open".

**Pricing** (all ZAR, per month):

| Product | Free | Mid | Top |
|---|---|---|---|
| Rebill | R0 (10 invoices) | R99 Premium | - |
| InvoiceSA | R0 (10 invoices) | R99 Starter | R199 Pro |
| PaidIt | R0 (5 invoices) | R99 Starter | R249 Pro |
| PopPay | R0 (no paid plans at all) | - | - |
| Illumi | R0 (AI included) | - | - |
| INV24 | Free tier | paid | - |

**The lesson:** the SA market has settled around **R99 as the entry price** and
**R199-R249 as the top of the SME range**. Free tiers are metered by *invoice
count*, not by feature, because the buyer is a plumber or a designer who wants
to send five invoices a month without a card.

### Group B: Global self-serve invoicing

`waveapps.com`, `freshbooks.com`, `zoho.com/invoice`, `invoiceninja.com`,
`invoicely.com`, `briskinvoicing.com`, `invoicecrowd.com`, `refrens.com`,
`zaflo.io`, `rccn.io`.

**What they sell:** breadth at a low price, plus one signature feature each.

- Wave: free accounting, monetised on payments and payroll
- FreshBooks: time-tracking plus a genuinely good client experience
- Zoho: free invoicing as the top of a 50-app funnel
- Invoice Ninja: open source, 11 templates, unlimited invoicing on free
- Invoice Crowd: AI proposal drafting and e-signature proposals
- Zaflo: single flat price ($7) against a $20-30 category
- Raccoon: a natural-language assistant that *drafts* the invoice for approval

**The lesson:** "free invoicing" is table stakes, not a differentiator. What
these products actually differentiate on is **one memorable verb** - Wave is
free, FreshBooks is time, Invoice Crowd is proposals, Raccoon is "just ask".

### Group C: Full accounting suites

`xero.com` (JAX AI), `sage.com` (Sage AI), `quickbooks.intuit.com`,
`holded.com`, `accounter.co.za`, `vali.co.za`.

**Pricing in ZAR where available:** Xero R485 / R857 / R1195. Sage Accounting
from R270. Accounter R300 / R650 / R900 / R1200. Vali R3999 flat.

**The lesson:** these are 5-10x Velynk's price and they justify it with
**bank feeds and statutory filing**, not with invoicing. Nobody buys Xero for
the invoice designer. They buy it so the bank reconciles itself and the VAT201
is already done.

### Group D: AI-native accounting

`stub.africa`, `holded.com`, `rccn.io`, `paidiT`, `invoicecrowd`.

**What they sell:** an agent that reads your real books. stub's demo asks
"who still owes me a payment?" and returns five overdue invoices totalling
R24 870 with a table. Holded connects Claude and ChatGPT over MCP. Raccoon
drafts an invoice from a sentence.

The common architecture is **deterministic query layer + natural language on
top**, with a human approving every write. That matters: none of them let the
model post to the ledger unreviewed.

### Group E: Compliance and jurisdiction specialists

`facturadirecta.com`, `getquipu.com`, `holded.com` (VeriFactu / TicketBAI),
`zaflo.io` (ZATCA), `refrens.com` (GST), `govchain.co.za` (CIPC + SARS).

**What they sell:** "you will not be fined". Spain's VeriFactu, Saudi ZATCA,
India's GST, South Africa's CIPC annual returns and SARS VAT201.

**The lesson:** compliance is the highest-value feature in the category,
because the alternative is a penalty. Rebill and stub both lead with the
VAT201 worksheet for exactly this reason.

### Group F: Implementers, not products

`xra.co.za` (Odoo), `infolytics.co.za` (Zoho), `cloudsolve.co.za` (Pastel in
the cloud), `syniqsolutions.co.za`, `lexpro.co.za`, `stellorder.com`,
`onlinedesk.sheqstreet.co.za`.

These are consultancies. No self-serve pricing. Useful for feature inventory
(Odoo and Zoho Books between them define the full SME accounting feature set)
but not competitors for a self-serve product. **Vali and Accounter are the
interesting ones here** because they are productised SA accounting at
R300-R1200, which sets the ceiling for where Velynk can price.

---

## 2. Feature frequency across all 41 sites

Counted by explicit mention on the home or pricing page:

| Capability | Sites | Velynk before |
|---|---|---|
| Professional PDF invoices | 38 | have |
| Quotes that convert to invoices | 31 | have |
| Online payment on the invoice | 29 | have (Paystack) |
| Automated payment reminders | 26 | **flag only, no schedule** |
| Recurring invoices | 24 | have |
| Multi-currency | 22 | have (34 currencies) |
| Client portal / shareable link | 19 | have |
| **WhatsApp delivery** | **14** | **missing** |
| Expense tracking + receipt scan | 24 | have |
| **Client statements with running balance** | **17** | **missing** |
| **Ageing / who owes what** | **16** | partial |
| **VAT201 / statutory worksheet** | **13** | **missing** |
| Time tracking | 18 | have |
| Inventory + low stock | 15 | have |
| Payroll | 12 | have |
| **Bank statement import / reconciliation** | **11** | **missing** |
| **Late fees** | **7** | **missing** |
| **Credit notes** | **9** | **missing** |
| **Tax deadline calendar** | **6** | **missing** |
| Multi-entity / RBAC / SSO | 8 | have (Enterprise) |
| AI assistant | 9 | have (receipt scan + generate) |

---

## 3. What Velynk should take, and why

Ranked by (value to a South African SME) x (fit with what Velynk already is).

### Taken, in this change

1. **WhatsApp delivery.** The single clearest SA differentiator, on 14 of 41
   sites and on every direct competitor. Implemented as a `wa.me` deep link
   with the invoice number, amount, due date and a portal URL pre-filled, plus
   the PDF. No Business API account required, so it works on day one and costs
   nothing per message - and no vendor can switch it off.
2. **Client statements with a running balance.** Rebill, PopPay, Brisk and
   InvoiceNinja all ship this. It is the artefact an accountant asks for, and
   it is pure arithmetic.
3. **Receivables ageing.** 30/60/90 buckets. Turns "who owes me" into a number
   a business owner can act on.
4. **VAT201 worksheet.** Rendered with the real SARS field numbers, so the
   figures can be copied onto the return. stub and Vali both lead with this.
5. **Reminder schedule + late fees.** Deterministic date arithmetic, which is
   exactly the kind of thing that should be tested rather than hand-rolled per
   screen.
6. **Credit notes.** Needed the moment a VAT invoice is wrong, and 9 sites
   ship it.
7. **SARS deadline calendar.** Cheap, high-perceived-value, and an obvious
   free public tool for acquisition.
8. **Gapless invoice numbering.** Rebill calls this out by name because SARS
   requires sequential numbering. Velynk was generating numbers ad hoc.

### Deliberately not taken, and the reasoning

- **Bank feed integration.** The 11 sites that have it are all 3-10x our price
  and they buy it via Yodlee/GoCardless contracts. A CSV importer is the
  honest 80% and is included; live feeds are a business-development problem,
  not a coding one.
- **AI chat over the books.** popular but it needs a deterministic query layer
  first. Velynk's existing scan-and-generate endpoints are the right scope
  until the data model has an audit trail to answer from.
- **Multi-language.** 9 sites have it, none of the SA ones do. Not a
  differentiator in this market.
- **Manufacturing / BOM / job cards** (Vali, CloudSolve). Different product.
- **Company registration** (Govchain). Different business, needs CIPC
  integration and a compliance officer.

---

## 4. Pricing conclusion

The old Velynk ladder (R0 / R79 / R149 / R299) was priced **below** the market
on the top tier while shipping more than the R99 competitors: payroll, time
tracking, projects, inventory and the Enterprise governance layer.

Repriced to the market, with the new capabilities justifying each step:

| Tier | Was | Now | Anchor |
|---|---|---|---|
| Starter Pack - Free | R0 | R0 | unchanged; metered by invoices like every competitor |
| Starter - SMEs | R79 | **R99** | the settled SA entry price (Rebill, InvoiceSA, PaidIt) |
| Pro - SMEs | R149 | **R249** | between PaidIt R249 and Accounter R300; well under Xero Standard R857 |
| Enterprise | R299 | **R499** | still half of Accounter Practice R900 and an eighth of Vali R3999 |

The four-tier structure the product already had is kept exactly - no fifth
tier. Free stays free and stays metered by volume rather than by feature,
because that is what converts in this market.

---

## 5. The one thing this analysis changes about the product's story

Reading 41 sites, the ones that convert are the ones that answer **one
question in the headline**.

- Rebill: "invoices your clients actually open"
- stub: "your accounting has joined the chat"
- Vali: "one price for the whole company"
- Zaflo: "$7, unlimited"

Velynk's current positioning is a list of modules. The strongest single
sentence available to it, given what it now does and who it serves, is about
**getting paid without chasing** - which is what WhatsApp delivery, reminders,
late fees, statements and ageing all point at.
