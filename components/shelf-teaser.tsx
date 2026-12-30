"use client";

import { useQuery } from "convex/react";
import Image from "next/image";
import { blurFor } from "./image-blur";
import Link from "next/link";
import { api } from "../convex/_generated/api";
import {
  categories,
  categoryImages,
  categoryName,
  fallbackImage,
  isSampleTool,
  sampleToolName,
} from "./app/shared";

export function ShelfTeaser() {
  const publicTools = useQuery(api.tools.listPublic, {});
  const sampleTools = publicTools?.filter((tool) => isSampleTool(tool.name)).slice(0, 3) ?? [];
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
        {sampleTools.length > 0 && (
          <div className="shelf__samples" aria-labelledby="shelf-samples-title">
            <div className="shelf__samples-head">
              <p className="label" id="shelf-samples-title">( Sample tools on the shelf )</p>
              <p className="shelf__samples-note">
                Example listings only — not real items, and cannot be borrowed.
              </p>
            </div>
            <ul className="shelf__samples-list">
              {sampleTools.map((tool) => (
                <li key={tool.toolId}>
                  <Link className="shelf__sample-card" href={`/tools/${tool.toolId}`}>
                    <span className="shelf__sample-info">
                      <span className="shelf__sample-cat">{categoryName(tool.category)}</span>
                      <span className="shelf__sample-name">{sampleToolName(tool.name)}</span>
                    </span>
                    <span className="shelf__sample-tag">Sample</span>
                    <span aria-hidden="true">↗</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="shelf__cta">
          <Link className="button button--ink" href="/marketplace">Browse the marketplace</Link>
          <Link className="button button--text" href="/list-tool">List a tool</Link>
        </div>
      </div>
    </section>
  );
}
