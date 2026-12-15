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
for (const name of APP_SHELL_COPIES) copyFileSync(index, new URL(name, dist));
console.log(`app-shell: dist/index.html copied to ${APP_SHELL_COPIES.map((name) => `dist/${name}`).join(" and ")}.`);
