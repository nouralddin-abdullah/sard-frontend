import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Fonts come from our own domain, so the first paint doesn't wait on Google Fonts. Tajawal at the four weights the UI
// uses (docs/design/web-design-system.md §5); the reading fonts (Noto Naskh Arabic, Amiri) load with the chapter reader
// and the chapter editor.
import "@fontsource/tajawal/400.css";
import "@fontsource/tajawal/500.css";
import "@fontsource/tajawal/700.css";
import "@fontsource/tajawal/800.css";
import "./index.css";
import App from "./App.jsx";
import AppToaster from "./ui/AppToaster.jsx";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./utils/query-client.js";
import { BrowserRouter } from "react-router-dom";
import { I18nextProvider } from "react-i18next";
import { HelmetProvider } from "react-helmet-async";
import i18n from "./i18n.js";

// Pages load as separate chunks. Each Cloudflare Pages deploy only serves its own files, so a tab opened before a
// deploy can't load the next page's chunk: reload once to get the current app. The timestamp stops a reload loop
// when the chunk still can't load (e.g. the connection dropped); the page's error screen shows then.
window.addEventListener("vite:preloadError", (event) => {
  try {
    const lastReload = Number(sessionStorage.getItem("sard-chunk-reload") || 0);
    if (Date.now() - lastReload < 10_000) return;
    sessionStorage.setItem("sard-chunk-reload", String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <I18nextProvider i18n={i18n}>
          <QueryClientProvider client={queryClient}>
          <AppToaster />
          <App />
        </QueryClientProvider>
      </I18nextProvider>
    </BrowserRouter>
    </HelmetProvider>
  </StrictMode>
);
