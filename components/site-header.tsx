import Link from "next/link";
import { AuthControls } from "./auth-controls";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link className="wordmark" href="/" aria-label="LendLoop home">
          LendLoop
        </Link>
        <nav aria-label="Account">
          <AuthControls className="button button--quiet button--header" />
        </nav>
      </div>
    </header>
  );
}
