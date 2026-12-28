// Run by `npm run build` after `vite build` (Cloudflare Pages builds with `npm run build`): copies the built
// dist/index.html to dist/404.html and dist/app-shell.html, so that Pages answers an unknown path with status 404 (and
// the app's own not-found page), while every app route is rewritten to /app-shell with status 200 by public/_redirects
// (docs/seo/spa-followups.md §1b). Pages treats a project without 404.html as a single-page app and answers 200 for any
// path; with it, a path that matches neither a file nor a rewrite gets 404.html with status 404. The rewrite can't
// point at /index.html (Pages turns that into a 308 to / or a 404), hence the copy under another name; public/_headers
// marks /app-shell noindex. Fails the build when dist/index.html or public/_redirects' rewrites are missing, since a
// 404.html without the rewrites would answer 404 for every app route.
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import process from "node:process";

const dist = new URL("../dist/", import.meta.url);
const index = new URL("index.html", dist);
const APP_SHELL_COPIES = ["404.html", "app-shell.html"];

if (!existsSync(index)) {
  console.error("app-shell: dist/index.html is missing; run vite build first.");
  process.exit(1);
}
const redirects = existsSync(new URL("_redirects", dist)) ? readFileSync(new URL("_redirects", dist), "utf8") : "";
if (!/^\/novel\/\* \/app-shell 200$/m.test(redirects)) {
  console.error("app-shell: dist/_redirects has no /app-shell rewrites; a 404.html without them would make every app route a 404.");
  process.exit(1);
}
// Every production route in src/utils/routes.jsx needs its rewrite, with and without a trailing slash, or Pages answers
// it 404 (people still see the page, since 404.html is the app, but Google drops it). The worker's test checks this in
// depth (cloudflare-worker/tests/pages-headers-and-redirects.mjs); the build checks it too, because CI and Pages run
// only the build. A failed Pages build keeps the live deployment as it was.
const withoutDevOnlyBlocks = (source) => {
  let out = source;
  for (let start = out.indexOf("if (import.meta.env.DEV)"); start >= 0; start = out.indexOf("if (import.meta.env.DEV)")) {
    let depth = 0;
    let end = out.indexOf("{", start);
    for (; end < out.length; end += 1) {
      if (out[end] === "{") depth += 1;
      if (out[end] === "}" && --depth === 0) break;
    }
    out = out.slice(0, start) + out.slice(end + 1);
  }
  return out;
};
const ROUTE_CONSTANTS = { HOME_PATH: "/", ABOUT_PATH: "/about" };
const LEGACY_301 = new Set(["/home", "/home/", "/about/"]);
// Routes without a rewrite on purpose: Pages answers them 404 with the same shell, as any address that isn't there, and
// the app opens there all the same.
const ANSWERED_404 = new Set(["/admin/reports", "/admin/badges", "/admin/frames"]);
const routesSource = withoutDevOnlyBlocks(readFileSync(new URL("../src/utils/routes.jsx", import.meta.url), "utf8"));
const routes = [...routesSource.matchAll(/url:\s*(?:"([^"]+)"|([A-Z_]+))/g)].map((m) => m[1] ?? ROUTE_CONSTANTS[m[2]] ?? m[2]);
const rules = redirects
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => {
    const [from, to, status] = line.split(/\s+/);
    const regex = new RegExp(
      `^${from.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/:[A-Za-z]\w*/g, "[^/]+")}$`,
    );
    return { to, status: Number(status), regex };
  });
const missing = [];
const unwanted = [];
for (const route of routes) {
  if (route === "*" || route === "/" || LEGACY_301.has(route)) continue;
  if (!route.startsWith("/")) {
    missing.push(`${route} (a route constant this script doesn't know: add it to ROUTE_CONSTANTS)`);
    continue;
  }
  const path = route.replace(/:[A-Za-z]\w*/g, "x");
  for (const variant of [path, `${path}/`]) {
    if (variant === "/about/") continue;
    const rule = rules.find((candidate) => candidate.regex.test(variant));
    if (ANSWERED_404.has(route)) {
      if (rule) unwanted.push(variant);
    } else if (!(rule?.to === "/app-shell" && rule.status === 200)) missing.push(variant);
  }
}
if (routes.length < 40 || missing.length) {
  console.error(
    routes.length < 40
      ? "app-shell: src/utils/routes.jsx could not be read."
      : `app-shell: these app routes have no "/app-shell 200" rewrite in public/_redirects, so Pages would answer them 404:\n  ${missing.join("\n  ")}`,
  );
  process.exit(1);
}

if (unwanted.length) {
  console.error(`app-shell: public/_redirects has a rule for addresses that must answer 404:\n  ${unwanted.join("\n  ")}`);
  process.exit(1);
}

for (const name of APP_SHELL_COPIES) copyFileSync(index, new URL(name, dist));
console.log(
  `app-shell: ${routes.length} routes are answered as they should be; dist/index.html copied to ${APP_SHELL_COPIES.map((name) => `dist/${name}`).join(" and ")}.`,
);
