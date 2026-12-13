import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Fonts are self-hosted (main.jsx). The first screen's text uses the Arabic subset of Tajawal at 400 (body), 700 and
// 800 (titles, buttons); preloading them (about 9 KB each) lets the page paint in the right font instead of reflowing
// when they arrive (docs/design/web-design-system.md §5.2).
const PRELOADED_FONTS = /(?:^|\/)tajawal-arabic-(?:400|700|800)-normal-[\w-]+\.woff2$/;

const preloadFonts = () => ({
  name: "sard-preload-fonts",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      if (!ctx.bundle) return html; // dev server: nothing is hashed yet
      const tags = Object.keys(ctx.bundle)
        .filter((file) => PRELOADED_FONTS.test(file))
        .map((file) => ({
          tag: "link",
          attrs: { rel: "preload", as: "font", type: "font/woff2", href: `/${file}`, crossorigin: "" },
          injectTo: "head",
        }));
      return { html, tags };
    },
  },
});

// The home page is a lazy chunk, so it would only start downloading once the main bundle has run. index.html's early
// script preloads it (on the home only) together with the chunks it imports, minus what the entry already loads: this
// fills in that list (the `/*sard:home-chunks*/[]` marker). The home's LCP waited on that chain (Phase 1A).
const HOME_PAGE = /\/src\/pages\/home\/page\.jsx$/;
const HOME_CHUNKS_MARKER = "/*sard:home-chunks*/[]";

const preloadHomeChunks = () => ({
  name: "sard-preload-home-chunks",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      if (!ctx.bundle || !html.includes(HOME_CHUNKS_MARKER)) return html;
      const chunks = Object.values(ctx.bundle).filter((output) => output.type === "chunk");
      const home = chunks.find((chunk) => HOME_PAGE.test(chunk.facadeModuleId ?? ""));
      if (!home) throw new Error("sard-preload-home-chunks: no chunk for src/pages/home/page.jsx");
      // What the entry loads anyway: itself and its static imports.
      const loaded = new Set();
      const collect = (file) => {
        if (loaded.has(file)) return;
        loaded.add(file);
        for (const dependency of ctx.bundle[file]?.imports ?? []) collect(dependency);
      };
      for (const chunk of chunks) if (chunk.isEntry) collect(chunk.fileName);
      const files = [];
      const walk = (file) => {
        if (loaded.has(file) || files.includes(file)) return;
        files.push(file);
        for (const dependency of ctx.bundle[file]?.imports ?? []) walk(dependency);
      };
      walk(home.fileName);
      return html.replace(HOME_CHUNKS_MARKER, JSON.stringify(files.map((file) => `/${file}`)));
    },
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), preloadFonts(), preloadHomeChunks()],
});
