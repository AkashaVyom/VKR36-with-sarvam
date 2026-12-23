export interface NavItem {
  labelKey: string;
  fallbackLabel: string;
  href: string;
  iconName: string;
  badge?: string;
}

export function getWorkspaceNavItems(workspaceId: string): NavItem[] {
  const base = `/workspace/${workspaceId}`;
  return [
    { labelKey: "nav.dashboard", fallbackLabel: "Dashboard", href: `${base}/dashboard`, iconName: "LayoutDashboard" },
    { labelKey: "nav.products", fallbackLabel: "Products", href: `${base}/products`, iconName: "Package" },
    { labelKey: "nav.inventory", fallbackLabel: "Inventory", href: `${base}/inventory`, iconName: "Warehouse" },
    { labelKey: "nav.orders", fallbackLabel: "Orders & Billing", href: `${base}/orders`, iconName: "ShoppingCart" },
    { labelKey: "nav.ledger", fallbackLabel: "Credit Ledger", href: `${base}/ledger`, iconName: "BookOpen" },
    { labelKey: "nav.customers", fallbackLabel: "Customers", href: `${base}/customers`, iconName: "Users" },
    { labelKey: "nav.suppliers", fallbackLabel: "Suppliers", href: `${base}/suppliers`, iconName: "Truck" },
    { labelKey: "nav.purchases", fallbackLabel: "Purchases", href: `${base}/purchases`, iconName: "ClipboardList" },
    { labelKey: "nav.ai", fallbackLabel: "AI Command Centre", href: `${base}/ai`, iconName: "Bot", badge: "HITL" },
    { labelKey: "nav.calling", fallbackLabel: "Calling Centre", href: `${base}/calling`, iconName: "PhoneCall", badge: "Sarvam" },
    { labelKey: "nav.analytics", fallbackLabel: "Analytics", href: `${base}/analytics`, iconName: "BarChart3" },
    { labelKey: "nav.employees", fallbackLabel: "Team & RBAC", href: `${base}/employees`, iconName: "ShieldCheck" },
    { labelKey: "nav.settings", fallbackLabel: "Settings", href: `${base}/settings`, iconName: "Settings" },
  ];
}

export const PLATFORM_NAV_ITEMS: NavItem[] = [
  { labelKey: "platform.overview", fallbackLabel: "Platform Overview", href: "/platform/dashboard", iconName: "Activity" },
  { labelKey: "platform.workspaces", fallbackLabel: "Workspaces", href: "/workspaces", iconName: "Building2" },
];

export function getCustomerPortalNavItems(workspaceId: string): NavItem[] {
  const base = `/customer/${workspaceId}`;
  return [
    { labelKey: "customer.dashboard", fallbackLabel: "Home", href: `${base}/dashboard`, iconName: "Home" },
    { labelKey: "customer.catalogue", fallbackLabel: "Catalogue", href: `${base}/catalogue`, iconName: "Package" },
    { labelKey: "customer.cart", fallbackLabel: "Cart", href: `${base}/cart`, iconName: "ShoppingBag" },
    { labelKey: "customer.orders", fallbackLabel: "Orders", href: `${base}/orders`, iconName: "ClipboardCheck" },
    { labelKey: "customer.invoices", fallbackLabel: "Invoices", href: `${base}/invoices`, iconName: "FileText" },
    { labelKey: "customer.payments", fallbackLabel: "Payments", href: `${base}/payments`, iconName: "IndianRupee" },
    { labelKey: "customer.support", fallbackLabel: "AI Support", href: `${base}/support`, iconName: "MessageSquare" },
  ];
}

