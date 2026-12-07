import type { Metadata } from "next";
import { ToolDetailView } from "@/components/app/tool-detail-view";

export const metadata: Metadata = { title: "Tool · LendLoop" };

// The page is a static shell: the tool itself loads client-side from Convex.
// Rendering the shell once per id and caching it at the edge avoids a
// round trip to the London function on every visit.
export function generateStaticParams() {
  return [];
}

export default async function Page({ params }: PageProps<"/tools/[id]">) {
  const { id } = await params;
  return <ToolDetailView toolId={id} />;
}
