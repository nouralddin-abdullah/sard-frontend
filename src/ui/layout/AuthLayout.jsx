import { Suspense } from "react";
import PageOutlet from "./PageOutlet";
import { AuthFooter, AuthHeader } from "./lazy-shell";

// The header's height while the shell's chunk loads (lazy-shell.jsx); the footer comes after the form.
const HEADER_PLACEHOLDER = <div aria-hidden="true" className="h-14 bg-surface" />;

/**
 * The sign-in pages' shell (docs/design/web-design-system.md §12): a minimal header (AuthHeader: the logo and
 * «رجوع»), <main id="main"> with the form page, and the legal links with the copyright line under it (AuthFooter).
 * No site footer and no bottom nav.
 */
const AuthLayout = ({ legacy = false }) => (
  <div className="flex min-h-[calc(100dvh-var(--site-banner-offset,0px))] flex-col">
    <Suspense fallback={HEADER_PLACEHOLDER}>
      <AuthHeader />
    </Suspense>
    <main id="main" tabIndex={-1} data-legacy={legacy ? "" : undefined} className="flex-1 outline-hidden">
      <PageOutlet />
    </main>
    <Suspense fallback={null}>
      <AuthFooter />
    </Suspense>
  </div>
);

export default AuthLayout;
