import Link from "next/link";

export default function NotFound() {
  return (
    <main className="runtime-error">
      <section className="runtime-error__content">
        <p className="runtime-error__brand">LENDLOOP</p>
        <h1 className="runtime-error__title">This shelf spot is empty.</h1>
        <p className="runtime-error__message">
          The page you asked for isn’t here. It may have moved, or the link is
          old.
        </p>
        <Link className="button button--ink" href="/">
          Back to the shelf
        </Link>
      </section>
    </main>
  );
}
