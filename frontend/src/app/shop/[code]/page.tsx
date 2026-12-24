import React from "react";
import type { Metadata } from "next";
import { ShopPage } from "@/features/shop/ShopPage";

export const metadata: Metadata = { title: "Check product availability", robots: { index: false } };

export default async function PublicShopPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <ShopPage code={code} />;
}
