import { apiRequest } from "./client";

interface Envelope<T> {
  success: boolean;
  data: T;
  request_id: string;
}

/** Quantities and money arrive as exact decimal strings. */
export type Decimal = string;

export interface Product {
  id: string;
  sku: string;
  name: string;
  aliases: string;
  category: string | null;
  brand: string | null;
  unit: string;
  hsn_code: string | null;
  gst_rate: Decimal | null;
  sale_price: Decimal;
  reorder_level: Decimal;
  track_batches: boolean;
  track_expiry: boolean;
  attributes: Record<string, string>;
  is_active: boolean;
  stock: Decimal;
  on_hand: Decimal;
  next_expiry: string | null;
  low_stock: boolean;
}

export interface Batch {
  id: string;
  product_id: string;
  batch_no: string;
  expiry_date: string | null;
  qty_on_hand: Decimal;
  cost_price: Decimal;
  status: "ok" | "expiring" | "expired";
  product_name?: string;
  sku?: string;
  unit?: string;
}

export interface ProductDetail extends Product {
  batches: Batch[];
  codes: { id: string; code: string; kind: string; batch_id: string | null }[];
}

export interface ProductInput {
  name: string;
  aliases: string;
  category: string | null;
  brand: string | null;
  unit: string;
  hsn_code: string | null;
  gst_rate: string | null;
  sale_price: string;
  reorder_level: string;
  attributes: Record<string, string>;
}

export interface Party {
  id: string;
  name: string;
  phone: string | null;
  gstin: string | null;
  city: string | null;
  address: string | null;
  is_active: boolean;
}
export type PartyInput = Omit<Party, "id">;
export type PartyKind = "customers" | "suppliers";

export interface DocumentHeader {
  id: string;
  number: string;
  doc_date: string;
  status: "posted" | "reversed";
  total: Decimal;
  note: string | null;
  party_name: string | null;
  line_count: number;
  created_at: string;
  reversal_reason: string | null;
  paid?: Decimal;
}
export interface DocumentDetail extends DocumentHeader {
  subtotal?: Decimal;
  discount?: Decimal;
  due?: Decimal;
  payments?: SalePayment[];
  items: {
    product_id: string;
    product_name: string;
    unit: string;
    batch_no: string;
    expiry_date: string | null;
    qty: Decimal;
    unit_price: Decimal;
    line_total: Decimal;
  }[];
}
export type PaymentMethod = "cash" | "upi" | "card" | "bank" | "cheque";
export interface SalePayment {
  id: string;
  number: string;
  method: PaymentMethod;
  amount: Decimal;
  reference: string | null;
  pay_date: string;
  can_reverse: boolean;
}
export interface PaymentRow extends Omit<SalePayment, "can_reverse"> {
  sale_id: string;
  sale_number: string;
  party_name: string | null;
}
export interface Due {
  id: string;
  number: string;
  doc_date: string;
  total: Decimal;
  due: Decimal;
  name: string | null;
  phone: string | null;
}
export interface ShopSettings {
  upi_id: string | null;
  public_enabled: boolean;
  public_show_price: boolean;
  public_chat: boolean;
  public_daily_messages: number;
}
export interface ShopDetails extends ShopSettings {
  name: string;
  phone: string | null;
  address: string | null;
}
export type DocumentKind = "purchases" | "sales";

export interface Movement {
  id: string;
  product_name: string;
  unit: string;
  batch_no: string;
  qty: Decimal;
  kind: string;
  reference: string | null;
  note: string | null;
  created_at: string;
}

export interface ScanMatch {
  product: Product;
  batch: Batch | null;
}
export interface ScanEvent {
  seq: number;
  code: string;
  match: ScanMatch | null;
}

export interface ImportResult {
  rows: number;
  new_products: number;
  stock_entries: number;
  errors: { row: number; message: string }[];
  error_count: number;
  saved: boolean;
}

export interface Summary {
  date: string;
  today_sales: Decimal;
  today_count: number;
  month_sales: Decimal;
  month_count: number;
  products: number;
}

