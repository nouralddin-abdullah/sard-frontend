// The strings guard (scripts/check-strings.mjs): npm run test:unit. Every key a file uses must be loaded with it: the
// entry's strings (translation.json) everywhere, an area's (src/locale/ar/<area>.json) where a page or sheet imports
// src/locale/<area>.js. The first test checks the app; the others check the guard on small made-up apps.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkStrings } from "../../scripts/check-strings.mjs";

test("every key the app uses is loaded with the file that uses it", () => {
  const { problems } = checkStrings();
  assert.deepEqual(problems, [], `\n${problems.join("\n")}\n`);
});

// A made-up app: an entry with a shell component, a lazy studio page, a lazy sheet in it.
const ENTRY_STRINGS = { ui: { close: "إغلاق" } };
const STUDIO_STRINGS = {
  studio: {
    title: "الاستوديو",
    tabs: { works: "أعمالي", drafts: "المسودات" },
    works_one: "عمل واحد",
    works_other: "{{count}} عمل",
  },
};
const LOADER = (area) => `import { addStrings } from "../i18n.js";\nimport strings from "./ar/${area}.json";\naddStrings(strings);\n`;

const app = (overrides = {}) => {
  const files = new Map(
    Object.entries({
      "src/main.jsx": `import "./i18n.js";\nimport Shell from "./Shell.jsx";\nconst Studio = () => import("./pages/studio.jsx");\n`,
      "src/i18n.js": `import translation from "./locale/ar/translation.json";\nexport const addStrings = () => {};\n`,
      "src/Shell.jsx": `export default function Shell({ t }) { return t("ui.close"); }\n`,
      "src/locale/ar/translation.json": JSON.stringify(ENTRY_STRINGS),
      "src/locale/ar/studio.json": JSON.stringify(STUDIO_STRINGS),
      "src/locale/studio.js": LOADER("studio"),
      "src/pages/studio.jsx": `import "../locale/studio";\nconst Sheet = () => import("./sheet.jsx");\nexport default ({ t }) => t("studio.title");\n`,
      "src/pages/sheet.jsx": `export default ({ t }) => t("studio.tabs.works");\n`,
      ...overrides,
    })
  );
  for (const [path, text] of files) if (text === null) files.delete(path);
  return checkStrings({ files }).problems;
};

test("an app whose pages import their strings passes, a lazy sheet has its page's strings", () => {
  assert.deepEqual(app(), []);
});

test("a page that uses an area's key without importing the area's module fails, naming the key and the fix", () => {
  const problems = app({ "src/pages/studio.jsx": `const Sheet = () => import("./sheet.jsx");\nexport default ({ t }) => t("studio.title");\n` });
  assert.equal(problems.length, 3); // the page, its sheet, and a strings file nothing loads
  assert.match(problems[0], /src\/pages\/studio\.jsx uses "studio\.title" \(line 2\) from src\/locale\/ar\/studio\.json/);
  assert.match(problems[0], /import src\/locale\/studio\.js in src\/pages\/studio\.jsx/);
  assert.match(problems[1], /src\/pages\/sheet\.jsx uses "studio\.tabs\.works"/);
  assert.match(problems[2], /studio\.json: nothing loads it/);
});

test("the shell can't use an area's key: only the entry's strings are there for it", () => {
  const problems = app({ "src/Shell.jsx": `export default ({ t }) => t("studio.title");\n` });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /src\/Shell\.jsx uses "studio\.title".*isn't loaded with src\/main\.jsx/);
});

test("a key in a config object counts where the object is, wherever t() reads it", () => {
  const problems = app({ "src/nav.js": `export const NAV = [{ label: "studio.tabs.drafts" }];\n`, "src/Shell.jsx": `import { NAV } from "./nav.js";\nexport default ({ t }) => NAV.map((item) => t(item.label));\n` });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /src\/nav\.js uses "studio\.tabs\.drafts"/);
});

test("a template key uses every key it can make, and one that makes none fails", () => {
  // The shell's template reaches studio.tabs.*, which only the studio page loads.
  assert.match(app({ "src/Shell.jsx": "export default ({ t, tab }) => t(`studio.tabs.${tab}`);\n" })[0], /"studio\.tabs\.(works|drafts)"/);
  assert.match(app({ "src/pages/sheet.jsx": "export default ({ t, tab }) => t(`studio.panes.${tab}`);\n" })[0], /`studio\.panes\.\$\{…\}` makes no key/);
  assert.match(app({ "src/pages/sheet.jsx": "export default ({ t, tab }) => t(`${tab}.title`);\n" })[0], /doesn't start with a key's group/);
  assert.match(app({ "src/pages/sheet.jsx": `export default ({ t, tab }) => t("studio.tabs." + tab);\n` })[0], /built with \+/);
});

test("a plural key needs its forms, Trans's i18nKey counts, and a key that doesn't exist fails", () => {
  assert.match(app({ "src/Shell.jsx": `export default ({ t }) => t("studio.works", { count: 2 });\n` })[0], /"studio\.works_one"/);
  assert.match(app({ "src/Shell.jsx": `import { Trans } from "react-i18next";\nexport default () => <Trans i18nKey="studio.title" />;\n` })[0], /"studio\.title"/);
  assert.match(app({ "src/pages/sheet.jsx": `export default ({ t }) => t("studio.titel");\n` })[0], /"studio\.titel" is not a key/);
});

test("t() at a module's top level fails: it would run before the area's strings are added", () => {
  const problems = app({ "src/pages/sheet.jsx": `import i18n from "i18next";\nconst LABEL = i18n.t("studio.title");\nexport default () => LABEL;\n` });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /sheet\.jsx:2: t\(\) at a module's top level/);
});

test("the strings files: a key in two files, a string that is also a group, a stray import, a nested $t()", () => {
  assert.match(app({ "src/locale/ar/translation.json": JSON.stringify({ ...ENTRY_STRINGS, studio: { title: "x" } }) })[0], /"studio\.title" is in two strings files/);
  assert.match(app({ "src/locale/ar/translation.json": JSON.stringify({ ...ENTRY_STRINGS, studio: { tabs: "x" } }) })[0], /"studio\.tabs" .* is a string and a group/);
  assert.match(app({ "src/pages/studio.jsx": `import strings from "../locale/ar/studio.json";\nimport "../locale/studio";\nexport default ({ t }) => t("studio.title");\n` })[0], /src\/pages\/studio\.jsx imports src\/locale\/ar\/studio\.json: import src\/locale\/studio\.js instead/);
  assert.match(app({ "src/locale/ar/translation.json": JSON.stringify({ ui: { close: "$t(studio.title)" } }) })[0], /"ui\.close" \(translation\.json\) nests \$t\(studio\.title\) from studio\.json/);
});
