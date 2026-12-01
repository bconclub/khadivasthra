import type { Order } from '@/types';
import { variantLabel, comboLabel } from "./order-item";
import { b2bGstByRate, B2B_DEFAULT_GST_PERCENT } from "./b2b";

const STORE = {
  name: 'KHADI VASTHRA',
  address1: 'Syppies Complex, Kurumassery (P.O),',
  address2: 'Kurumassery, Aluva, Ernakulam, Kerala',
  pincode: '683579',
  phone: '+91 8714090510',
};

/** Legal name, GSTIN and HSN codes from Admin; set by the orders page. */
let business: { legalName: string; gstin: string; address: string; defaultHsn: string; bankDetails: string } = { legalName: '', gstin: '', address: '', defaultHsn: '', bankDetails: '' };
let hsnByProduct: Record<string, string> = {};

export function setInvoiceBusiness(details: { legal_name?: string | null; gstin?: string | null; registered_address?: string | null; default_hsn?: string | null; bank_details?: string | null } | null) {
  business = {
    legalName: details?.legal_name?.trim() || '',
    gstin: details?.gstin?.trim() || '',
    address: details?.registered_address?.trim() || '',
    defaultHsn: details?.default_hsn?.trim() || '',
    bankDetails: details?.bank_details?.trim() || '',
  };
}

export function setInvoiceHsnCodes(codes: Record<string, string>) {
  hsnByProduct = codes;
}

/** Each product's GST rate as a fraction (0 = GST off); unset products use GST_RATE. */
let gstRateByProduct: Record<string, number> = {};
export function setInvoiceGstRates(rates: Record<string, number>) {
  gstRateByProduct = rates;
}

/** Default rate: selling prices are GST-inclusive at this rate. */
const GST_RATE = 0.05;
function gstRateFor(productId: string): number {
  const r = gstRateByProduct[productId];
  return r == null ? GST_RATE : r;
}
/** The business is registered in Kerala: intra-state sales split CGST + SGST. */
const SELLER_STATE = 'kerala';

function hsnFor(productId: string): string {
  return hsnByProduct[productId] || business.defaultHsn;
}

