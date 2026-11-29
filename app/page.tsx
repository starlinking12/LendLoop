import { AuthControls } from "@/components/auth-controls";
import { SiteHeader } from "@/components/site-header";

const exampleTools = [
  { name: "Cordless drill", category: "Power tools" },
  { name: "Garden fork", category: "Garden" },
  { name: "Camp stove", category: "Camping" },
  { name: "Stand mixer", category: "Kitchen" },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="container hero__grid">
            <div className="hero__copy">
              <h1>Borrow what you need.</h1>
              <p className="lead">Lend what you don’t, with neighbors nearby.</p>
              <AuthControls
                label="Sign in to lend or borrow"
                className="button button--ink"
              />
            </div>

            <div
              className="catalog stock"
              data-slot="public-catalog"
              data-kind="product"
              data-alt="The live LendLoop public tool catalog"
            >
              <div className="catalog__header">
                <h2>Neighborhood shelf</h2>
                <span className="catalog__format">Tool index</span>
              </div>
              <ul className="catalog__list" aria-label="Example tool catalog">
                {exampleTools.map((tool) => (
                  <li className="catalog__row" key={tool.name}>
                    <span className="catalog__name">{tool.name}</span>
                    <span className="catalog__category">{tool.category}</span>
                  </li>
                ))}
              </ul>
              <p className="catalog__note">
                Tool names and categories, with lender details kept private.
              </p>
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="container">
          <span className="site-footer__wordmark">LendLoop</span>
          <p>A fictional neighborhood tool-lending project.</p>
        </div>
      </footer>
    </>
  );
}
