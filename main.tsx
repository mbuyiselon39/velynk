import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import PublicInvoiceView from "./PublicInvoiceView";
import { PublicSite } from "./PublicSite";
import { AuthProvider } from "./auth";
import { applyRouteMeta } from "./seo";
import { findRoute } from "./routes";

/* =====================================================================
   VELYNK · ENTRY POINT AND ROUTER
   ---------------------------------------------------------------------
   Three kinds of surface are served from one bundle:

   1. /invoice/<token>   the public client portal, rendered standalone
                         with no auth context (a client must never be
                         asked to create an account to view an invoice).
   2. Public marketing, pricing, legal and tool pages, all declared in
                         routes.ts so each has its own head metadata,
                         canonical URL and sitemap entry.
   3. Everything else    the authenticated business workspace.

   Using the real path (rather than a hash) keeps every page crawlable and
   shareable. Cloudflare Pages rewrites unknown paths to index.html via
   _redirects, so a deep link works on first load, not just in-app.
   ===================================================================== */

const isPublicInvoiceRoute = window.location.pathname.startsWith("/invoice/");

function Root() {
  const [path, setPath] = useState(() => {
    const raw = window.location.pathname || "/";
    // Normalise a trailing slash so /tools/ and /tools resolve identically.
    return raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
  });

  // Client-side navigation for the public site: push a real URL and update
  // the document head without a reload.
  const navigate = (next: string) => {
    const target = next.length > 1 ? next.replace(/\/+$/, "") : next;
    if (target === path) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    window.history.pushState({ velPath: target }, "", target);
    setPath(target);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  // Back/forward must work, and must restore the correct metadata.
  useEffect(() => {
    const onPop = () => {
      const raw = window.location.pathname || "/";
      setPath(raw.length > 1 ? raw.replace(/\/+$/, "") : raw);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Keep the title, description, canonical and JSON-LD in sync on every route.
  useEffect(() => { applyRouteMeta(path); }, [path]);

  const route = findRoute(path);
  const isPublicPage = Boolean(route) && path !== "/";

  const openApp = () => {
    // The workspace lives at the root; entering it is a state change inside
    // App, so navigate home and let the app take over.
    if (path !== "/") {
      window.history.pushState({ velPath: "/" }, "", "/");
      setPath("/");
    }
    window.setTimeout(() => {
      const enter = document.querySelector<HTMLButtonElement>("[data-vel-enter]");
      if (enter) enter.click();
    }, 60);
  };

  const signIn = () => {
    if (path !== "/") {
      window.history.pushState({ velPath: "/" }, "", "/");
      setPath("/");
    }
    window.setTimeout(() => {
      const btn = document.querySelector<HTMLButtonElement>("[data-vel-signin]");
      if (btn) btn.click();
    }, 60);
  };

  if (isPublicInvoiceRoute) {
    return <PublicInvoiceView />;
  }

  if (isPublicPage) {
    return (
      <PublicSite
        path={path}
        onNavigate={navigate}
        onOpenApp={openApp}
        onSignIn={signIn}
      />
    );
  }

  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
