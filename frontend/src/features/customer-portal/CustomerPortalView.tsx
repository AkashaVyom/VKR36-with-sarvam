"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Package, IndianRupee, Plus } from "lucide-react";
import { CustomerPortalLayout } from "@/components/layouts/CustomerPortalLayout";
import { NotReady } from "@/components/shared/WorkspaceSupportingView";
import { KpiCard } from "@/components/shared/KpiCard";
import { ChatInterface } from "@/components/shared/DomainWidgets";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button, buttonClass } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { DEMO_ORDERS, DEMO_PRODUCTS } from "@/lib/demo/fixtures";
import { isDemoModeEnabled } from "@/lib/api/client";
import { formatInr } from "@/lib/utilities/cn";

type PortalTab = "dashboard" | "catalogue" | "cart" | "orders" | "invoices" | "payments" | "support";

export function CustomerPortalView({ workspaceId, activeTab }: { workspaceId: string; activeTab: PortalTab }) {
  const [cartCount, setCartCount] = useState(2);
  const demo = isDemoModeEnabled();

  if (!demo) {
    return (
      <CustomerPortalLayout workspaceId={workspaceId}>
        <NotReady
          title="The dealer portal is not ready yet"
          description="Customers can already check stock and prices, and send order requests, on your customer page. Turn it on under AI agent, Customer page."
          links={[
            { href: `/workspace/${workspaceId}/ai`, label: "Open AI agent" },
            { href: "/workspaces", label: "My businesses" },
          ]}
        />
      </CustomerPortalLayout>
    );
  }
  const products = demo ? DEMO_PRODUCTS : [];
  const orders = demo ? DEMO_ORDERS : [];

  return (
    <CustomerPortalLayout workspaceId={workspaceId}>
      <div className="space-y-6">
        {activeTab === "dashboard" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold sm:text-2xl">Dealer portal</h1>
                <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  A sample of what your dealers will see.
                </p>
              </div>
              <Link href={`/customer/${workspaceId}/cart`} className={buttonClass({ size: "sm", variant: "accent" })}>
                <ShoppingBag className="h-4 w-4" /> Cart ({cartCount})
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <KpiCard
                label="Credit Available"
                value={demo ? "₹11,500" : "—"}
                tone="warning"
                icon={<IndianRupee className="h-5 w-5" />}
              />
              <KpiCard label="Active Orders" value={String(orders.length)} icon={<Package className="h-5 w-5" />} />
              <KpiCard label="Cart Items" value={String(cartCount)} icon={<ShoppingBag className="h-5 w-5" />} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Quick Reorder</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {products.slice(0, 2).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 rounded border border-light-outline-variant p-3 text-sm dark:border-dark-outline-variant"
                    >
                      <div>
                        <p className="font-medium">{p.name}</p>
                        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {formatInr(p.rateInr)} / {p.unit}
                        </p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setCartCount((c) => c + 1)}>
                        <Plus className="h-3.5 w-3.5" /> Add
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
              <ChatInterface
                title="Dealer AI Assistant"
                placeholder="Ask for stock availability or invoice copy..."
                initialMessages={[
                  {
                    id: "c1",
                    sender: "assistant",
                    text: "Namaskaram! Ask me about product prices, stock availability, or your recent invoices.",
                  },
                ]}
              />
            </div>
          </>
        )}

        {activeTab === "catalogue" && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold">Product Catalogue</h1>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <Card key={p.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold">{p.name}</h3>
                      <Badge tone={p.status === "In Stock" ? "success" : "warning"}>{p.status}</Badge>
                    </div>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {p.aliases}
                    </p>
                    <div className="flex items-center justify-between pt-2">
                      <span className="font-mono text-sm font-semibold">{formatInr(p.rateInr)}</span>
                      <Button size="sm" onClick={() => setCartCount((c) => c + 1)}>
                        Add to Cart
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {activeTab === "cart" && (
          <Card>
            <CardHeader>
              <CardTitle>Order Cart ({cartCount} items)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                This is a sample cart. Orders can’t be sent from here yet.
              </p>
              <Button disabled>Send order</Button>
            </CardContent>
          </Card>
        )}

        {(activeTab === "orders" || activeTab === "invoices" || activeTab === "payments") && (
          <Card>
            <CardHeader>
              <CardTitle className="capitalize">{activeTab}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-light-outline-variant p-3 dark:border-dark-outline-variant"
                >
                  <div>
                    <p className="font-mono font-medium">{o.id}</p>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {o.date} • {o.items} items
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">{formatInr(o.amountInr)}</span>
                    <Badge tone="primary">{o.status}</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {activeTab === "support" && (
          <ChatInterface
            title="Dealer AI Support"
            initialMessages={[
              {
                id: "s1",
                sender: "assistant",
                text: "Ask about delivery schedules, batch expiry, or payment ledger statements.",
              },
            ]}
          />
        )}
      </div>
    </CustomerPortalLayout>
  );
}
