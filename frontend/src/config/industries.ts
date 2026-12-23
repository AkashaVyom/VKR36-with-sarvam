import type { IndustryKey } from "@/types";

export interface IndustryConfig {
  key: IndustryKey;
  name: string;
  shortLabel: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  primaryUnitLabel: string;
  batchLabel: string;
  expiryRequired: boolean;
  customProductFields: { key: string; label: string; placeholder: string }[];
  dashboardHighlights: string[];
  workflowSteps: { title: string; description: string }[];
  complianceNote: string;
}

export const INDUSTRY_CONFIGS: Record<IndustryKey, IndustryConfig> = {
  agro: {
    key: "agro",
    name: "VKR36 Agro",
    shortLabel: "Pesticides & Agri-Inputs",
    tagline: "Batch-accurate pesticide, seed & fertilizer distribution",
    heroTitle: "Built for Pesticide, Seed & Fertilizer Distributors",
    heroSubtitle:
      "Track batch numbers, expiry dates, seasonal crop demand, retailer credit limits, and multilingual AI voice orders in Telugu, Hindi, and English.",
    primaryUnitLabel: "Case / Litre / Kg",
    batchLabel: "Batch & Mfg/Exp Lot",
    expiryRequired: true,
    customProductFields: [
      { key: "activeIngredient", label: "Active Ingredient / Formulation", placeholder: "e.g., Imidacloprid 17.8% SL" },
      { key: "cibRegNo", label: "CIB&RC Registration No.", placeholder: "e.g., CIR-12345/2026" },
      { key: "targetCrop", label: "Target Crop / Pest", placeholder: "e.g., Cotton, Paddy BPH" },
    ],
    dashboardHighlights: [
      "Near-expiry pesticide batch alerts (30/60/90 days)",
      "Dealer season credit limit & kharif/rabi ageing",
      "Telugu & Hindi voice order capture for rural dealers",
    ],
    workflowSteps: [
      { title: "Voice / WhatsApp Order Capture", description: "Dealers call or message in Telugu/Hindi; AI matches fuzzy molecule & brand names." },
      { title: "FEFO Batch Allocation", description: "Automatically prioritizes earliest-expiring pesticide batches from warehouse stock." },
      { title: "Credit & GST Invoice", description: "Checks dealer credit limit, flags overrides for human approval, and generates e-Invoice ready bills." },
    ],
    complianceNote: "Supports GST HSN codes, CIB&RC batch traceability, and mandatory expiry tracking.",
  },
  aqua: {
    key: "aqua",
    name: "VKR36 Aqua",
    shortLabel: "Aquaculture Feed & Probiotics",
    tagline: "Pond-cycle feed, probiotic & aerator distribution",
    heroTitle: "Built for Aquaculture Feed, Probiotic & Hatchery Distributors",
    heroSubtitle:
      "Manage high-volume feed bag lots, cold-chain probiotics, pond-credit cycles, and automated Sarvam AI payment & reorder calls across coastal belts.",
    primaryUnitLabel: "25 Kg Bag / Litre",
    batchLabel: "Feed Lot & Probiotic Batch",
    expiryRequired: true,
    customProductFields: [
      { key: "species", label: "Target Species", placeholder: "e.g., Vannamei Shrimp, Rohu/Catla" },
      { key: "proteinGrade", label: "Protein / Count Grade", placeholder: "e.g., 35% CP Starter #2" },
      { key: "storageTemp", label: "Storage Condition", placeholder: "e.g., Dry Cool / 15-25°C" },
    ],
    dashboardHighlights: [
      "Feed bag tonnage & godown dispatch tracking",
      "Harvest-cycle credit recovery & overdue alerts",
      "Probiotic shelf-life & cold-storage monitoring",
    ],
    workflowSteps: [
      { title: "Farmer / Dealer Reorder Call", description: "Sarvam Voice Agent confirms pond feed grade and bag count in Telugu." },
      { title: "Godown Lot Dispatch", description: "Allocates feed lots across coastal depots and schedules truck loading." },
      { title: "Harvest-Linked Ledger", description: "Tracks pond-cycle credit exposure with human-approved limit extensions." },
    ],
    complianceNote: "Supports CAA-compliant product records, batch lot traceability, and multi-godown stock.",
  },
  retail: {
    key: "retail",
    name: "VKR36 Retail",
    shortLabel: "Kirana & FMCG Wholesale",
    tagline: "High-velocity SKU, scheme & beat-route distribution",
    heroTitle: "Built for Kirana & FMCG Wholesale Distributors",
    heroSubtitle:
      "Accelerate beat-route ordering, trade schemes, MRP/margin billing, rapid SKU search across thousands of items, and automated retailer collection calls.",
    primaryUnitLabel: "Case / Strip / Piece",
    batchLabel: "MRP & Pack Batch",
    expiryRequired: false,
    customProductFields: [
      { key: "mrp", label: "MRP (INR)", placeholder: "e.g., 120.00" },
      { key: "packSize", label: "Case / Pack Conversion", placeholder: "e.g., 24 pcs / case" },
      { key: "schemeTag", label: "Active Trade Scheme", placeholder: "e.g., 10+1 Free" },
    ],
    dashboardHighlights: [
      "Fast-moving SKU fill rate & stockout alerts",
      "Beat-wise retailer outstanding & UPI/cash ledger",
      "Multilingual voice reorder desk for Kirana stores",
    ],
    workflowSteps: [
      { title: "Rapid SKU & Alias Matching", description: "Matches colloquial Kirana product names to exact pack sizes via RapidFuzz + vector search." },
      { title: "Scheme & Margin Billing", description: "Applies distributor margins, GST slabs, and trade schemes consistently." },
      { title: "Beat Dispatch & Collection", description: "Groups invoices by delivery beat and tracks same-day collection." },
    ],
    complianceNote: "Supports GST slabs, HSN summaries, MRP tracking, and beat-wise credit controls.",
  },
};

export function getIndustryConfig(key?: string): IndustryConfig {
  if (key === "aqua" || key === "retail" || key === "agro") {
    return INDUSTRY_CONFIGS[key];
  }
  return INDUSTRY_CONFIGS.agro;
}

