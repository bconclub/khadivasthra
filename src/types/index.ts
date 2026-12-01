// Database row types (matching Supabase table schemas)

// Admin access control -------------------------------------------------------
// Per-section permission keys. 'super_admin' role implies all of these.
export const ADMIN_SECTIONS = [
  'dashboard',
  'products',
  'categories',
  'orders',
  'banners',
  'settings',
  'users',
  'investors',
  'looks',
  'wholesale',
  'combos',
  'offers',
] as const;

export type AdminSection = (typeof ADMIN_SECTIONS)[number];

export type AdminRole = 'super_admin' | 'staff';

export interface AdminProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: AdminRole;
  permissions: AdminSection[];
  is_active: boolean;
  created_at: string;
}

export interface ProductDetails {
  material?: string;
  weave?: string;
  fit?: string;
  pattern?: string;
  origin?: string;
  dimensions?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Product color with images
export interface ProductColor {
  id: string;
  product_id: string;
  name: string;
  hex_code: string;
  images: string[];
  sort_order: number;
  created_at: string;
  updated_at: string;
  variants?: ProductVariant[];
}

// Product variant (size-level stock)
export interface ProductVariant {
  id: string;
  product_id: string;
  color_id: string;
  size: string;
  sku: string;
  stock_quantity: number;
  price_adjustment: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Joined data
  color?: ProductColor;
  // Used during form submission to resolve new colors
  color_name?: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category_id: string;
  price: number;
  compare_price: number | null;
  /** HSN code for GST invoices; missing until its migration runs. */
  hsn_code?: string | null;
  /** The brand's price before the offer and GST; arrives with a migration. */
  base_price?: number | null;
  production_cost?: number | null;
  packaging_cost?: number | null;
  markup?: number | null;
  landing_cost?: number | null;
  margin_percent?: number | null;
  gst_rate?: number | null;
  description: string;
  long_description: string | null;
  image_url: string | null;
  images: string[];
  material: string | null;
  colours: string[];
  sizes: string[];
  care_instructions: string[];
  details: ProductDetails | null;
  in_stock: boolean;
  stock_quantity: number;
  is_active: boolean;
  is_featured: boolean;
  is_new: boolean;
  is_best_seller: boolean;
  has_variants: boolean;
  display_order: number;
  weight: number;
  length: number;
  breadth: number;
  height: number;
  // Investable bifurcation + design metadata
  is_investable: boolean;
  design_name: string | null;
  design_code: string | null;        // human "Design ID"
  design_preview_url: string | null; // Design Photo (distinct from product photo)
  product_type: ProductType | null;
  manufactured_quantity: number;
  unit_cost: number | null;
  // Wholesale (trade) channel. The flag is public; the trade price itself
  // lives in `wholesale_prices`, which retail visitors cannot read.
  is_wholesale: boolean;
  created_at: string;
  updated_at: string;
}

export type ProductType = 'single_mundu' | 'double_mundu';

export interface ProductWithCategory extends Product {
  category: Category;
  colors?: ProductColor[];
  variants?: ProductVariant[];
}

export interface OrderItem {
  product_id: string;
  product_name: string;
  product_image: string | null;
  price: number;
  compare_price?: number | null;
  discount_percent?: number | null;
  quantity: number;
  subtotal: number;
  variant_id?: string | null;
  color_id?: string | null;
  color_name?: string | null;
  size?: string | null;
  /** Present when this line was bought as part of a combo. */
  combo?: ComboLineMeta;
  /** B2B orders: GST percent added on top of the (pre-GST) price. */
  gst_rate?: number | null;
  /** B2B orders: HSN code for this line. */
  hsn_code?: string | null;
}

export type OrderStatus = 'pending' | 'confirmed' | 'billed' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cod';
export type PaymentMethod = 'online' | 'cod';
/** Which gateway takes online payments; switched in Admin → Settings. */
export type PaymentGateway = 'razorpay' | 'easebuzz';

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  customer_address: string;
  customer_city: string;
  customer_state: string;
  customer_pincode: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  notes: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  /** NULL on Razorpay and COD orders placed before Easebuzz was added. */
  payment_gateway?: PaymentGateway | null;
  gateway_txn_id?: string | null;
  gateway_payment_id?: string | null;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  article_number: string | null;
  invoice_number: string | null;
  cod_charges: number;
  settlement_status: 'pending' | 'received' | 'settled';
  amount_received: number | null;
  /** Taken up front on a COD order; the courier collects total - advance_paid. */
  advance_paid?: number | null;
  /** B2B (trade) order: prices are before GST and gst_amount is added on top. */
  is_b2b?: boolean | null;
  /** Buyer's GSTIN on a B2B order. */
  buyer_gstin?: string | null;
  /** GST added on top on a B2B order; 0 for retail. */
  gst_amount?: number | null;
  settlement_date: string | null;
  is_billed: boolean;
  billed_at: string | null;
  shipping_provider: 'shipway' | 'shiprocket' | 'indiapost' | null;
  shiprocket_order_id: string | null;
  shipment_id: string | null;
  shipping_provider_order_id: string | null;
  shipping_provider_shipment_id: string | null;
  shipping_status: string | null;
  shipping_label_url: string | null;
  courier_id: string | null;
  awb_code: string | null;
  courier_name: string | null;
  tracking_url: string | null;
  charged_weight: number | null;
  shipping_metadata: Record<string, unknown>;
  // Coupon / influencer attribution. Enforced by a DB trigger on insert.
  coupon_code: string | null;
  discount: number;
  referrer_name: string | null;
  referral_source: 'code' | 'link' | null;
  created_at: string;
  updated_at: string;
}

