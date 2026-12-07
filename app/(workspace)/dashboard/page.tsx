import type { Metadata } from "next";
import { RequireAuth } from "@/components/app/require-auth";
import { DashboardView } from "@/components/app/dashboard-view";

export const metadata: Metadata = { title: "Dashboard · LendLoop" };

export default function Page() {
  return <RequireAuth><DashboardView /></RequireAuth>;
}
