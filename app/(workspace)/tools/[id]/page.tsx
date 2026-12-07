import type { Metadata } from "next";
import { ToolDetailView } from "@/components/app/tool-detail-view";

export const metadata: Metadata = { title: "Tool · LendLoop" };

export default async function Page({ params }: PageProps<"/tools/[id]">) {
  const { id } = await params;
  return <ToolDetailView toolId={id} />;
}
