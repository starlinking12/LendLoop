import { AuthControls } from "@/components/auth-controls";
import { Marketplace } from "@/components/marketplace";
import { QueryErrorBoundary } from "@/components/query-error-boundary";
import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="container hero__grid">
            <div className="hero__copy">
              <p className="eyebrow">A LITTLE MORE NEIGHBORLY</p>
              <h1>Borrow what you need.</h1>
              <p className="lead">Lend what you don’t, with neighbors nearby.</p>
              <AuthControls
                label="Sign in to lend or borrow"
                className="button button--ink"
              />
            </div>
            <div className="catalog stock" aria-label="LendLoop sharing principles">
              <div className="catalog__header">
                <h2>Good things go further.</h2>
                <span className="catalog__format">A shared shelf</span>
              </div>
              <ul className="catalog__list">
                <li className="catalog__row">
                  <span className="catalog__name">Borrow thoughtfully</span>
                  <span className="catalog__category">Use what you need</span>
                </li>
                <li className="catalog__row">
                  <span className="catalog__name">Lend generously</span>
                  <span className="catalog__category">Share what you can</span>
                </li>
                <li className="catalog__row">
                  <span className="catalog__name">Keep it local</span>
                  <span className="catalog__category">Build neighbor trust</span>
                </li>
              </ul>
              <p className="catalog__note">
                A neighborhood tool shelf for the things we don’t need to own alone.
              </p>
            </div>
          </div>
        </section>
        <QueryErrorBoundary
          context="marketplace"
          title="The shelf didn’t load this time."
          detail="We couldn’t reach the LendLoop service. Your account and listings are safe. Check your connection, then try again."
        >
          <Marketplace />
        </QueryErrorBoundary>
      </main>
      <footer className="site-footer">
        <div className="container">
          <span className="site-footer__wordmark">LendLoop</span>
          <p>A little more useful, a little more connected.</p>
        </div>
      </footer>
    </>
  );
}
