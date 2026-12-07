import type { Metadata } from "next";
import { SpeedCheck } from "@/components/speed-check";

export const metadata: Metadata = {
  title: "Speed check · LendLoop",
  robots: { index: false, follow: false },
};

export default function SpeedPage() {
  return (
    <main style={{ maxWidth: 560, margin: "0 auto", padding: "48px 20px 80px" }}>
      <SpeedCheck />
    </main>
  );
}
