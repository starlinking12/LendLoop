import type { Metadata } from "next";
import { RequireAuth } from "@/components/app/require-auth";
import { IncomingView } from "@/components/app/incoming-view";

export const metadata: Metadata = { title: "Incoming requests · LendLoop" };

export default function Page() {
  return <RequireAuth><IncomingView /></RequireAuth>;
}