export interface ShippingRate {
  courier_company_id: number;
  courier_name: string;
  rate: number;
  etd: string;
  estimated_delivery_days: number;
}

export interface ServiceabilityResult {
  available: boolean;
  rates: ShippingRate[];
  cheapest_rate: number;
  fastest_etd: string;
  cod_available: boolean;
  cod_cheapest_rate: number;
}

export interface TrackingScan {
  date: string;
  activity: string;
  location: string;
}

export interface TrackingResult {
  status: string;
  current_status: string;
  tracking_url: string | null;
  etd: string | null;
  scans: TrackingScan[];
}

export interface ShippingTier {
  max_items: number;
  rate: number;
}

export interface SiteSettings {
  id: string;
  whatsapp_number: string;
  store_name: string;
  store_email: string | null;
  store_phone: string;
  store_address: string;
  shipping_info: string | null;
  return_policy: string | null;
  /** Missing until the cancellation-policy migration runs. */
  cancellation_policy?: string | null;
  /** Business details as per GST. Missing until their migration runs. */
  legal_name?: string | null;
  gstin?: string | null;
  registered_address?: string | null;
  /** HSN used on invoices for products without their own. */
  default_hsn?: string | null;
  /** Bank details printed on B2B invoices. */
  bank_details?: string | null;
  announcement_text: string | null;
  cod_enabled: boolean;
  /** Missing until the payment-gateway migration runs; treat as Razorpay. */
  payment_gateway?: PaymentGateway;
  is_store_open: boolean;
  shipping_tiers: ShippingTier[] | null;
  /** Master switch for the Shop the Look section and its pages. */
  looks_enabled: boolean;
  /** Festive (Diwali) homepage section. Missing until its migration runs. */
  festive_enabled?: boolean;
  /** Master switch for the wholesale channel and its pages. */
  wholesale_enabled: boolean;
  /** Master switch for combo offers and their pages. */
  combos_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductView {
  id: string;
  product_id: string;
  viewed_at: string;
  session_id: string | null;
}

// Banner types
export type BannerSize = 'hero' | 'wide' | 'square' | 'tall';
export type BannerLinkType = 'product' | 'category' | 'url' | 'none';
export type BannerPlacement = 'hero_background' | 'homepage_hero' | 'heritage' | 'shop' | 'offers' | 'general';

export interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string;
  mobile_image_url: string | null;
  size: BannerSize;
  placement: BannerPlacement;
  link_type: BannerLinkType;
  link_value: string | null;
  display_order: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
}

// Shop the Look ------------------------------------------------------------

export interface Look {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string;
  mobile_image_url: string | null;
  is_featured: boolean;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  /** Joined: the products styled in this look, in curated order. */
  products?: ProductWithCategory[];
  product_count?: number;
}

export type LookFormData = Omit<
  Look,
  'id' | 'created_at' | 'updated_at' | 'products' | 'product_count'
>;

// Form types for admin CRUD
export type ProductFormData = Omit<Product, 'id' | 'created_at' | 'updated_at'>;
export type CategoryFormData = Omit<Category, 'id' | 'created_at' | 'updated_at'>;
export type BannerFormData = Omit<Banner, 'id' | 'created_at' | 'updated_at'>;

// Cart item type (compatible with existing CartContext)
export interface CartItem {
  id: string;
  name: string;
  slug?: string;
  price: number;
  image: string;
  quantity: number;
  variant_id?: string;
  color_id?: string;
  color_name?: string;
  size?: string;
  /** Available stock snapshot — caps quantity in cart/checkout. */
  stock?: number;
  /**
   * Set on the lines that make up a combo. The lines stay one-per-product so
   * stock and investor payouts keep working; this is what groups them back
   * together for display, and what holds the fixed combo price.
   */
  combo?: ComboLineMeta;
}

/**
 * Combo identity carried as metadata on an ordinary product line.
 * combo_line is a stable key shared by every line of one configured combo, so
 * two differently-configured instances of the same combo never merge while an
 * identical repeat does.
 */
export interface ComboLineMeta {
  combo_id: string;
  combo_name: string;
  combo_line: string;
  combo_price: number;
}

// Investor portal -----------------------------------------------------------

export type InvestmentStatus = 'active' | 'completed';
export type SettlementStatus = 'pending' | 'paid';
export type InvestorDocType =
  | 'agreement'
  | 'settlement_statement'
  | 'sales_report'
  | 'tax_gst'
  | 'other';

