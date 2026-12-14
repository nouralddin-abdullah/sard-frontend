import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { buildSync } from "esbuild";
import process from "node:process";
import { fileURLToPath } from "node:url";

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

// index.html's early script (src/early/entry.js), bundled here and put in place of the /*sard:early*/ marker: it runs
// while the HTML is read, before the entry has downloaded (Phase 1A and 1A-b). A build gives it two lists of files to
// preload: the shell's chunk with what it imports (on pages with the shell), and the home page's chunk with what it
// imports (on the home), each minus what the entry loads anyway. The dev server gives it empty lists. Bundled with the
// esbuild that Vite ships, for old browsers (es2015): it runs before the app's polyfills.
const EARLY_MARKER = "/*sard:early*/";
const SHELL_ROOT = /\/src\/ui\/layout\/shell-chunk\.js$/;
const READER_ROOT = /\/src\/pages\/novel\/reader\/ReaderPage\.jsx$/;
const EARLY_ENTRY = fileURLToPath(new URL("./src/early/entry.js", import.meta.url));
const CHUNK_SOURCES = {
  __SARD_HOME_CHUNKS__: /\/src\/pages\/home\/page\.jsx$/,
  __SARD_SHELL_CHUNKS__: SHELL_ROOT,
  __SARD_READER_CHUNKS__: READER_ROOT,
};
// The chapter reader's reading face, preloaded from the HTML on its route when it is hers (Phase 1C): Noto Naskh
// Arabic at 400, the text's, in both subsets (the Latin one holds the full stop, the comma and the digits, so every
// chapter needs it). Not the bold face (the title, bold words): measured on slow 4G, its 65 KB in the first seconds
// cost the first paragraph more (+0.3 s LCP) than its later arrival costs the page (one short relayout, CLS 0.001).
const READER_FONTS = /(?:^|\/)noto-naskh-arabic-(?:arabic|latin)-400-normal-[\w-]+\.woff2$/;

/** For each lazy chunk in CHUNK_SOURCES, the files to preload: it and its imports, minus what the entry loads anyway. */
const chunkLists = (bundle) => {
  const lists = Object.fromEntries(Object.keys(CHUNK_SOURCES).map((name) => [name, []]));
  if (!bundle) return lists;
  const chunks = Object.values(bundle).filter((output) => output.type === "chunk");
  const loaded = new Set();
  const collect = (file) => {
    if (loaded.has(file)) return;
    loaded.add(file);
    for (const dependency of bundle[file]?.imports ?? []) collect(dependency);
  };
  for (const chunk of chunks) if (chunk.isEntry) collect(chunk.fileName);
  for (const [name, source] of Object.entries(CHUNK_SOURCES)) {
    const chunk =
      chunks.find((item) => source.test(item.facadeModuleId ?? "")) ??
      chunks.find((item) => item.moduleIds.some((moduleId) => source.test(moduleId)));
    if (!chunk) throw new Error(`sard-early-script: no chunk for ${source}`);
    const files = [];
    const walk = (file) => {
      if (loaded.has(file) || files.includes(file)) return;
      files.push(file);
      for (const dependency of bundle[file]?.imports ?? []) walk(dependency);
    };
    walk(chunk.fileName);
    lists[name] = files.map((file) => `/${file}`);
  }
  return lists;
};

/**
 * The reader's style sheets (its chunk's and its imports', which hold the reading fonts' @font-face rules; without
 * them the page waits a round trip for its CSS after its code) and its reading face's files, for the early script.
 */
const readerAssets = (bundle) => {
  const assets = { __SARD_READER_STYLES__: [], __SARD_READER_FONTS__: [] };
  if (!bundle) return assets;
  const chunks = Object.values(bundle).filter((output) => output.type === "chunk");
  const entryCss = new Set(chunks.filter((chunk) => chunk.isEntry).flatMap((chunk) => [...(chunk.viteMetadata?.importedCss ?? [])]));
  const reader =
    chunks.find((chunk) => READER_ROOT.test(chunk.facadeModuleId ?? "")) ??
    chunks.find((chunk) => chunk.moduleIds.some((moduleId) => READER_ROOT.test(moduleId)));
  if (!reader) throw new Error(`sard-early-script: no chunk for ${READER_ROOT}`);
  const seen = new Set();
  const styles = new Set();
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const chunk = bundle[file];
    for (const css of chunk?.viteMetadata?.importedCss ?? []) if (!entryCss.has(css)) styles.add(css);
    for (const dependency of chunk?.imports ?? []) walk(dependency);
  };
  walk(reader.fileName);
  assets.__SARD_READER_STYLES__ = [...styles].map((file) => `/${file}`);
  assets.__SARD_READER_FONTS__ = Object.keys(bundle)
    .filter((file) => READER_FONTS.test(file))
    .map((file) => `/${file}`);
  return assets;
};

