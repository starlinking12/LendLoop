import type { Metadata } from "next";
import { RequireAuth } from "@/components/app/require-auth";
import { RequestsView } from "@/components/app/requests-view";

export const metadata: Metadata = { title: "My requests · LendLoop" };

export default function Page() {
  return <RequireAuth><RequestsView /></RequireAuth>;
}
