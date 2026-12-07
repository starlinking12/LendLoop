import type { Metadata } from "next";
import { ConvexHttpClient } from "convex/browser";
import { Suspense } from "react";
import { MarketplaceView } from "@/components/app/marketplace-view";
import { api } from "../../../convex/_generated/api";

export const metadata: Metadata = { title: "Marketplace · LendLoop" };

// Re-render the page with a fresh public shelf at most once a minute. The
// live Convex query still updates it in the browser.
export const revalidate = 60;

async function loadShelf() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) return undefined;
  try {
    return await new ConvexHttpClient(url).query(api.tools.listPublic, {});
  } catch {
    // The browser query will fill the shelf in.
    return undefined;
  }
}

export default async function Page() {
  const initialTools = await loadShelf();
  return (
    <Suspense fallback={null}>
      <MarketplaceView initialTools={initialTools} />
    </Suspense>
  );
}
