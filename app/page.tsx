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
import { ShelfTeaser } from "@/components/shelf-teaser";
import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Ticker />
        <Mission />
        <ShelfTeaser />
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
