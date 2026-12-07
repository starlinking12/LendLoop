import type { Metadata } from "next";
import { RequireAuth } from "@/components/app/require-auth";
import { MyToolsView } from "@/components/app/my-tools-view";

export const metadata: Metadata = { title: "My tools · LendLoop" };

export default function Page() {
  return <RequireAuth><MyToolsView /></RequireAuth>;
}
