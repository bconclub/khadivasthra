// B2B (trade) orders: rates are before GST and GST is added on top, unlike
// retail orders where prices already include GST. The courier charge is
// billed separately, outside the GST.

/** GST rate (percent) used when a product has none set. */
export const B2B_DEFAULT_GST_PERCENT = 5;

export interface B2bLine {
  /** Rate x quantity, before GST. */
  amount: number;
  /** GST rate in percent, e.g. 5. */
  gstPercent: number;
}

export interface B2bGstRow {
  gstPercent: number;
  taxable: number;
  gst: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Taxable value and GST for each rate, rounded per rate. */
export function b2bGstByRate(lines: B2bLine[]): B2bGstRow[] {
  const byRate = new Map<number, number>();
  for (const l of lines) {
    const rate = Number.isFinite(l.gstPercent) ? Math.max(0, l.gstPercent) : B2B_DEFAULT_GST_PERCENT;
    byRate.set(rate, (byRate.get(rate) || 0) + (Number(l.amount) || 0));
  }
  return [...byRate.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([gstPercent, taxable]) => ({ gstPercent, taxable: round2(taxable), gst: round2((taxable * gstPercent) / 100) }));
}

/** Total GST added on top of the B2B rates. */
export function b2bGstTotal(lines: B2bLine[]): number {
  return round2(b2bGstByRate(lines).reduce((sum, r) => sum + r.gst, 0));
}

/** A product's GST percent for B2B billing. */
export function productGstPercent(product: { gst_rate?: number | null } | null | undefined): number {
  const r = product?.gst_rate;
  return r == null || !Number.isFinite(Number(r)) ? B2B_DEFAULT_GST_PERCENT : Number(r);
}

/** Starting B2B rate for a product: its price before GST. */
export function productB2bRate(product: { price: number; base_price?: number | null; gst_rate?: number | null }): number {
  const base = Number(product.base_price);
  if (Number.isFinite(base) && base > 0) return round2(base);
  return round2(Number(product.price) / (1 + productGstPercent(product) / 100));
}