function money(n: number): string {
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmt(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function esc(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function inr(n: number): string {
  return '₹' + Number(n).toLocaleString('en-IN');
}

// ─── TAX INVOICE (A4) ───────────────────────────────────────────────

// Invoice styles, shared by single and bulk printing. Sized so an invoice
// fits on one A4 page and is never split across two.
const INVOICE_CSS = `
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: 'Segoe UI', Tahoma, sans-serif; color:#222; }
  @page { size:A4; margin:10mm 12mm; }
  @media print {
    body { padding:0; }
    .no-print { display:none !important; }
    * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; color-adjust:exact !important; }
    .logo-footer { display:flex !important; background:#000 !important; }
    .logo-footer img { display:inline-block !important; visibility:visible !important; }
  }
  .invoice { max-width:720px; margin:0 auto; border:2px solid #222; break-inside:avoid; page-break-inside:avoid; }
  .section { padding:10px 16px; border-bottom:2px solid #222; break-inside:avoid; page-break-inside:avoid; }
  .section:last-child { border-bottom:none; }
  .title-bar { background:#222; color:#fff; text-align:center; padding:7px 16px; font-size:16px; font-weight:700; letter-spacing:3px; }
  .store-info { font-size:12px; line-height:1.45; }
  .store-name { font-size:15px; font-weight:700; margin-bottom:1px; }
  .two-col { display:flex; gap:20px; justify-content:space-between; }
  .two-col > div { flex:1; min-width:0; }
  .meta { font-size:12px; line-height:1.55; }
  .meta b { font-weight:600; }
  .label { font-size:10px; font-weight:700; letter-spacing:1.5px; color:#666; margin-bottom:4px; }
  .bill-to { font-size:12px; line-height:1.45; }
  .bill-to .name { font-size:13px; font-weight:700; }
  table { width:100%; border-collapse:collapse; font-size:12px; }
  thead tr { background:#f5f5f5; }
  th { padding:6px 8px; text-align:left; font-weight:700; font-size:10px; text-transform:uppercase; letter-spacing:0.5px; border-bottom:2px solid #222; }
  th.r { text-align:right; }
  th.c { text-align:center; }
  tr { break-inside:avoid; page-break-inside:avoid; }
  .cell { padding:6px 8px; border-bottom:1px solid #ddd; vertical-align:top; }
  .cell-num { width:30px; text-align:center; }
  .variant { font-size:10px; font-weight:700; color:#E8657B; }
  .cell-center { text-align:center; width:50px; }
  .cell-right { text-align:right; width:85px; }
  .totals { display:flex; flex-direction:column; gap:3px; font-size:12px; }
  .totals .row { display:flex; gap:16px; justify-content:space-between; }
  .totals .row.grand { border-top:2px solid #222; padding-top:5px; margin-top:3px; font-size:14px; font-weight:700; }
  .gst-table td { padding:4px 8px; border-bottom:1px solid #eee; }
  .gst-table td.r, .gst-table th.r { text-align:right; }
  .gst-table tr.total td { font-weight:700; border-top:2px solid #222; border-bottom:none; }
  .gst-note { font-size:10px; color:#666; margin-top:4px; line-height:1.4; }
  .footer { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; padding:8px 16px; background:#fafafa; }
  .terms { font-size:10px; color:#666; line-height:1.5; }
  .footer-brand { font-size:14px; font-weight:700; letter-spacing:2px; color:#222; text-align:right; }
  .footer-thanks { font-size:11px; color:#888; text-align:right; }
`;

function generateInvoiceHTML(order: Order): string {
  if (order.is_b2b) return generateB2bInvoiceHTML(order);
  const isCod = order.payment_method === 'cod';
  const codCharges = Number(order.cod_charges) || 0;

  const showHsn = order.items.some((item) => hsnFor(item.product_id));
  const discount = Number(order.discount) || 0;
  // Everything charged is GST-inclusive, so tax is backed out of the amounts.
  // Shipping and the COD fee are part of selling the goods (a composite
  // supply), so they carry the goods' rate: one GST line, not a separate 18%.
  // The 18% the courier charges the business on its fee is input credit.
  const grandTotal = Number(order.total) || 0;
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const goodsAmount = grandTotal;
  // Advance taken on a COD order; only the balance is collected on delivery.
  const advance = isCod ? Math.min(Number(order.advance_paid) || 0, grandTotal) : 0;
  // Split what was paid for goods (after discount, with shipping) across the
  // items by value, and back each part's GST out at that product's rate.
  const itemsValue = order.items.reduce((sum, item) => sum + (Number(item.subtotal) || 0), 0);
  const byRate = new Map<number, number>();
  order.items.forEach((item) => {
    const share = itemsValue > 0 ? (Number(item.subtotal) || 0) / itemsValue : 1 / order.items.length;
    const rate = gstRateFor(item.product_id);
    byRate.set(rate, (byRate.get(rate) || 0) + goodsAmount * share);
  });
  if (byRate.size === 0) byRate.set(GST_RATE, goodsAmount);
  const goodsByRate = [...byRate.entries()]
    .filter(([rate]) => rate > 0)
    .sort((a, b) => a[0] - b[0])
    .map(([rate, amount]) => ({ rate, gst: round2(amount - amount / (1 + rate)) }));
  const goodsGst = round2(goodsByRate.reduce((sum, g) => sum + g.gst, 0));
  const gst = goodsGst;
  const taxable = round2(grandTotal - gst);
  const intraState = (order.customer_state || '').trim().toLowerCase() === SELLER_STATE;
  const gstRow = (rate: number, amount: number) => {
    if (!intraState) return `<tr><td>IGST (${rate * 100}%)</td><td class="r">${money(amount)}</td></tr>`;
    const half = round2(amount / 2);
    return `<tr><td>CGST (${(rate * 100) / 2}%)</td><td class="r">${money(half)}</td></tr>
        <tr><td>SGST (${(rate * 100) / 2}%)</td><td class="r">${money(round2(amount - half))}</td></tr>`;
  };
  const gstRows = goodsByRate.map((g) => gstRow(g.rate, g.gst)).join('');
  const goodsRates = goodsByRate.map((g) => `${g.rate * 100}%`);
  const gstLabel = goodsRates.length !== 1 ? 'GST' : `GST (${goodsRates[0]})`;
  const goodsNote = goodsRates.length === 0
    ? 'No GST is charged on these goods'
    : `All prices are inclusive of ${goodsRates.join(' / ')} GST`;

  const itemRows = order.items.map((item, i) => `
    <tr>
      <td class="cell cell-num">${i + 1}</td>
      <td class="cell cell-product">${esc(item.product_name)}${
        variantLabel(item) ? `<br><span class="variant">${esc(variantLabel(item))}</span>` : ""
      }${
        comboLabel(item) ? `<br><span class="variant">Combo: ${esc(comboLabel(item))}</span>` : ""
      }</td>
      ${showHsn ? `<td class="cell cell-center">${esc(hsnFor(item.product_id))}</td>` : ''}
      <td class="cell cell-center">${item.quantity}</td>
      <td class="cell cell-right">${inr(item.price)}</td>
      <td class="cell cell-right">${inr(item.subtotal)}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Invoice - ${esc(order.order_number)}</title>
<style>
  ${INVOICE_CSS}
</style>
</head>
<body>
<div class="invoice">
  <!-- Title -->
  <div class="title-bar">TAX INVOICE</div>

  <!-- Store Info -->
  <div class="section store-info">
    <div class="store-name">${STORE.name}</div>
    ${business.legalName && business.legalName.toUpperCase() !== STORE.name ? `<div>${esc(business.legalName)}</div>` : ''}
    ${business.address
      ? `<div style="white-space:pre-line">${esc(business.address)}</div><div>Ph: ${STORE.phone}</div>`
      : `<div>${STORE.address1}</div>
    <div>${STORE.address2}</div>
    <div>Pin: ${STORE.pincode} &nbsp;|&nbsp; Ph: ${STORE.phone}</div>`}
    ${business.gstin ? `<div><b>GSTIN:</b> ${esc(business.gstin)}</div>` : ''}
  </div>

  <!-- Bill To + Invoice Meta -->
  <div class="section two-col">
    <div>
      <div class="label">BILL TO</div>
      <div class="bill-to">
        <div class="name">${esc(order.customer_name)}</div>
        <div>${esc(order.customer_address)}</div>
        <div>${esc(order.customer_city)}, ${esc(order.customer_state)}</div>
        <div>Pin: ${esc(order.customer_pincode)} &nbsp;|&nbsp; Ph: ${esc(order.customer_phone)}</div>
      </div>
    </div>
    <div class="meta" style="flex:0 0 auto;">
      <div><b>Invoice No:</b> ${esc(order.order_number)}</div>
      <div><b>Date:</b> ${fmt(order.created_at)}</div>
      <div><b>Payment:</b> ${isCod ? 'COD' : 'PREPAID'}</div>
      <div><b>Place of supply:</b> ${esc(order.customer_state || '')}</div>
      ${order.article_number ? `<div><b>Article No:</b> ${esc(order.article_number)}</div>` : ''}
    </div>
  </div>

  <!-- Items -->
  <div class="section">
    <div class="label">ITEMS</div>
    <table>
      <thead>
        <tr>
          <th class="c">#</th>
          <th>Product</th>
          ${showHsn ? '<th class="c">HSN</th>' : ''}
          <th class="c">Qty</th>
          <th class="r">Rate</th>
          <th class="r">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>
  </div>

  <!-- GST summary + Totals -->
  <div class="section two-col">
    <div>
      <div class="label">GST SUMMARY</div>
      <table class="gst-table">
        <tbody>
          <tr><td>Price before GST</td><td class="r">${money(taxable)}</td></tr>
          ${gstRows}
          <tr class="total"><td>Total incl. ${gstLabel}</td><td class="r">${money(grandTotal)}</td></tr>
        </tbody>
      </table>
      <div class="gst-note">${goodsNote}${codCharges > 0 ? ', including shipping and the COD fee' : ''}. ${intraState
        ? 'Intra-state supply (Kerala): CGST + SGST.'
        : `Inter-state supply to ${esc(order.customer_state || '')}: IGST.`}</div>
    </div>
    <div class="totals" style="flex:0 0 230px;">
      <div class="row"><span>Subtotal</span><span>${inr(order.subtotal)}</span></div>
      ${discount > 0 ? `<div class="row"><span>Discount${order.coupon_code ? ` (${esc(order.coupon_code)})` : ''}</span><span>&minus;${inr(discount)}</span></div>` : ''}
      <div class="row"><span>Shipping</span><span>${inr(order.shipping || 0)}</span></div>
      ${codCharges > 0 ? `<div class="row"><span>COD Charges</span><span>${inr(codCharges)}</span></div>` : ''}
      <div class="row grand"><span>GRAND TOTAL</span><span>${inr(order.total)}</span></div>
      ${advance > 0 ? `<div class="row"><span>Advance paid</span><span>&minus;${inr(advance)}</span></div>
      <div class="row grand"><span>BALANCE ON DELIVERY</span><span>${inr(grandTotal - advance)}</span></div>` : ''}
      ${isCod ? `<div style="margin-top:4px;font-size:10px;color:#666;">COD Settlement: ${(order.settlement_status || 'pending').toUpperCase()}</div>` : ''}
    </div>
  </div>

  <!-- Terms + Footer -->
  <div class="section footer">
    <div class="terms">
      <div><b>Terms &amp; Conditions</b></div>
      <div>&bull; Goods once sold will not be returned</div>
      <div>&bull; Subject to Ernakulam jurisdiction</div>
    </div>
    <div>
      <div class="footer-brand">${STORE.name}</div>
      <div class="footer-thanks">Thank you for your purchase!</div>
    </div>
  </div>
</div>

<div class="no-print" style="text-align:center;margin-top:24px;display:flex;gap:12px;justify-content:center;">
  <button onclick="window.print()" style="padding:10px 24px;background:#222;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer;">Print Invoice</button>
  <button onclick="(async()=>{try{await navigator.share({title:'Invoice ${esc(order.order_number)}',text:'Invoice from KHADI VASTHRA',url:window.location.href});}catch(e){navigator.clipboard?.writeText(window.location.href).then(()=>alert('Link copied!'));}})();" style="padding:10px 24px;background:#4b5563;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer;">Share Invoice</button>
</div>
</body>
</html>`;
}

// ─── B2B TAX INVOICE (A4) ───────────────────────────────────────────
// Rates are before GST, GST is added on top, and the courier charge is
// billed separately after the invoice total.
const B2B_CSS = `
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: Helvetica, Arial, sans-serif; color:#111; }
  @page { size:A4; margin:10mm 12mm; }
  @media print {
    .no-print { display:none !important; }
    * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
  }
  .b2b { max-width:720px; margin:0 auto; break-inside:avoid; page-break-inside:avoid; }
  .b2b .bar { background:#222; color:#fff; font-weight:700; }
  .b2b .title { text-align:center; font-size:18px; padding:12px; margin-bottom:8px; }
  .b2b .box { border:1px solid #222; margin-bottom:10px; }
  .b2b .seller { display:flex; justify-content:space-between; padding:12px 14px; font-size:12px; line-height:1.5; }
  .b2b .seller .name { font-size:14px; font-weight:700; margin-bottom:2px; }
  .b2b .metarow { display:flex; font-size:11px; }
  .b2b .metarow > div { padding:9px 10px; border-right:1px solid #222; flex:1; }
  .b2b .metarow > div:last-child { border-right:none; }
  .b2b .metarow b { font-size:12px; }
  .b2b .head { padding:7px 12px; font-size:13px; }
  .b2b .buyer { padding:8px 14px; font-size:12px; line-height:1.45; }
  .b2b .buyer .name { font-size:14px; font-weight:700; }
  .b2b table { width:100%; border-collapse:collapse; font-size:11px; }
  .b2b .items th { background:#eee; font-weight:700; padding:8px 6px; border:1px solid #222; text-align:center; }
  .b2b .items th.l { text-align:left; }
  .b2b .items td { padding:8px 6px; border:1px solid #222; text-align:center; font-weight:600; height:30px; }
  .b2b .items td.l { text-align:left; }
  .b2b .items td.r { text-align:right; }
  .b2b .count { display:flex; justify-content:space-between; background:#eee; padding:7px 12px; font-size:11px; font-weight:700; }
  .b2b .tax { display:flex; gap:0; margin-bottom:10px; }
  .b2b .tax > table { border:1px solid #222; }
  .b2b .tax td, .b2b .tax th { border:1px solid #222; padding:6px 8px; text-align:left; font-weight:400; }
  .b2b .tax .sum td:last-child { text-align:right; font-weight:700; font-size:13px; }
  .b2b .tax .strong td { font-weight:700; background:#eee; }
  .b2b .tax .pay td { background:#222; color:#fff; font-weight:700; }
  .b2b .foot { display:flex; border:1px solid #222; font-size:11px; line-height:1.5; }
  .b2b .foot > div { padding:10px 14px; }
  .b2b .foot .bank { flex:1.6; border-right:1px solid #222; white-space:pre-line; }
  .b2b .foot .sign { flex:1; text-align:center; font-weight:700; display:flex; flex-direction:column; justify-content:space-between; min-height:90px; }
  .b2b .foot .sign .auth { font-weight:400; font-size:10px; color:#555; }
`;

function generateB2bInvoiceHTML(order: Order): string {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const amt = (n: number) => '₹' + r2(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const lines = order.items.map((item) => ({
    amount: Number(item.subtotal) || 0,
    gstPercent: item.gst_rate != null ? Number(item.gst_rate) : B2B_DEFAULT_GST_PERCENT,
  }));
  const rows = b2bGstByRate(lines);
  const taxable = r2(rows.reduce((sum, r) => sum + r.taxable, 0));
  const gst = r2(rows.reduce((sum, r) => sum + r.gst, 0));
  const invoiceTotal = r2(taxable + gst);
  const courier = Number(order.shipping) || 0;
  const payable = Number(order.total) || r2(invoiceTotal + courier);
  const intraState = (order.customer_state || '').trim().toLowerCase() === SELLER_STATE;
  const totalQty = order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const d = new Date(order.created_at);
  const date = `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getFullYear()).slice(2)}`;
  const hsn = (item: Order['items'][number]) => item.hsn_code || (item.product_id ? hsnFor(item.product_id) : business.defaultHsn);
  const pad = Math.max(0, 5 - order.items.length);

  const itemRows = order.items.map((item, i) => `
      <tr>
        <td>${i + 1}</td>
        <td class="l">${esc(item.product_name)}${variantLabel(item) ? ` <span style="font-weight:400">(${esc(variantLabel(item))})</span>` : ''}</td>
        <td>${esc(hsn(item))}</td>
        <td>${item.quantity}</td>
        <td>${amt(Number(item.price) || 0)}</td>
        <td>${amt(Number(item.subtotal) || 0)}</td>
      </tr>`).join('') + Array.from({ length: pad }, () => '<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>').join('');

  const gstSplitRows = intraState
    ? `<tr class="sum"><td>CGST</td><td>${amt(gst / 2)}</td></tr><tr class="sum"><td>SGST</td><td>${amt(gst - r2(gst / 2))}</td></tr>`
    : `<tr class="sum"><td>IGST</td><td>${amt(gst)}</td></tr>`;

  const rateRows = rows.map((r) => `
          <tr><td><b>${r.gstPercent}%</b></td><td><b>${r.taxable.toLocaleString('en-IN')}</b></td><td><b>${r.gst.toLocaleString('en-IN')}</b></td></tr>`).join('');

  const bank = business.bankDetails;
  const sellerName = business.legalName || 'Khadivasthra';

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Invoice - ${esc(order.order_number)}</title>
<style>${B2B_CSS}</style>
</head>
<body>
<div class="b2b">
  <div class="bar title">TAX INVOICE</div>

  <div class="box seller">
    <div>
      <div class="name">${STORE.name}</div>
      ${business.address
        ? `<div style="white-space:pre-line">${esc(business.address)}</div><div>Ph: ${STORE.phone}</div>`
        : `<div>${STORE.address1}</div><div>${STORE.address2}</div><div>Pin: ${STORE.pincode} &nbsp;|&nbsp; Ph: ${STORE.phone}</div>`}
    </div>
    ${business.gstin ? `<div style="font-size:13px;"><b>GSTIN:</b> ${esc(business.gstin)}</div>` : ''}
  </div>

  <div class="box metarow">
    <div>Invoice No: <b>${esc(order.order_number)}</b></div>
    <div>Date: <b>${date}</b></div>
    <div>Payment: <b>${order.payment_method === 'cod' ? 'COD' : 'PREPAID'}</b></div>
    <div>Place of supply: <b>${esc((order.customer_state || '').toUpperCase())}</b></div>
  </div>

  <div class="box">
    <div class="bar head">BILL TO</div>
    <div class="buyer">
      <div class="name">${esc(order.customer_name)}</div>
      <div>${esc(order.customer_address)}</div>
      <div>${esc(order.customer_city)}, ${esc(order.customer_state)}</div>
      <div>Pin: ${esc(order.customer_pincode)} &nbsp;|&nbsp; Ph: ${esc(order.customer_phone)}${order.buyer_gstin ? ` &nbsp;|&nbsp; <b>GSTIN: ${esc(order.buyer_gstin)}</b>` : ''}</div>
    </div>
  </div>

  <div class="box" style="border-bottom:none;">
    <div class="bar head">ITEMS</div>
    <table class="items">
      <thead><tr><th style="width:36px">#</th><th class="l">PRODUCT</th><th style="width:90px">HSN CODE</th><th style="width:60px">QTY</th><th style="width:80px">RATE</th><th style="width:95px">AMOUNT</th></tr></thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div class="count"><span>Total Products: ${order.items.length}</span><span>Total Quantity: ${totalQty}</span></div>
  </div>

  <div class="tax">
    <table style="flex:1;">
      <tr><th colspan="3" style="background:#eee;font-weight:700;">GST TAX SUMMARY</th></tr>
      <tr><td>GST %</td><td>Taxable Value (₹)</td><td>GST (₹)</td></tr>${rateRows}
      <tr><td>Total (₹)</td><td colspan="2" style="text-align:center;"><b>${amt(invoiceTotal)}</b></td></tr>
    </table>
    <table style="flex:1;border-left:none;">
      <tr class="sum"><td>Taxable Amount</td><td>${amt(taxable)}</td></tr>
      ${gstSplitRows}
      <tr class="sum strong"><td>Invoice Total</td><td>${amt(invoiceTotal)}</td></tr>
      <tr class="sum"><td>Courier Charge (Separate)</td><td>${amt(courier)}</td></tr>
      <tr class="sum pay"><td>Total Payable</td><td>${amt(payable)}</td></tr>
    </table>
  </div>

  <div class="foot">
    <div class="bank"><b>Bank Details:</b>
${esc(bank)}</div>
    <div class="sign"><div>For ${esc(sellerName)}</div><div class="auth">Authorised Signatory</div></div>
  </div>
</div>

<div class="no-print" style="text-align:center;margin-top:24px;">
  <button onclick="window.print()" style="padding:10px 24px;background:#222;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer;">Print Invoice</button>
</div>
</body>
</html>`;
}

// ─── SHIPPING STICKER (4x6 inch) ────────────────────────────────────

function generateStickerHTML(order: Order): string {
  const isCod = order.payment_method === 'cod';
  const codCharges = Number(order.cod_charges) || 0;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const totalPcs = order.items.reduce((sum, item) => sum + item.quantity, 0);
  // What the courier collects: the total less any advance already paid.
  const labelAdvance = isCod ? Math.min(Number(order.advance_paid) || 0, Number(order.total) || 0) : 0;
  const codToCollect = (Number(order.total) || 0) - labelAdvance;
  const itemLines = order.items.map((item) =>
    `<div class="item-row"><span>${esc(item.product_name)}${
      variantLabel(item) ? ` <b>${esc(variantLabel(item))}</b>` : ""
    }${
      comboLabel(item) ? ` [${esc(comboLabel(item))}]` : ""
    } x${item.quantity}</span><span>${inr(item.subtotal)}</span></div>`
  ).join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Sticker - ${esc(order.order_number)}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; color:#000 !important; -webkit-text-fill-color:#000 !important; }
  body { font-family: 'Segoe UI', Tahoma, sans-serif; color:#000; }
  @page { size:3.93in 5.9in; margin:3mm; }
  @media print {
    body { padding:0; }
    .no-print { display:none !important; }
    * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; color-adjust:exact !important; }
    .logo-footer { display:flex !important; background:#000 !important; }
    .logo-footer img { display:inline-block !important; visibility:visible !important; }
  }
  .sticker { width:3.87in; margin:0 auto; border:2px solid #000; font-size:12px; }
  .row-section { padding:10px 12px; border-bottom:2px solid #000; }
  .row-section:last-child { border-bottom:none; }

  /* Top bar */
  .top-bar { display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border-bottom:2px solid #000; font-size:13px; font-weight:700; }
  .checkbox-group { display:flex; gap:16px; }
  .cb { display:inline-flex; align-items:center; gap:4px; }
  .cb-box { width:16px; height:16px; border:2px solid #000; display:inline-flex; align-items:center; justify-content:center; font-size:14px; font-weight:900; }
  .cb-box.checked { background:#000; color:#fff; }

  /* Article Number */
  .article-no { font-size:12px; font-weight:600; color:#000; padding:6px 12px; border-bottom:2px solid #000; }

  /* From */
  .from-label, .to-label { font-size:10px; font-weight:700; letter-spacing:1px; color:#000; margin-bottom:4px; }
  .from-section { font-size:11px; line-height:1.5; }
  .from-name { font-weight:700; font-size:12px; }

  /* To */
  .to-section { line-height:1.5; }
  .to-name { font-size:15px; font-weight:900; margin-bottom:2px; }
  .to-addr { font-size:12px; }
  .to-city { font-size:14px; font-weight:800; margin-top:4px; }
  .to-state { font-size:12px; }
  .to-phone { font-size:12px; margin-top:4px; }

  /* Items & Total */
  .items-section { font-size:11px; line-height:1.4; }
  .items-heading { font-size:10px; font-weight:700; letter-spacing:1px; color:#000; margin-bottom:4px; }
  .item-row { display:flex; justify-content:space-between; padding:2px 0; }
  .items-total { display:flex; justify-content:space-between; border-top:1px solid #000; margin-top:4px; padding-top:4px; font-size:12px; font-weight:800; }

  /* Logo footer */
  .logo-footer { display:flex !important; justify-content:space-between; align-items:center; padding:8px 12px; border-top:2px solid #000; background:#000 !important; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; color-adjust:exact !important; }
  .logo-footer img { height:36px; width:auto; display:inline-block !important; visibility:visible !important; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
</style>
</head>
<body>
<div class="sticker">
  <!-- Top: COD / PREPAID -->
  <div class="top-bar">
    <div class="checkbox-group">
      <span class="cb"><span class="cb-box${isCod ? ' checked' : ''}">${isCod ? '✓' : ''}</span> COD</span>
      <span class="cb"><span class="cb-box${!isCod ? ' checked' : ''}">${!isCod ? '✓' : ''}</span> PREPAID</span>
      ${isCod ? `<span style="font-size:14px; margin-left:8px;">${inr(codToCollect)}</span>` : ''}
    </div>
    <span style="font-size:11px; font-weight:700; letter-spacing:0.5px;">CID: 1248959333</span>
  </div>

  <!-- Article Number (COD only) -->
  ${isCod && order.article_number ? `<div class="article-no">Article No: ${esc(order.article_number)}</div>` : ''}

  <!-- From -->
  <div class="row-section from-section">
    <div class="from-label">From,</div>
    <div class="from-name">${STORE.name}</div>
    <div>${STORE.address1}</div>
    <div>${STORE.address2}</div>
    <div>Pin: ${STORE.pincode} &nbsp; Ph: ${STORE.phone}</div>
  </div>

  <!-- To -->
  <div class="row-section to-section">
    <div class="to-label">To,</div>
    <div class="to-name">${esc(order.customer_name)}</div>
    <div class="to-addr">${esc(order.customer_address)}</div>
    <div class="to-city">${esc(order.customer_city)}, ${esc(order.customer_state)}</div>
    <div class="to-phone">Pin: ${esc(order.customer_pincode)} &nbsp;|&nbsp; Ph: ${esc(order.customer_phone)}</div>
  </div>

  <!-- Items & Total -->
  <div class="row-section items-section">
    <div class="items-heading">${totalPcs} ITEM${totalPcs !== 1 ? 'S' : ''}</div>
    ${itemLines}
    ${codCharges > 0 ? `<div class="item-row"><span>COD Charges</span><span>${inr(codCharges)}</span></div>` : ''}
    <div class="items-total"><span>Total</span><span>${inr(order.total)}</span></div>
    ${labelAdvance > 0 ? `<div class="item-row"><span>Advance paid</span><span>&minus;${inr(labelAdvance)}</span></div>
    <div class="items-total"><span>Collect</span><span>${inr(codToCollect)}</span></div>` : ''}
  </div>

  <!-- Logo Footer -->
  <div class="logo-footer" style="display:flex !important; justify-content:space-between; align-items:center; padding:8px 12px; border-top:2px solid #000; background:#000 !important; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important;">
    <img src="${origin}/logo_languages/Artboard%201.webp" alt="Khadi Vasthra logo 1" style="height:36px; width:auto; display:inline-block !important; visibility:visible !important;" />
    <img src="${origin}/logo_languages/Artboard%202.webp" alt="Khadi Vasthra logo 2" style="height:36px; width:auto; display:inline-block !important; visibility:visible !important;" />
    <img src="${origin}/logo_languages/Artboard%203.webp" alt="Khadi Vasthra logo 3" style="height:36px; width:auto; display:inline-block !important; visibility:visible !important;" />
    <img src="${origin}/logo_languages/Artboard%204.webp" alt="Khadi Vasthra logo 4" style="height:36px; width:auto; display:inline-block !important; visibility:visible !important;" />
  </div>
</div>

<div class="no-print" style="text-align:center;margin-top:24px;">
  <button onclick="window.print()" style="padding:10px 24px;background:#222;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer;">Print Sticker</button>
  <p style="margin-top:12px;font-size:12px;color:#666;">Tip: Enable "Print backgrounds" and "Print images" in your browser print settings for best results.</p>
</div>
</body>
</html>`;
}

// ─── BULK PRINT ─────────────────────────────────────────────────────

function generateBulkHTML(orders: Order[], type: 'invoice' | 'sticker'): string {
  const generator = type === 'invoice' ? generateInvoiceHTML : generateStickerHTML;

  const pages = orders.map((order) => {
    const html = generator(order);
    const bodyMatch = html.match(/<body>([\s\S]*?)<div class="no-print"/);
    return bodyMatch ? bodyMatch[1] : '';
  });

  const pageSize = type === 'invoice'
    ? '@page { size:A4; margin:10mm 12mm; }'
    : '@page { size:3.93in 5.9in; margin:3mm; }';

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Bulk ${type === 'invoice' ? 'Invoices' : 'Stickers'} (${orders.length})</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: 'Segoe UI', Tahoma, sans-serif; color:#222; padding:20px; }
  .page-break { page-break-after:always; margin-bottom:30px; }
  .page-break:last-child { page-break-after:avoid; margin-bottom:0; }
  @media print {
    body { padding:0; }
    .no-print { display:none !important; }
    .page-break { margin-bottom:0; }
    * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; color-adjust:exact !important; }
    .logo-footer { display:flex !important; background:#000 !important; }
    .logo-footer img { display:inline-block !important; visibility:visible !important; }
  }
  ${pageSize}

  ${type === 'invoice' ? INVOICE_CSS + B2B_CSS : ''}

  /* Sticker styles (duplicated for bulk context) */
  .sticker { width:3.87in; margin:0 auto; border:2px solid #000; font-size:12px; }
  .row-section { padding:10px 12px; border-bottom:2px solid #000; }
  .row-section:last-child { border-bottom:none; }
  .top-bar { display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border-bottom:2px solid #000; font-size:13px; font-weight:700; }
  .checkbox-group { display:flex; gap:16px; }
  .cb { display:inline-flex; align-items:center; gap:4px; }
  .cb-box { width:16px; height:16px; border:2px solid #000; display:inline-flex; align-items:center; justify-content:center; font-size:14px; font-weight:900; }
  .cb-box.checked { background:#000; color:#fff; }
  .article-no { font-size:12px; font-weight:600; color:#000; padding:6px 12px; border-bottom:2px solid #000; }
  .from-label, .to-label { font-size:10px; font-weight:700; letter-spacing:1px; color:#000; margin-bottom:4px; }
  .from-section { font-size:11px; line-height:1.5; }
  .from-name { font-weight:700; font-size:12px; }
  .to-section { line-height:1.5; }
  .to-name { font-size:15px; font-weight:900; margin-bottom:2px; }
  .to-addr { font-size:12px; }
  .to-city { font-size:14px; font-weight:800; margin-top:4px; }
  .to-state { font-size:12px; }
  .to-phone { font-size:12px; margin-top:4px; }
  .items-section { font-size:11px; line-height:1.4; }
  .items-heading { font-size:10px; font-weight:700; letter-spacing:1px; color:#000; margin-bottom:4px; }
  .item-row { display:flex; justify-content:space-between; padding:2px 0; }
  .items-total { display:flex; justify-content:space-between; border-top:1px solid #000; margin-top:4px; padding-top:4px; font-size:12px; font-weight:800; }
  .logo-footer { display:flex !important; justify-content:space-between; align-items:center; padding:8px 12px; border-top:2px solid #000; background:#000 !important; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
  .logo-footer img { height:36px; width:auto; display:inline-block !important; visibility:visible !important; }
</style>
</head>
<body>
  ${pages.map((p) => `<div class="page-break">${p}</div>`).join('\n')}
  <div class="no-print" style="text-align:center;margin-top:24px;">
    <button onclick="window.print()" style="padding:10px 24px;background:#222;color:#fff;border:none;border-radius:6px;font-size:14px;cursor:pointer;">Print All (${orders.length})</button>
    <p style="margin-top:12px;font-size:12px;color:#666;">Tip: Enable "Print backgrounds" and "Print images" in your browser print settings for best results.</p>
  </div>
</body>
</html>`;
}

// ─── PUBLIC API ──────────────────────────────────────────────────────

export function printOrder(order: Order, type: 'invoice' | 'sticker') {
  const html = type === 'invoice' ? generateInvoiceHTML(order) : generateStickerHTML(order);
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;
  printWindow.document.write(html);
  printWindow.document.close();
}

/** A sample invoice for Admin → Settings, to see the GST layout before any order. */
export function previewInvoice(state: 'Kerala' | 'Karnataka') {
  const sample = {
    order_number: 'SAMPLE-0001',
    created_at: new Date().toISOString(),
    customer_name: 'Sample Customer',
    customer_phone: '9999999999',
    customer_address: 'Sample address',
    customer_city: state === 'Kerala' ? 'Kochi' : 'Bengaluru',
    customer_state: state,
    customer_pincode: state === 'Kerala' ? '682001' : '560001',
    items: [{ product_id: 'sample', product_name: 'Sample Mundu', price: 1000, quantity: 1 }],
    subtotal: 1000,
    discount: 0,
    shipping: 49,
    cod_charges: 0,
    total: 1049,
    payment_method: 'online',
  } as unknown as Order;
  printOrder(sample, 'invoice');
}

export function printOrders(orders: Order[], type: 'invoice' | 'sticker') {
  if (orders.length === 0) return;
  if (orders.length === 1) {
    printOrder(orders[0], type);
    return;
  }
  const html = generateBulkHTML(orders, type);
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;
  printWindow.document.write(html);
  printWindow.document.close();
}
