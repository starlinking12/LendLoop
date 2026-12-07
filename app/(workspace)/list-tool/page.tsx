import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/app/require-auth";
import { ListToolView } from "@/components/app/list-tool-view";

export const metadata: Metadata = { title: "List a tool · LendLoop" };

export default function Page() {
  return <RequireAuth><Suspense fallback={null}><ListToolView /></Suspense></RequireAuth>;
}