export function commerceApi(tenantCode: string) {
  const base = `/tenants/${encodeURIComponent(tenantCode)}`;
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    return (await apiRequest<Envelope<T>>(`${base}${path}`, { method, body })).data;
  }
  return {
    products: (q = "", archived = false) =>
      call<{ products: Product[]; total: number }>(
        "GET",
        `/products?q=${encodeURIComponent(q)}&archived=${archived}`
      ),
    product: (id: string) => call<{ product: ProductDetail }>("GET", `/products/${id}`),
    lookup: (code: string) => call<ScanMatch>("GET", `/products/lookup?code=${encodeURIComponent(code)}`),
    createProduct: (
      body: ProductInput & { sku: string; track_batches: boolean; track_expiry: boolean; code: string | null }
    ) => call<{ product: ProductDetail }>("POST", "/products", body),
    updateProduct: (id: string, body: ProductInput & { is_active: boolean }) =>
      call<{ product: ProductDetail }>("PUT", `/products/${id}`, body),
    linkCode: (id: string, code: string) => call<{ code: string }>("POST", `/products/${id}/codes`, { code }),
    label: (id: string, batchId: string | null) =>
      call<{ code: string }>("POST", `/products/${id}/labels`, { batch_id: batchId }),
    importStock: (filename: string, contentBase64: string, dryRun: boolean) =>
      call<ImportResult>("POST", "/products/import", {
        filename,
        content_base64: contentBase64,
        dry_run: dryRun,
      }),

    batches: () => call<{ batches: Batch[] }>("GET", "/inventory/batches"),
    movements: () => call<{ movements: Movement[] }>("GET", "/inventory/movements"),
    alerts: () => call<{ low_stock: Product[]; expiring: Batch[] }>("GET", "/inventory/alerts"),
    summary: () => call<Summary>("GET", "/inventory/summary"),
    adjust: (batchId: string, countedQty: string, reason: string) =>
      call<{ difference: Decimal }>("POST", "/inventory/adjustments", {
        batch_id: batchId,
        counted_qty: countedQty,
        reason,
      }),

    parties: (kind: PartyKind) => call<Record<PartyKind, Party[]>>("GET", `/${kind}`),
    saveParty: (kind: PartyKind, body: PartyInput, id?: string) =>
      call<{ customer?: Party; supplier?: Party }>(id ? "PUT" : "POST", id ? `/${kind}/${id}` : `/${kind}`, body),

    documents: (kind: DocumentKind) => call<Record<DocumentKind, DocumentHeader[]>>("GET", `/${kind}`),
    document: (kind: DocumentKind, id: string) =>
      call<{ purchase?: DocumentDetail; sale?: DocumentDetail }>("GET", `/${kind}/${id}`),
    createDocument: (kind: DocumentKind, body: Record<string, unknown>) =>
      call<{ purchase?: DocumentDetail; sale?: DocumentDetail }>("POST", `/${kind}`, body),
    reverse: (kind: DocumentKind, id: string, reason: string) =>
      call<{ purchase?: DocumentDetail; sale?: DocumentDetail }>("POST", `/${kind}/${id}/reverse`, { reason }),

    shop: () => call<ShopDetails>("GET", "/billing/shop"),
    saveShop: (body: ShopSettings) => call<unknown>("PUT", "/billing/shop", body),
    pay: (body: {
      sale_id: string;
      method: PaymentMethod;
      amount: string;
      reference: string | null;
      idempotency_key: string;
    }) => call<{ number: string }>("POST", "/billing/payments", body),
    undoPayment: (id: string) => call<{ number: string }>("POST", `/billing/payments/${id}/reverse`),
    payments: () => call<{ payments: PaymentRow[] }>("GET", "/billing/payments"),
    dues: () => call<{ dues: Due[] }>("GET", "/billing/dues"),
    collection: (date: string) =>
      call<{ day: string; methods: Partial<Record<PaymentMethod, Decimal>>; total: Decimal }>(
        "GET",
        `/billing/collection${date ? `?day=${date}` : ""}`
      ),

    startScanner: () => call<{ id: string; token: string; pair_expires_at: string }>("POST", "/scanner/sessions"),
    scannerEvents: (id: string, after: number) =>
      call<{ status: "waiting" | "connected" | "closed"; events: ScanEvent[] }>(
        "GET",
        `/scanner/sessions/${id}/events?after=${after}`
      ),
    stopScanner: (id: string) => call<{ status: string }>("DELETE", `/scanner/sessions/${id}`),
  };
}

export type CommerceApi = ReturnType<typeof commerceApi>;
