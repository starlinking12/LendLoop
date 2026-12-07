"use client";

import { useQuery } from "convex/react";
import Image from "next/image";
import { blurFor } from "./image-blur";
import Link from "next/link";
import { api } from "../convex/_generated/api";
import { categories, categoryImages, fallbackImage } from "./app/shared";

export function ShelfTeaser() {
  const publicTools = useQuery(api.tools.listPublic, {});
  return (
    <section className="shelf" id="shelf" aria-label="The shelf">
      <div className="container">
        <header className="shelf__head">
          <p className="label">( The live shelf )</p>
          <div className="shelf__title-row">
            <h2 className="shelf__title">
              Good tools,
              <br />
              <span className="dim">close to home.</span>
            </h2>
            <div>
              <p className="shelf__lede">
                Find what you need for the next project, or put a useful tool
                back into circulation.
              </p>
              <span className="live-pill" style={{ marginTop: 14 }}>
                <i aria-hidden="true" />
                {publicTools === undefined ? "Live catalog" : `${publicTools.length} on the shelf`}
              </span>
            </div>
          </div>
        </header>
        <nav className="category-grid" aria-label="Browse by category">
          {categories
            .filter(([key]) => key !== "all")
            .map(([key, label], index) => (
              <Link className="category-card" key={key} href={`/marketplace?category=${key}`}>
                <Image src={categoryImages[key] ?? fallbackImage} alt="" fill quality={60} placeholder="blur" blurDataURL={blurFor(categoryImages[key] ?? fallbackImage)} sizes="(max-width: 760px) 50vw, 33vw" />
                <span className="category-card__index">(0{index + 1})</span>
                <span className="category-card__name">
                  {label}
                  <span aria-hidden="true">↗</span>
                </span>
              </Link>
            ))}
        </nav>
        <div className="shelf__cta">
          <Link className="button button--ink" href="/marketplace">Browse the marketplace</Link>
          <Link className="button button--text" href="/list-tool">List a tool</Link>
        </div>
      </div>
    </section>
  );
}
