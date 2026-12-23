import type { WorkspaceSummary } from "@/types";
import type { ChartDataPoint } from "@/components/charts/ChartWidgets";

/**
 * DEMO / UI PREVIEW FIXTURES ONLY.
 * Strictly isolated from production API services (/api/v1).
 * Never represent these records as live database or financial state.
 */

export const DEMO_WORKSPACES: WorkspaceSummary[] = [
  {
    id: "ws-agro-guntur",
    name: "Sri Lakshmi Agro Distributors",
    industry: "agro",
    role: "owner",
    status: "active",
    city: "Guntur, AP",
    gstin: "37DEMO0001A1Z5",
    dbName: "vkr36_tenant_demo_agro (Preview)",
    lastActiveAt: "Preview Fixture",
  },
  {
    id: "ws-aqua-bhimavaram",
    name: "Godavari Aqua Feeds & Probiotics",
    industry: "aqua",
    role: "manager",
    status: "active",
    city: "Bhimavaram, AP",
    gstin: "37DEMO0002B1Z8",
    dbName: "vkr36_tenant_demo_aqua (Preview)",
    lastActiveAt: "Preview Fixture",
  },
  {
    id: "ws-retail-hyderabad",
    name: "Narmada Kirana & FMCG Wholesale",
    industry: "retail",
    role: "owner",
    status: "provisioning",
    city: "Hyderabad, TS",
    gstin: "36DEMO0003C1Z2",
    dbName: "vkr36_tenant_demo_retail (Preview)",
    lastActiveAt: "Preview Fixture",
  },
];

export const DEMO_REVENUE_SERIES: ChartDataPoint[] = [
  { label: "Mon", primary: 142000, secondary: 98000 },
  { label: "Tue", primary: 186000, secondary: 134000 },
  { label: "Wed", primary: 164000, secondary: 121000 },
  { label: "Thu", primary: 215000, secondary: 169000 },
  { label: "Fri", primary: 248000, secondary: 192000 },
  { label: "Sat", primary: 279000, secondary: 210000 },
];

export const DEMO_PRODUCTS = [
  {
    id: "prd-1",
    sku: "AGRO-IMID-178",
    name: "Imidacloprid 17.8% SL (1 Ltr)",
    aliases: "ఇమిడా / Imida / Confidor eq.",
    category: "Insecticide",
    batch: "B26-04A",
    expiry: "2027-08-31",
    stock: 420,
    unit: "Bottle",
    rateInr: 685,
    status: "In Stock",
  },
  {
    id: "prd-2",
    sku: "AGRO-CHLR-20",
    name: "Chlorpyrifos 20% EC (500 ml)",
    aliases: "క్లోర్ / Chloro 20",
    category: "Insecticide",
    batch: "B25-11C",
    expiry: "2027-01-15",
    stock: 18,
    unit: "Bottle",
    rateInr: 310,
    status: "Low Stock",
  },
  {
    id: "prd-3",
    sku: "AQUA-FEED-35",
    name: "Vannamei Starter #2 (35% CP)",
    aliases: "రొయ్యల మేత #2 / Shrimp Feed",
    category: "Aqua Feed",
    batch: "AQ-882",
    expiry: "2027-04-30",
    stock: 310,
    unit: "25 Kg Bag",
    rateInr: 1840,
    status: "In Stock",
  },
  {
    id: "prd-4",
    sku: "RET-OIL-1L",
    name: "Refined Sunflower Oil (1L Pouch x 16)",
    aliases: "సన్‌ఫ్లవర్ ఆయిల్ కేస్",
    category: "FMCG Staple",
    batch: "RT-204",
    expiry: "2027-06-20",
    stock: 95,
    unit: "Case",
    rateInr: 2160,
    status: "In Stock",
  },
];

export const DEMO_ORDERS = [
  {
    id: "ORD-2026-1041",
    customer: "Venkateswara Rythu Depot",
    channel: "Sarvam Voice (Telugu)",
    items: 6,
    amountInr: 42800,
    status: "Awaiting HITL Approval",
    date: "2026-12-13",
  },
  {
    id: "ORD-2026-1040",
    customer: "Kaveri Aqua Hatcheries",
    channel: "Customer Portal",
    items: 12,
    amountInr: 118400,
    status: "Invoiced",
    date: "2026-12-13",
  },
  {
    id: "ORD-2026-1039",
    customer: "Annapurna Kirana Mart",
    channel: "AI Copilot Draft",
    items: 18,
    amountInr: 31500,
    status: "Dispatched",
    date: "2026-12-12",
  },
];

export const DEMO_LEDGER_ACCOUNTS = [
  {
    id: "LED-01",
    party: "Venkateswara Rythu Depot",
    type: "Customer",
    creditLimitInr: 250000,
    outstandingInr: 238500,
    ageing: "31-60 Days",
    status: "Near Limit",
  },
  {
    id: "LED-02",
    party: "Kaveri Aqua Hatcheries",
    type: "Customer",
    creditLimitInr: 500000,
    outstandingInr: 185000,
    ageing: "0-30 Days",
    status: "Healthy",
  },
  {
    id: "LED-03",
    party: "Coromandel Agri Inputs Pvt Ltd",
    type: "Supplier",
    creditLimitInr: 1000000,
    outstandingInr: 412000,
    ageing: "0-30 Days",
    status: "Payable",
  },
];

