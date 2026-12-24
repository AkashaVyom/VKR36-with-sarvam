import { isDemoModeEnabled } from "@/lib/api/client";

export interface NavItem {
  labelKey: string;
  fallbackLabel: string;
  href: string;
  iconName: string;
  /** A shorter name for the phone bar. */
  shortLabel?: string;
  /** Other addresses that belong to the same menu entry. */
  also?: string[];
  /** Shown only with sample data, because the live version is not ready. */
  demoOnly?: boolean;
}

export function getWorkspaceNavItems(workspaceId: string): NavItem[] {
  const base = `/workspace/${workspaceId}`;
  const items: NavItem[] = [
    { labelKey: "nav.dashboard", fallbackLabel: "Dashboard", href: `${base}/dashboard`, iconName: "LayoutDashboard" },
    {
      labelKey: "nav.orders",
      fallbackLabel: "Sales",
      href: `${base}/orders`,
      iconName: "ShoppingCart",
      also: [`${base}/quotations`, `${base}/dispatch`],
    },
    {
      labelKey: "nav.ledger",
      fallbackLabel: "Billing & dues",
      href: `${base}/ledger`,
      iconName: "BookOpen",
      also: [`${base}/billing`, `${base}/payments`, `${base}/credit-approvals`],
    },
    { labelKey: "nav.products", fallbackLabel: "Products", href: `${base}/products`, iconName: "Package" },
    { labelKey: "nav.inventory", fallbackLabel: "Stock & expiry", href: `${base}/inventory`, iconName: "Warehouse" },
    { labelKey: "nav.purchases", fallbackLabel: "Purchases", href: `${base}/purchases`, iconName: "ClipboardList" },
    { labelKey: "nav.customers", fallbackLabel: "Customers", href: `${base}/customers`, iconName: "Users" },
    { labelKey: "nav.suppliers", fallbackLabel: "Suppliers", href: `${base}/suppliers`, iconName: "Truck" },
    { labelKey: "nav.ai", fallbackLabel: "AI agent", href: `${base}/ai`, iconName: "Bot", also: [`${base}/calling`] },
    { labelKey: "nav.calling", fallbackLabel: "Calls", href: `${base}/calling`, iconName: "PhoneCall", demoOnly: true },
    {
      labelKey: "nav.analytics",
      fallbackLabel: "Analytics",
      href: `${base}/analytics`,
      iconName: "BarChart3",
      demoOnly: true,
    },
    { labelKey: "nav.employees", fallbackLabel: "Team", href: `${base}/employees`, iconName: "ShieldCheck" },
    { labelKey: "nav.settings", fallbackLabel: "Settings", href: `${base}/settings`, iconName: "Settings" },
  ];
  if (isDemoModeEnabled()) {
    return items.map((i) => (i.labelKey === "nav.ai" ? { ...i, also: undefined } : i));
  }
  return items.filter((i) => !i.demoOnly);
}

export function getCustomerPortalNavItems(workspaceId: string): NavItem[] {
  const base = `/customer/${workspaceId}`;
  return [
    { labelKey: "customer.dashboard", fallbackLabel: "Home", href: `${base}/dashboard`, iconName: "Home" },
    {
      labelKey: "customer.catalogue",
      fallbackLabel: "Catalogue",
      shortLabel: "Items",
      href: `${base}/catalogue`,
      iconName: "Package",
    },
    { labelKey: "customer.cart", fallbackLabel: "Cart", href: `${base}/cart`, iconName: "ShoppingBag" },
    { labelKey: "customer.orders", fallbackLabel: "Orders", href: `${base}/orders`, iconName: "ClipboardCheck" },
    {
      labelKey: "customer.invoices",
      fallbackLabel: "Invoices",
      shortLabel: "Bills",
      href: `${base}/invoices`,
      iconName: "FileText",
    },
    {
      labelKey: "customer.payments",
      fallbackLabel: "Payments",
      shortLabel: "Paid",
      href: `${base}/payments`,
      iconName: "IndianRupee",
    },
    {
      labelKey: "customer.support",
      fallbackLabel: "AI Support",
      shortLabel: "Ask",
      href: `${base}/support`,
      iconName: "MessageSquare",
    },
  ];
}
