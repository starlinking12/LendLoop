import type { Metadata } from "next";
import { RequireAuth } from "@/components/app/require-auth";
import { AdminView } from "@/components/app/admin-view";

export const metadata: Metadata = { title: "Admin · LendLoop" };

export default function Page() {
  return <RequireAuth><AdminView /></RequireAuth>;
}
