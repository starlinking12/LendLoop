import { Marketplace } from "@/components/marketplace";
import {
  Band,
  Faq,
  Hero,
  Mission,
  Neighbors,
  SiteFooter,
  StatementMarquee,
  Steps,
  Ticker,
} from "@/components/marketing";
import { QueryErrorBoundary } from "@/components/query-error-boundary";
import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Ticker />
        <Mission />
        <QueryErrorBoundary
          context="marketplace"
          title="The shelf didn’t load this time."
          detail="We couldn’t reach the LendLoop service. Your account and listings are safe. Check your connection, then try again."
        >
          <Marketplace />
        </QueryErrorBoundary>
        <Steps />
        <Band />
        <StatementMarquee />
        <Neighbors />
        <Faq />
      </main>
      <SiteFooter />
    </>
  );
}
