import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import PublicInvoiceView from "./PublicInvoiceView";
import { AuthProvider } from "./auth";

// The public Client Portal link (/invoice/<token>) is served for anyone,
// signed in or not - it deliberately renders in place of the whole app,
// with no auth context, since a client viewing their invoice should
// never be asked to create a VELYNK account.
const isPublicInvoiceRoute = window.location.pathname.startsWith("/invoice/");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isPublicInvoiceRoute ? (
      <PublicInvoiceView />
    ) : (
      <AuthProvider>
        <App />
      </AuthProvider>
    )}
  </StrictMode>
);
