import type { Metadata } from "next";
import { RequireAuth } from "@/components/app/require-auth";
import { ProfileView } from "@/components/app/profile-view";

export const metadata: Metadata = { title: "Profile · LendLoop" };

export default function Page() {
  return <RequireAuth><ProfileView /></RequireAuth>;
}