export interface Investor {
  id: string;
  investor_code: string | null;
  full_name: string;
  mobile: string | null;
  email: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Investment {
  id: string;
  investor_id: string;
  product_id: string;
  start_date: string;
  end_date: string | null;
  status: InvestmentStatus;
  amount_invested: number;
  units_allocated: number;
  per_unit_payout: number;
  next_settlement_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // joined
  product?: Product;
  investor?: Investor;
}

export interface Settlement {
  id: string;
  investment_id: string;
  period_start: string | null;
  period_end: string | null;
  units_settled: number;
  amount: number;
  settlement_date: string;
  next_due_date: string | null;
  status: SettlementStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface InvestorDocument {
  id: string;
  investor_id: string;
  investment_id: string | null;
  doc_type: InvestorDocType;
  title: string;
  file_path: string;
  uploaded_by: string | null;
  created_at: string;
}

export interface InvestorNotification {
  id: string;
  investor_id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_by: string | null;
  created_at: string;
}

export interface ActivityLogEntry {
  id: string;
  actor_id: string | null;
  actor_type: 'admin' | 'investor' | 'system';
  action: string;
  entity: string | null;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

// Row returned by the get_investor_dashboard() RPC — one per investment.
export interface DesignPerformance {
  investment_id: string;
  product_id: string;
  design_code: string | null;
  design_name: string | null;
  product_name: string;
  product_image: string | null;
  design_preview: string | null;
  category_name: string | null;
  product_type: ProductType | null;
  status: InvestmentStatus;
  start_date: string;
  end_date: string | null;
  next_settlement_date: string | null;
  amount_invested: number;
  units_allocated: number;
  per_unit_payout: number;
  manufactured_quantity: number;
  remaining_stock: number;
  units_sold: number;
  sales_value: number;
  earnings: number;
  settled_amount: number;
  pending_amount: number;
  progress_pct: number;
}

export interface SalesTrendPoint {
  period: string;
  units: number;
  sales_value: number;
}

// Checkout form data
export interface CheckoutFormData {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

// Wholesale (trade) channel -------------------------------------------------

export type WholesaleEnquiryStatus = 'new' | 'contacted' | 'quoted' | 'won' | 'lost';

export interface WholesaleAccount {
  id: string;
  account_code: string | null;
  business_name: string;
  contact_name: string;
  phone: string | null;
  email: string | null;
  gst_number: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  /** The approval gate. A buyer registers inactive; an admin flips this on. */
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Trade price for one product. Readable only by approved buyers and admins. */
export interface WholesalePrice {
  product_id: string;
  price: number;
  min_qty: number;
  created_at: string;
  updated_at: string;
}

export interface WholesaleEnquiryItem {
  product_id: string;
  product_name: string;
  product_image: string | null;
  wholesale_price: number;
  quantity: number;
  subtotal: number;
  min_qty: number;
}

export interface WholesaleEnquiry {
  id: string;
  enquiry_number: string | null;
  account_id: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  business_name?: string | null;
  items: WholesaleEnquiryItem[];
  item_count: number;
  estimated_total: number;
  status: WholesaleEnquiryStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  /** Joined for the admin list. */
  account?: WholesaleAccount;
}

/** A line held in the buyer's local enquiry basket before it is submitted. */
export interface WholesaleCartItem {
  product_id: string;
  name: string;
  slug: string;
  image: string;
  wholesale_price: number;
  min_qty: number;
  quantity: number;
}

// Combos --------------------------------------------------------------------

export interface Combo {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  mobile_image_url: string | null;
  /** One fixed price for the whole combo, whatever the shopper picks. */
  combo_price: number;
  choose_count: number;
  allow_duplicates: boolean;
  is_featured: boolean;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  /** Joined: the pool a shopper chooses from, in curated order. */
  products?: ProductWithCategory[];
  product_count?: number;
}

export type ComboFormData = Omit<
  Combo,
  'id' | 'created_at' | 'updated_at' | 'products' | 'product_count'
>;

// Coupons / influencer referrals ---------------------------------------------

export type CouponKind = 'percent' | 'flat';
export type CouponSource = 'influencer' | 'campaign' | 'partner' | 'other';

export interface Coupon {
  id: string;
  code: string;
  owner_name: string;
  owner_handle: string | null;
  source: CouponSource;
  kind: CouponKind;
  value: number;
  min_subtotal: number;
  max_discount: number | null;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  used_count: number;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type CouponFormData = Omit<Coupon, 'id' | 'used_count' | 'created_at' | 'updated_at'>;

/** What evaluate_coupon() says about a code against a subtotal. */
export interface CouponEvaluation {
  valid: boolean;
  code: string | null;
  owner_name: string | null;
  kind: CouponKind | null;
  value: number | null;
  discount: number;
  message: string | null;
}

/** The coupon the shopper is carrying into checkout, and how they got it. */
export interface AppliedCoupon {
  code: string;
  source: 'code' | 'link';
}
