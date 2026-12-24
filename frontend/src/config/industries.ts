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
    shortLabel: "Pesticides, seeds and fertilizers",
    tagline: "Batch and expiry control for pesticide, seed and fertilizer distributors",
    heroTitle: "For pesticide, seed and fertilizer distributors",
    heroSubtitle:
      "Know which batch expires first, what each dealer still owes, and what to buy before the season. Your AI agent answers dealers in Telugu, Hindi and English.",
    primaryUnitLabel: "Case / Litre / Kg",
    batchLabel: "Batch & Mfg/Exp Lot",
    expiryRequired: true,
    customProductFields: [
      { key: "activeIngredient", label: "Active Ingredient / Formulation", placeholder: "e.g., Imidacloprid 17.8% SL" },
      { key: "cibRegNo", label: "CIB&RC Registration No.", placeholder: "e.g., CIR-12345/2026" },
      { key: "targetCrop", label: "Target Crop / Pest", placeholder: "e.g., Cotton, Paddy BPH" },
    ],
    dashboardHighlights: [
      "A list of stock that expires within 60 days",
      "Dues for every dealer, with the phone number ready to call",
      "Local names for products, so staff and dealers find them quickly",
    ],
    workflowSteps: [
      {
        title: "Add your stock",
        description: "Import your product list from Excel, or record supplier bills with batch, expiry and cost.",
      },
      {
        title: "Sell the right batch",
        description: "Each sale takes the earliest expiry first. Expired stock can’t be sold.",
      },
      {
        title: "Collect the money",
        description: "Take cash, UPI, card, bank transfer or cheque, and leave the rest as dues for that dealer.",
      },
    ],
    complianceNote:
      "Bills are not GST tax invoices yet. You can store HSN codes, GST rates and CIB&RC numbers with each product now.",
  },
  aqua: {
    key: "aqua",
    name: "VKR36 Aqua",
    shortLabel: "Aqua feed and probiotics",
    tagline: "Feed, probiotic and hatchery supplies",
    heroTitle: "For aqua feed, probiotic and hatchery distributors",
    heroSubtitle:
      "Keep feed bags, probiotics and their expiry dates in one list. See what each farmer owes, and let the AI agent answer stock and price questions.",
    primaryUnitLabel: "25 Kg Bag / Litre",
    batchLabel: "Feed Lot & Probiotic Batch",
    expiryRequired: true,
    customProductFields: [
      { key: "species", label: "Target Species", placeholder: "e.g., Vannamei Shrimp, Rohu/Catla" },
      { key: "proteinGrade", label: "Protein / Count Grade", placeholder: "e.g., 35% CP Starter #2" },
      { key: "storageTemp", label: "Storage Condition", placeholder: "e.g., Dry Cool / 15-25°C" },
    ],
    dashboardHighlights: [
      "Feed and probiotic batches with their expiry dates",
      "Dues for every farmer and dealer",
      "Order requests from customers, ready for your approval",
    ],
    workflowSteps: [
      {
        title: "Record what arrives",
        description: "Add feed and probiotic batches from the supplier bill, with expiry and cost.",
      },
      { title: "Sell by bag or litre", description: "Stock goes down with each sale, earliest expiry first." },
      {
        title: "Follow the dues",
        description: "Leave part of a bill unpaid until harvest, and collect it from the dues list.",
      },
    ],
    complianceNote:
      "Bills are not GST tax invoices yet. All stock is kept in one place, because separate godowns are not ready yet.",
  },
  retail: {
    key: "retail",
    name: "VKR36 Retail",
    shortLabel: "Kirana and FMCG wholesale",
    tagline: "Fast billing for kirana and FMCG wholesale",
    heroTitle: "For kirana and FMCG wholesale distributors",
    heroSubtitle:
      "Scan, bill and collect quickly. Use your phone as the barcode scanner, split a bill between cash and UPI, and see the day’s collection.",
    primaryUnitLabel: "Case / Strip / Piece",
    batchLabel: "MRP & Pack Batch",
    expiryRequired: false,
    customProductFields: [
      { key: "mrp", label: "MRP (INR)", placeholder: "e.g., 120.00" },
      { key: "packSize", label: "Case / Pack Conversion", placeholder: "e.g., 24 pcs / case" },
      { key: "schemeTag", label: "Active Trade Scheme", placeholder: "e.g., 10+1 Free" },
    ],
    dashboardHighlights: [
      "Low stock list for your fast-moving items",
      "Each day’s collection by cash, UPI, card, bank and cheque",
      "A customer page where shops check what is available",
    ],
    workflowSteps: [
      { title: "Scan to add items", description: "Connect your phone and scan barcodes straight into the bill." },
      {
        title: "Take any payment",
        description: "Split one bill between methods, and show a UPI QR code with the amount filled in.",
      },
      { title: "Close the day", description: "Check the collection for the day and the dues that remain." },
    ],
    complianceNote:
      "Bills are not GST tax invoices yet. You can store MRP, pack size, HSN codes and GST rates with each product now.",
  },
};

export function getIndustryConfig(key?: string): IndustryConfig {
  if (key === "aqua" || key === "retail" || key === "agro") {
    return INDUSTRY_CONFIGS[key];
  }
  return INDUSTRY_CONFIGS.agro;
}
