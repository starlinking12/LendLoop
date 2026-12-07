import Image from "next/image";
import { blurFor } from "./image-blur";
import Link from "next/link";

const tickerItems = [
  "Cordless drills",
  "Extension ladders",
  "Tile saws",
  "Garden forks",
  "Stand mixers",
  "Camp stoves",
  "Belt sanders",
  "Pressure washers",
  "Sewing machines",
  "Toolboxes",
];

const categories = [
  "Power tools",
  "Garden",
  "Kitchen",
  "Camping",
  "DIY",
  "Everything else",
];

const steps = [
  {
    number: "01",
    title: "Browse the shelf",
    copy: "Find what you need by category. Every listing is public; lender details stay private.",
    icon: (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
        <rect x="18" y="4" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
        <rect x="4" y="18" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
        <path d="M18 23h10M23 18v10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    number: "02",
    title: "Request your dates",
    copy: "Pick the days you need it. The lender gets a clear request, not a cold message.",
    icon: (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="4" y="6" width="24" height="22" rx="3" stroke="currentColor" strokeWidth="1.6" />
        <path d="M4 12h24M10 3v6M22 3v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="m11 20 4 4 7-8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    number: "03",
    title: "Get the yes",
    copy: "The lender approves or declines. You see the status in your requests, live.",
    icon: (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="12" stroke="currentColor" strokeWidth="1.6" />
        <path d="m10 16.5 4.2 4.2L22.5 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    number: "04",
    title: "Borrow, return, repeat",
    copy: "Pick it up nearby, mark it returned when you're done, and keep the shelf alive.",
    icon: (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M26 16a10 10 0 1 1-3-7.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M26 5v6h-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const faqs = [
  {
    question: "Is LendLoop free?",
    answer:
      "Yes. There are no listing fees and no borrowing fees. LendLoop is a neighborhood shelf, not a rental marketplace.",
  },
  {
    question: "Who can see my details?",
    answer:
      "The public shelf shows the tool, its category and its condition. Your account details are never part of a listing.",
  },
  {
    question: "What can I list?",
    answer:
      "Tools and useful household kit: power tools, garden equipment, kitchen appliances, camping gear, DIY equipment and the odd thing that doesn't fit a category.",
  },
  {
    question: "How do returns work?",
    answer:
      "The loan is marked returned when the tool is back. Until then, the listing can't be removed and the loan stays visible to both sides.",
  },
  {
    question: "What if something gets damaged?",
    answer:
      "LendLoop doesn't handle payments or insurance. Agree the basics with your neighbor before pickup, and only lend what you're comfortable sharing.",
  },
  {
    question: "Do I need an account?",
    answer:
      "You can browse the public shelf as a guest. Listing a tool or requesting one needs a free account so both sides know who they're dealing with.",
  },
];

export function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="hero-heading">
      <div className="hero__media">
        <Image
          src="/images/hero-workshop.webp"
          placeholder="blur"
          blurDataURL={blurFor("/images/hero-workshop.webp")}
          alt="A sunlit workshop with hand tools laid out on a wooden bench."
          fill
          priority
          sizes="100vw"
        />
      </div>
      <div className="hero__scrim" aria-hidden="true" />
      <div className="hero__inner">
        <div className="hero__top">
          <p className="label label--light">( Neighborhood tool lending )</p>
          <p className="hero__meta">Est. 2026 · A shelf, not a store</p>
        </div>
        <div className="hero__bottom">
          <div>
            <p className="hero__wordmark" aria-hidden="true">
              LendLoop<sup>™</sup>
            </p>
            <div className="hero__headline-wrap">
              <h1 className="hero__headline" id="hero-heading">
                Borrow what you need.
              </h1>
              <p className="hero__headline-2">Lend what you don’t.</p>
            </div>
          </div>
          <div className="hero__aside">
            <p className="hero__copy">
              Lend what you don’t, with neighbors nearby.
            </p>
            <p className="hero__copy-2">
              A shared shelf of good tools for the next project — no store, no
              markup, and no reason to own it alone.
            </p>
            <div className="hero__actions">
              <a className="pill pill--paper" href="#shelf">
                Browse the shelf <span aria-hidden="true">↗</span>
              </a>
              <a className="pill pill--ghost" href="#how">
                How it works
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Ticker() {
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker__track">
        {[0, 1].map((copy) => (
          <div className="ticker__group" key={copy}>
            {tickerItems.map((item) => (
              <span key={`${copy}-${item}`}>
                {item} <b>✳</b>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Mission() {
  return (
    <section className="section" id="about">
      <div className="container">
        <div className="mission__head">
          <p className="label">( Why a shelf )</p>
          <h2 className="mission__title" data-reveal>
            Own less.
            <br />
            <span className="dim">Do more, together.</span>
          </h2>
        </div>
        <div className="mission__body">
          <div className="mission__media" data-reveal>
            <Image
              src="/images/wrench-hand.webp"
          placeholder="blur"
          blurDataURL={blurFor("/images/wrench-hand.webp")}
              alt="A hand holding an adjustable wrench against a black background."
              fill
              sizes="(max-width: 900px) 100vw, 40vw"
            />
            <div className="mission__caption">
              <span>A good tool</span>
              <span>Should never sit still</span>
            </div>
          </div>
          <div>
            <p className="mission__lead" data-reveal>
              Most of us own a drill we use twice a year, a ladder we climbed
              once, and a tent that lives in the closet.
            </p>
            <div className="facts stagger" data-reveal>
              <div className="fact">
                <p className="fact__num">06</p>
                <p className="fact__label">
                  Tool categories, from power tools to camping kit
                </p>
              </div>
              <div className="fact">
                <p className="fact__num">04</p>
                <p className="fact__label">Steps from browsing to borrowing</p>
              </div>
              <div className="fact">
                <p className="fact__num">00</p>
                <p className="fact__label">Fees to join, list or borrow</p>
              </div>
              <div className="fact">
                <p className="fact__num">01</p>
                <p className="fact__label">
                  Shared shelf instead of a storefront
                </p>
              </div>
            </div>
            <p className="mission__note" data-reveal>
              No storefront. No markup. Just a live shelf of what your neighbors
              already own — and a simple way to ask.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Steps() {
  return (
    <section className="steps section" id="how">
      <div className="container">
        <div className="steps__head">
          <p className="label">( How it works )</p>
          <div data-reveal>
            <h2>
              Four steps.
              <br />
              <span className="dim">No store.</span>
            </h2>
            <p className="steps__intro">
              Borrowing should feel as easy as knocking on a neighbor’s door —
              because that’s basically what it is.
            </p>
          </div>
        </div>
        <div className="steps__grid stagger" data-reveal>
          {steps.map((step) => (
            <article className="step" key={step.number}>
              <div className="step__top">
                <span className="step__num">({step.number})</span>
                <span className="step__icon">{step.icon}</span>
              </div>
              <div>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Band() {
  return (
    <section className="band">
      <div className="band__media" aria-hidden="true">
        <Image
          src="/images/bike-workshop.webp"
          placeholder="blur"
          blurDataURL={blurFor("/images/bike-workshop.webp")}
          alt=""
          fill
          sizes="100vw"
        />
      </div>
      <div className="band__scrim" aria-hidden="true" />
      <div className="container band__inner">
        <div data-reveal>
          <p className="label label--light">( The point )</p>
          <h2>
            Lend more.
            <br />
            <em>Buy less.</em>
          </h2>
        </div>
        <div className="band__aside" data-reveal>
          <p>
            Every loan keeps a good tool out of a landfill and a project moving.
            That’s the whole idea.
          </p>
          <a className="pill pill--accent" href="#shelf">
            Put a tool on the shelf <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export function StatementMarquee() {
  return (
    <div className="statement" aria-hidden="true">
      <div className="statement__track">
        {[0, 1].map((copy) => (
          <div className="statement__group" key={copy}>
            <span>Borrow more.</span>
            <b>✳</b>
            <span className="dim">Buy less.</span>
            <b>✳</b>
            <span>Keep it local.</span>
            <b>✳</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Neighbors() {
  return (
    <section className="neighbors">
      <div className="neighbors__media">
        <Image
          src="/images/neighbors.webp"
          placeholder="blur"
          blurDataURL={blurFor("/images/neighbors.webp")}
          alt="Three neighbors planting flowers together outside a brick building."
          fill
          sizes="100vw"
        />
      </div>
      <div className="neighbors__scrim" aria-hidden="true" />
      <div className="container neighbors__inner">
        <div data-reveal>
          <p className="label label--light">( The neighborhood )</p>
          <h2>A tool is only useful when it’s being used.</h2>
          <p>
            LendLoop is built for streets, buildings and groups of people who’d
            rather share than store.
          </p>
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section className="faq" id="faq">
      <div className="container faq__grid">
        <div className="faq__intro">
          <p className="label">( FAQ )</p>
          <h2>
            Questions,
            <br />
            <span className="dim">answered.</span>
          </h2>
          <p>Everything you need to know before your first loan.</p>
          <div className="faq__cta">
            <h3>Ready to lend?</h3>
            <p>
              Put one useful thing on the shelf. It might be exactly what
              someone nearby needs.
            </p>
            <Link href="/list-tool">List a tool ↗</Link>
          </div>
        </div>
        <div className="faq__list" data-reveal>
          {faqs.map((item) => (
            <details className="faq__item" key={item.question}>
              <summary>
                {item.question}
                <span className="faq__plus" aria-hidden="true" />
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-marquee" aria-hidden="true">
        <div className="footer-marquee__track">
          {[0, 1].map((copy) => (
            <div className="footer-marquee__group" key={copy}>
              {categories.map((category, index) => (
                <span
                  className={
                    index === 0
                      ? "footer-pill footer-pill--solid"
                      : "footer-pill"
                  }
                  key={`${copy}-${category}`}
                >
                  {category}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="container footer__grid">
        <div className="footer__brand">
          <p className="wordmark">
            LendLoop<sup>™</sup>
          </p>
          <p>
            A little more useful, a little more connected. Built for the street
            you live on.
          </p>
        </div>
        <nav className="footer__links" aria-label="Footer">
          <a href="#shelf">
            The shelf <span aria-hidden="true">↗</span>
          </a>
          <a href="#how">
            How it works <span aria-hidden="true">↗</span>
          </a>
          <a href="#faq">
            FAQ <span aria-hidden="true">↗</span>
          </a>
          <a href="#about">
            Why a shelf <span aria-hidden="true">↗</span>
          </a>
        </nav>
        <div className="footer__col">
          <p className="label">( No fees )</p>
          <p>
            No listing fees, no borrowing fees, no storefront. Just neighbors
            and the things they already own.
          </p>
          <a className="footer__top" href="#top">
            Back to top <span aria-hidden="true">↑</span>
          </a>
        </div>
      </div>

      <div className="container footer__bottom">
        <span>© 2026 LendLoop</span>
        <span>A shelf, not a store · Built for the street you live on</span>
      </div>
    </footer>
  );
}
