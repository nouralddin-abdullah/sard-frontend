#!/usr/bin/env node
// The strings guard: every translation key a file uses is loaded before that file runs (src/i18n.js).
//
// The Arabic strings are split by area (src/locale/ar/*.json). translation.json is the entry's: the shell, the common
// UI, what the novel page and the chapter reader share. Each other file is an area's (studio.json, wallet.json, ...),
// added to i18next by its module, src/locale/<area>.js, when that module first runs; the pages and sheets that use an
// area import its module, so the strings come with their chunk and are in place before React renders them.
//
// This script reads the code as the bundler does. From src/main.jsx, the static imports make one "load" (the entry);
// each dynamic import() (a lazy page, a lazy sheet, the shell) starts another, which keeps what its parent had loaded.
// In each load, every key that a module of the load uses must be in a strings file that the load, or one before it,
// imports:
//   - t("a.b"), i18n.t("a.b"), <Trans i18nKey="a.b">: the key or its plural forms (a.b_one, ...); it must exist;
//   - t(`a.b.${x}`): every key the template can make (a.b.*, a.b.*_one, ...); at least one must exist;
//   - any other string in the code that is a key (a config object's "a.b.c", given to t() later) is used too, and a
//     dotted string that names a group of keys ("a.b" when a.b.c exists) uses the whole group.
// It refuses what it can't follow: t() at a module's top level (it runs when the module loads, maybe before its area's
// strings), a key built with + or a function call, a template that doesn't start with a key's group, an import() of a
// computed path, an import.meta.glob of code; and, in the strings files: a key in two files, a key that is also a group
// in another file, a $t() nesting that points outside its file and the entry's, a file nothing imports, and a strings
// file imported by anything but its own module.
//
//   node scripts/check-strings.mjs            the check (exit code 1 on a problem); npm run test:unit runs it too
//   node scripts/check-strings.mjs --usage    which load uses which key, as JSON (to decide where a key belongs)

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import * as espree from "espree";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const ENTRY = "src/main.jsx";
export const LOCALE_DIR = "src/locale/ar";
export const CORE = "translation";
const CORE_LOADER = "src/i18n.js";
const PLURAL_SUFFIXES = ["zero", "one", "two", "few", "many", "other"];
const CODE = /\.(?:js|jsx|mjs)$/;
const NOT_APP_CODE = /\.test\.js$/;
const RESOLVE_SUFFIXES = ["", ".js", ".jsx", ".mjs", ".json", "/index.js", "/index.jsx"];
const ASSET = /\.(?:css|svg|png|jpe?g|webp|gif|ico|md|mp4|webm|woff2?)$/;

const loaderOf = (bundle) => (bundle === CORE ? CORE_LOADER : `src/locale/${bundle}.js`);

