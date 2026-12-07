import type { Metadata } from "next";
import { Suspense } from "react";
import { MarketplaceView } from "@/components/app/marketplace-view";

export const metadata: Metadata = { title: "Marketplace · LendLoop" };

export default function Page() {
  return <Suspense fallback={null}><MarketplaceView /></Suspense>;
}
