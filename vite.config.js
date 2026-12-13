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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), preloadFonts()],
});
