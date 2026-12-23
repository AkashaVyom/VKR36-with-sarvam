import React from "react";
import { LiveProducts } from "@/features/commerce/LiveProducts";
import { isDemoModeEnabled } from "@/lib/api/client";
import { ProductsInventoryView } from "@/features/products/ProductsInventoryView";

export default async function InventoryWarehousesPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  if (!isDemoModeEnabled()) return <LiveProducts workspaceId={workspaceId} activeTab="warehouses" />;
  return <ProductsInventoryView workspaceId={workspaceId} activeTab="warehouses" />;
}