const earlyScript = () => ({
  name: "sard-early-script",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      if (!html.includes(EARLY_MARKER)) return html;
      const lists = { ...chunkLists(ctx.bundle), ...readerAssets(ctx.bundle) };
      const result = buildSync({
        entryPoints: [EARLY_ENTRY],
        bundle: true,
        write: false,
        format: "iife",
        minify: true,
        target: "es2015",
        legalComments: "none",
        define: Object.fromEntries(Object.entries(lists).map(([name, files]) => [name, JSON.stringify(files)])),
      });
      const code = result.outputFiles[0].text.trim().replace(/<\//g, "<\\/");
      return html.replace(EARLY_MARKER, code);
    },
  },
});

// The shell's code in three files instead of dozens (Phase 1A-b, L1). Since the shell moved out of the entry (0C), every
// icon, hook and primitive it shares with a page became a chunk of its own, and a page fetched 28 to 59 files. A build
// first splits the code as Rollup does by itself (an analysis pass, not written), then regroups only the shell's
// share, by who needs it, so neither the entry nor the reader grows and no page needs the shell's own file:
// - "shell": what only the shell needs (its chunk, src/ui/layout/shell-chunk.js). No page imports it, so when it
//   cannot load the page still renders, with a bare header (lazy-shell.jsx, M1);
// - "shell-common": what the shell and the chapter reader both need (the reader loaded all of it before, in small
//   files);
// - "shell-shared": the rest of what the shell shares with pages. Every page that needs some of it has the shell, which
//   loads all of it anyway (the pages without the shell, the reader and the bare ones, need none of it today; one that
//   did would download these few KB whole).
// Every other module keeps the chunk the analysis gave it (Rollup otherwise pulls a grouped module's dependencies
// into its group, through package barrels too). "Needs" is a chunk and the chunks it imports, so it is exactly the
// code Rollup decided each one uses.
const CONFIG_FILE = fileURLToPath(import.meta.url);

/** The chunks Rollup makes on its own, from a build that writes nothing (the same plugins, no grouping). */
const analyzeChunks = async (mode) => {
  const { build } = await import("vite");
  process.env.SARD_CHUNK_ANALYSIS = "1";
  try {
    const result = await build({ configFile: CONFIG_FILE, mode, logLevel: "silent", build: { write: false, emptyOutDir: false } });
    return (Array.isArray(result) ? result : [result]).flatMap((item) => item.output).filter((item) => item.type === "chunk");
  } finally {
    delete process.env.SARD_CHUNK_ANALYSIS;
  }
};