/** Every leaf of a strings file, as "a.b.c" -> value (an array is a leaf: i18next returns it with returnObjects). */
export const flatten = (tree, prefix = "", out = new Map()) => {
  for (const [name, value] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${name}` : name;
    if (value && typeof value === "object" && !Array.isArray(value)) flatten(value, key, out);
    else out.set(key, value);
  }
  return out;
};

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The keys of the strings files ({ name: tree }): which file holds each, and which keys a string or template names. */
export const keyIndex = (bundles) => {
  const owner = new Map(); // key -> file name
  const values = new Map();
  const problems = [];
  for (const [name, tree] of Object.entries(bundles)) {
    for (const [key, value] of flatten(tree)) {
      if (owner.has(key)) problems.push(`"${key}" is in two strings files: ${owner.get(key)}.json and ${name}.json`);
      else {
        owner.set(key, name);
        values.set(key, value);
      }
    }
  }
  const keys = [...owner.keys()].sort();
  // A leaf in one file and a group in another would overwrite each other when merged.
  for (let index = 0; index + 1 < keys.length; index += 1) {
    if (keys[index + 1].startsWith(`${keys[index]}.`))
      problems.push(`"${keys[index]}" (${owner.get(keys[index])}.json) is a string and a group (${keys[index + 1]}, ${owner.get(keys[index + 1])}.json)`);
  }
  // i18next's nesting, $t(other.key): the other key must load with the one that names it.
  for (const [key, value] of values) {
    if (typeof value !== "string") continue;
    for (const [, nested] of value.matchAll(/\$t\(\s*([^,)\s]+)/g)) {
      const where = owner.get(nested);
      if (!where) problems.push(`"${key}" nests $t(${nested}), which is not a key`);
      else if (where !== owner.get(key) && where !== CORE)
        problems.push(`"${key}" (${owner.get(key)}.json) nests $t(${nested}) from ${where}.json: keep them in one file`);
    }
  }
  const tops = new Set(keys.map((key) => key.split(".")[0]));
  const pluralForms = (key) => PLURAL_SUFFIXES.map((suffix) => `${key}_${suffix}`).filter((form) => owner.has(form));
  /** The keys a string names: itself, its plural forms or, when dotted, the group under it (none: not a key). */
  const literal = (text) => {
    if (owner.has(text)) return [text];
    const plurals = pluralForms(text);
    if (plurals.length) return plurals;
    if (!text.includes(".")) return []; // "home" is far more often a tab's value than the home page's group of keys
    const prefix = `${text}.`;
    return keys.filter((key) => key.startsWith(prefix));
  };
  /** The keys a template can make: its fixed parts in order, anything (dots too) in between, a plural suffix or not. */
  const template = (quasis) => {
    const source = quasis.map(escapeRegExp).join("[^]+?");
    const exact = new RegExp(`^${source}(?:_(?:${PLURAL_SUFFIXES.join("|")}))?$`);
    const group = new RegExp(`^${source}\\.`); // a template naming a group: t(`a.${b}`, { returnObjects: true })
    return keys.filter((key) => exact.test(key) || group.test(key));
  };
  /** Does a template start with a key's group ("studio.tabs.", "wallet.")? Only then can it be followed. */
  const startsWithGroup = (text) => text.includes(".") && tops.has(text.split(".")[0]);
  return { owner, keys, problems, literal, template, startsWithGroup };
};

const FUNCTION_SCOPE = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "MethodDefinition",
  "PropertyDefinition",
  "StaticBlock",
]);

const isTCall = (node) =>
  node.type === "CallExpression" &&
  ((node.callee.type === "Identifier" && node.callee.name === "t") ||
    (node.callee.type === "MemberExpression" && !node.callee.computed && node.callee.property.name === "t"));

const isImportMetaGlob = (node) =>
  node.type === "CallExpression" &&
  node.callee.type === "MemberExpression" &&
  node.callee.object.type === "MetaProperty" &&
  ["glob", "globEager"].includes(node.callee.property.name);

/**
 * What one module imports, and its strings. A string or template that is t()'s key, or an i18nKey, is "strict": it
 * must name a key. Any other string counts only when it names one.
 */
export const parseModule = (code, file) => {
  let ast;
  try {
    ast = espree.parse(code, { ecmaVersion: "latest", sourceType: "module", ecmaFeatures: { jsx: true }, loc: true });
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
  const result = { imports: [], dynamicImports: [], literals: [], templates: [], problems: [] };
  const strict = new Set();
  const problem = (node, message) => result.problems.push({ line: node.loc.start.line, message });
  // The key argument of t() or the value of i18nKey: a string, a template, either branch of a ?: or ||, or a value
  // that holds one (a variable, a property: its strings are found where they are written).
  const keyArgument = (node) => {
    if (!node) return;
    if (node.type === "ConditionalExpression") {
      keyArgument(node.consequent);
      keyArgument(node.alternate);
    } else if (node.type === "LogicalExpression") {
      keyArgument(node.left);
      keyArgument(node.right);
    } else if (node.type === "Literal" || node.type === "TemplateLiteral") strict.add(node);
    else if (node.type === "BinaryExpression" || node.type === "CallExpression")
      problem(node, "a key built with + or a function call: the check can't follow it (use a template, `group.${x}`)");
  };
  const walk = (node, depth) => {
    if (!node || typeof node.type !== "string") return;
    switch (node.type) {
      case "ImportDeclaration":
      case "ExportAllDeclaration":
      case "ExportNamedDeclaration":
        if (node.source) result.imports.push(node.source.value);
        break;
      case "ImportExpression": {
        const { source } = node;
        if (source.type === "Literal" && typeof source.value === "string") result.dynamicImports.push(source.value);
        else if (source.type === "TemplateLiteral" && source.expressions.length === 0)
          result.dynamicImports.push(source.quasis[0].value.cooked);
        else problem(node, "import() of a computed path: the check can't follow it");
        break;
      }
      case "CallExpression":
        if (isTCall(node)) {
          keyArgument(node.arguments[0]);
          if (depth === 0)
            problem(node, "t() at a module's top level runs when the module loads, maybe before its area's strings");
        } else if (isImportMetaGlob(node)) {
          const patterns = node.arguments[0]?.type === "ArrayExpression" ? node.arguments[0].elements : [node.arguments[0]];
          if (patterns.some((pattern) => pattern?.type !== "Literal" || !ASSET.test(pattern.value)))
            problem(node, "import.meta.glob of code: the check can't follow it");
        }
        break;
      case "JSXAttribute":
        if (node.name.name === "i18nKey")
          keyArgument(node.value?.type === "JSXExpressionContainer" ? node.value.expression : node.value);
        break;
      case "Literal":
        if (typeof node.value === "string") result.literals.push({ text: node.value, line: node.loc.start.line, strict: strict.has(node) });
        break;
      case "TemplateLiteral": {
        const quasis = node.quasis.map((quasi) => quasi.value.cooked ?? quasi.value.raw);
        const item = { line: node.loc.start.line, strict: strict.has(node) };
        if (node.expressions.length === 0) result.literals.push({ ...item, text: quasis[0] });
        else result.templates.push({ ...item, quasis });
        break;
      }
      default:
        break;
    }
    const inner = FUNCTION_SCOPE.has(node.type) ? depth + 1 : depth;
    for (const key of espree.VisitorKeys[node.type] ?? []) {
      const child = node[key];
      if (Array.isArray(child)) for (const item of child) walk(item, inner);
      else walk(child, inner);
    }
  };
  walk(ast, 0);
  return result;
};

/** The app's source: root-relative paths -> text (the code under src/, and the strings files). */
export const readSources = (root = ROOT) => {
  const files = new Map();
  const visit = (dir) => {
    for (const name of readdirSync(join(root, dir))) {
      const path = posix.join(dir, name);
      if (statSync(join(root, path)).isDirectory()) visit(path);
      else if ((CODE.test(name) && !NOT_APP_CODE.test(name)) || (path.startsWith(`${LOCALE_DIR}/`) && name.endsWith(".json")))
        files.set(path, readFileSync(join(root, path), "utf8"));
    }
  };
  visit("src");
  return files;
};

/** A relative import to a source path, null for a package, or { missing } when nothing is there. */
const resolveImport = (files, from, specifier) => {
  if (!specifier.startsWith(".")) return null;
  const base = posix.normalize(posix.join(posix.dirname(from), specifier.split("?")[0]));
  for (const suffix of RESOLVE_SUFFIXES) if (files.has(base + suffix)) return base + suffix;
  return { missing: base };
};

/**
 * The check. `files` maps root-relative paths to text: the code under src/ and src/locale/ar/*.json (readSources).
 * Returns { problems: [string], loads: [{ entry, via, bundles, modules }], usage: Map(key -> Set(load entry)) }.
 */
export const checkStrings = ({ files = readSources(), entry = ENTRY } = {}) => {
  const problems = [];
  const bundles = {};
  for (const [path, text] of files) {
    const name = path.startsWith(`${LOCALE_DIR}/`) && path.endsWith(".json") ? path.slice(LOCALE_DIR.length + 1, -5) : null;
    if (name && !name.includes("/")) bundles[name] = JSON.parse(text);
  }
  if (!bundles[CORE]) problems.push(`${LOCALE_DIR}/${CORE}.json is missing`);
  const index = keyIndex(bundles);
  problems.push(...index.problems);
  const bundleOf = (path) => (path.startsWith(`${LOCALE_DIR}/`) && path.endsWith(".json") ? path.slice(LOCALE_DIR.length + 1, -5) : null);

  // Each module once: its imports resolved, the keys it uses.
  const modules = new Map();
  const moduleOf = (path) => {
    if (modules.has(path)) return modules.get(path);
    const info = { imports: [], dynamicImports: [], uses: [], bundle: bundleOf(path) };
    modules.set(path, info);
    if (!CODE.test(path)) return info;
    const parsed = parseModule(files.get(path), path);
    for (const { line, message } of parsed.problems) problems.push(`${path}:${line}: ${message}`);
    for (const [list, target] of [
      [parsed.imports, info.imports],
      [parsed.dynamicImports, info.dynamicImports],
    ]) {
      for (const specifier of list) {
        const resolved = resolveImport(files, path, specifier);
        if (resolved?.missing) {
          if (!ASSET.test(resolved.missing)) problems.push(`${path}: can't find "${specifier}"`);
        } else if (resolved) target.push(resolved);
      }
    }
    for (const { text, line, strict } of parsed.literals) {
      const keys = index.literal(text);
      if (keys.length) info.uses.push({ line, text, keys });
      else if (strict) problems.push(`${path}:${line}: "${text}" is not a key in ${LOCALE_DIR}`);
    }
    for (const { quasis, line, strict } of parsed.templates) {
      const text = quasis.join("${…}");
      if (!index.startsWithGroup(quasis[0])) {
        if (strict) problems.push(`${path}:${line}: \`${text}\` doesn't start with a key's group: the check can't follow it`);
        continue;
      }
      const keys = index.template(quasis);
      if (keys.length) info.uses.push({ line, text, keys });
      else if (strict) problems.push(`${path}:${line}: \`${text}\` makes no key in ${LOCALE_DIR}`);
    }
    return info;
  };

  const importers = new Map(); // strings file -> the modules that import it
  const closure = (start) => {
    const members = new Set();
    const stack = [start];
    while (stack.length) {
      const path = stack.pop();
      if (members.has(path)) continue;
      members.add(path);
      for (const target of moduleOf(path).imports) {
        const bundle = bundleOf(target);
        if (bundle) {
          if (!importers.has(bundle)) importers.set(bundle, new Set());
          importers.get(bundle).add(path);
        }
        stack.push(target);
      }
    }
    return members;
  };

  const loads = [];
  const usage = new Map();
  const visited = new Set();
  const missing = new Map(); // "module|file|load" -> what to say
  const visit = (start, inherited, via) => {
    const members = closure(start);
    const available = new Set(inherited);
    for (const path of members) if (moduleOf(path).bundle) available.add(moduleOf(path).bundle);
    const id = `${start}|${[...available].sort().join(",")}`;
    if (visited.has(id)) return;
    visited.add(id);
    loads.push({ entry: start, via, bundles: [...available].sort(), modules: members });
    for (const path of members) {
      for (const use of moduleOf(path).uses) {
        for (const key of use.keys) {
          if (!usage.has(key)) usage.set(key, new Set());
          usage.get(key).add(start);
          const bundle = index.owner.get(key);
          if (available.has(bundle)) continue;
          const id = `${path}|${bundle}|${start}`;
          if (!missing.has(id)) missing.set(id, { path, bundle, start, via, available, keys: new Set() });
          missing.get(id).keys.add(`"${key}" (line ${use.line})`);
        }
      }
    }
    for (const path of members) for (const target of moduleOf(path).dynamicImports) visit(target, available, start);
  };
  if (!files.has(entry)) problems.push(`${entry} is missing`);
  else visit(entry, [], null);
  for (const { path, bundle, start, via, available, keys } of missing.values()) {
    const list = [...keys];
    const shown = list.length > 3 ? `${list.slice(0, 3).join(", ")} and ${list.length - 3} more` : list.join(", ");
    const load = via ? `${start} (loaded lazily by ${via})` : start;
    const where = path === start ? start : `${start} or ${path}`;
    problems.push(
      `${path} uses ${shown} from ${LOCALE_DIR}/${bundle}.json, which isn't loaded with ${load} (it has ` +
        `${[...available].sort().join(", ") || "no strings"}): import ${loaderOf(bundle)} in ${where}, or move the keys ` +
        `to a file that load has`
    );
  }

  // A strings file is added to i18next by its own module only: src/i18n.js for the entry's, src/locale/<area>.js.
  for (const [bundle, paths] of importers) {
    for (const path of paths)
      if (path !== loaderOf(bundle)) problems.push(`${path} imports ${LOCALE_DIR}/${bundle}.json: import ${loaderOf(bundle)} instead`);
  }
  for (const bundle of Object.keys(bundles)) {
    if (!importers.get(bundle)?.has(loaderOf(bundle)))
      problems.push(`${LOCALE_DIR}/${bundle}.json: nothing loads it (the pages that use it import ${loaderOf(bundle)}, which imports it)`);
  }
  for (const path of files.keys()) {
    const match = path.match(/^src\/locale\/([^/]+)\.js$/);
    if (match && !bundles[match[1]]) problems.push(`${path}: there is no ${LOCALE_DIR}/${match[1]}.json`);
  }
  return { problems, loads, usage };
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const { problems, usage, loads } = checkStrings();
  if (process.argv.includes("--usage")) {
    const byKey = Object.fromEntries([...usage].sort().map(([key, set]) => [key, [...set].sort()]));
    const list = loads.map(({ entry, via, bundles }) => ({ entry, via, bundles }));
    console.log(JSON.stringify({ loads: list, usage: byKey }, null, 1));
  } else {
    for (const problem of problems) console.log(problem);
    console.log(problems.length ? `\n${problems.length} problem(s)` : `Every key is loaded where it is used (${loads.length} loads).`);
  }
  process.exitCode = problems.length ? 1 : 0;
}