/** manualChunks for the real build: the analysis' chunks as they were, the shell's share regrouped. */
const groupShellChunks = (chunks) => {
  const byFile = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const needs = (chunk) => {
    const files = new Set();
    const stack = chunk ? [chunk.fileName] : [];
    while (stack.length) {
      const file = stack.pop();
      if (files.has(file)) continue;
      files.add(file);
      stack.push(...(byFile.get(file)?.imports ?? []));
    }
    return new Set([...files].flatMap((file) => byFile.get(file).moduleIds));
  };
  const holding = (root) => chunks.find((chunk) => chunk.moduleIds.some((id) => root.test(id)));
  const entry = new Set(chunks.filter((chunk) => chunk.isEntry).flatMap((chunk) => chunk.moduleIds));
  const shellChunk = holding(SHELL_ROOT);
  const shell = [...needs(shellChunk)].filter((id) => !entry.has(id));
  const reader = needs(holding(READER_ROOT));
  // What any other lazily loaded chunk (a page, a sheet) needs.
  const others = new Set(
    chunks.filter((chunk) => chunk.isDynamicEntry && chunk !== shellChunk).flatMap((chunk) => [...needs(chunk)])
  );
  const alias = new Map();
  const taken = new Map();
  const nameOf = new Map();
  for (const chunk of chunks) {
    let name = chunk.isEntry ? "index" : chunk.name;
    const count = (taken.get(name) ?? 0) + 1;
    taken.set(name, count);
    if (count > 1) name = `${name}${count}`;
    nameOf.set(chunk.fileName, name);
    for (const id of chunk.moduleIds) alias.set(id, name);
  }
  for (const id of shell) alias.set(id, reader.has(id) ? "shell-common" : others.has(id) ? "shell-shared" : "shell");
  // What each chunk imported in the analysis, by name, for the check below.
  const imported = new Map(chunks.map((chunk) => [nameOf.get(chunk.fileName), new Set(chunk.imports.map((file) => nameOf.get(file)))]));
  // A style sheet shared by pages is a chunk of its own in the analysis, which Vite then drops from the output (pure
  // CSS), so the analysis doesn't list it: it keeps a group of its own (dropped again), instead of being pulled into
  // the first page that imports it.
  const STYLE = /\.css(?:$|\?)/;
  // Grouped by who imports them, as Rollup would (the four weights of one font, for instance, stay one file).
  const styleGroup = (id, getModuleInfo) => {
    const key = [...(getModuleInfo(id)?.importers ?? [])].sort().join("|");
    let hash = 0;
    for (const char of key) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
    return `style-${hash.toString(36)}`;
  };
  const manualChunks = (id, { getModuleInfo }) => alias.get(id) ?? (STYLE.test(id) ? styleGroup(id, getModuleInfo) : undefined);
  return { manualChunks, imported };
};

/**
 * The guard on the regrouping: in the real build, a chunk may import only what it imported in the analysis, the entry
 * and the shell's shared groups. Anything else would make a route download a chunk it didn't before (this caught
 * Trans's dependencies, which a package barrel tied to every importer of react-i18next), and fails the build. Nothing
 * may import "shell" itself: it is only ever loaded lazily, so a page survives its failure.
 */
const checkGrouping = (imported) => ({
  name: "sard-check-grouping",
  apply: "build",
  generateBundle(_, bundle) {
    if (!imported) return;
    const allowed = new Set(["index", "shell-common", "shell-shared"]);
    const problems = [];
    for (const chunk of Object.values(bundle)) {
      if (chunk.type !== "chunk") continue;
      const before = imported.get(chunk.name) ?? new Set();
      const names = chunk.imports.map((file) => bundle[file]?.name);
      if (names.includes("shell")) problems.push(`${chunk.name} imports the shell's own chunk`);
      const extra = names.filter(
        (name) => name && name !== "shell" && !allowed.has(name) && !before.has(name) && !name.startsWith("style-")
      );
      if (extra.length) problems.push(`${chunk.name} now imports ${extra.join(", ")}`);
    }
    if (problems.length) this.error(`The shell grouping changed what chunks import:\n${problems.join("\n")}`);
  },
});

// https://vite.dev/config/
export default defineConfig(async ({ command, mode }) => {
  // The grouping needs the analysis pass, which is itself a build of this config (it skips this step).
  const group = command === "build" && !process.env.SARD_CHUNK_ANALYSIS && !process.env.SARD_NO_GROUPS;
  const grouping = group ? groupShellChunks(await analyzeChunks(mode)) : null;
  return {
    plugins: [react(), tailwindcss(), preloadFonts(), earlyScript(), checkGrouping(grouping?.imported)],
    build: {
      rollupOptions: {
        output: { manualChunks: grouping?.manualChunks },
        // Two CommonJS helpers of react-i18next's <Trans> declare no "sideEffects", so Rollup assumed some, and every
        // importer of react-i18next then pulled in the chunk holding them. They have none (a word list and a parser).
        treeshake: { moduleSideEffects: (id) => !/\/node_modules\/(?:html-parse-stringify|void-elements)\//.test(id) },
      },
    },
  };
});
