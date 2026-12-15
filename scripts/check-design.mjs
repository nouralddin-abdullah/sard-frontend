#!/usr/bin/env node
// The design-system guard (docs/design/web-design-system.md §17): `npm run lint:design`.
//
// It checks the files that follow the design system (MIGRATED below) for what the system forbids: hard-coded colours,
// Tailwind's default palette, physical left/right utilities and styles, weights and type the scale doesn't have,
// shadows other than shadow-floating, the `dark:` variant in components, icon sets other than Lucide (and Lucide icons
// rendered without the Icon wrapper), and the legacy font and slider packages. Each phase adds the files it migrates to
// MIGRATED in the same change (docs/design/page-inventory.md §5.0, C3).
//
//   node scripts/check-design.mjs              every migrated file
//   node scripts/check-design.mjs <file>...    only these files (migrated or not)
//
// A deliberate exception carries a `design-ok: <reason>` comment on its line or the line above. A file whose content
// needs colours (the style guide's sample covers) says `design-ok-file: <reason>` once; that lifts the colour rules only.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** Files that follow the design system: a folder ending in "/**" means everything under it. */
const MIGRATED = [
  "src/ui/**",
  // Phase 0C: the shell (src/ui/layout is under src/ui) and the app files around it.
  "src/App.jsx",
  "src/components/common/AppRouter.jsx",
  "src/utils/routes.jsx",
  // Phase 1A: the home page and the sheets it opens (sign-in, add to a reading list, new reading list).
  "src/pages/home/**",
  "src/components/common/AuthRequiredModal.jsx",
  "src/components/novel/AddNovelToReadingListModal.jsx",
  "src/components/profile/CreateReadingListModal.jsx",
  // Phase 1A-b: index.html's early script (no markup, but held to the same rules if it ever has any).
  "src/early/**",
  // Phase 1B: the novel page, its parts, and the sheets it opens (review, gift, early access, share, report, confirm).
  "src/pages/novel/page.jsx",
  "src/pages/novel/details/**",
  "src/components/novel/ReviewModal.jsx",
  "src/components/novel/SendGiftModal.jsx",
  "src/components/novel/UnlockPrivilegeModal.jsx",
  "src/components/common/ShareModal.jsx",
  "src/components/common/ReportModal.jsx",
  "src/components/common/ConfirmModal.jsx",
  "src/utils/novel-early.js",
  // Phase 2A: discover (/search), the genre pages, the leaderboard, a novel's supporters, and the follow button.
  "src/pages/search/**",
  "src/pages/genre/**",
  "src/pages/leaderboard/**",
  "src/pages/novel/supporters.jsx",
  "src/components/common/FollowToggle.jsx",
  // Phase 6B (writer pages): «مميزات الكتّاب», «نظام الأرباح» and the pieces they share.
  "src/pages/authorsbenefits/**",
  "src/pages/earnings/**",
  "src/pages/writers/**",
  // Phase 6B (about, wiki guide, contests): «عن سرد», the wiki guide, the competition page and its parts, the join
  // sheet, the rules pages, the competition hooks, and the novel's old leaderboard address (a redirect).
  "src/pages/landing/**",
  "src/pages/wekipeida/**",
  "src/pages/contests/**",
  "src/components/common/JoinCompetitionModal.jsx",
  "src/hooks/competition/**",
  "src/pages/novel/leaderboard.jsx",
  // Phase 6A (information pages): the legal pages, the help centre and its articles, the not-found page, /android, and
  // the text-page pieces they share.
  "src/pages/legal/**",
  "src/pages/help/**",
  "src/pages/info/**",
  "src/pages/not-found/**",
  "src/components/common/NotFoundPage.jsx",
  "src/pages/android/**",
  // Phase 3A: the library, the reading-list pages and their edit sheet, and the notifications.
  "src/pages/profile/LibraryPage.jsx",
  "src/pages/profile/library/**",
  "src/pages/profile/ReadingListPage.jsx",
  "src/pages/profile/reading-list/**",
  "src/components/profile/UpdateReadingListModal.jsx",
  "src/pages/notifications/**",
  // Phase 1C: the chapter reader (its parts, settings, chapter list and comments; CommentItem is under src/ui) and its
  // early requests.
  "src/pages/novel/reader/**",
  "src/utils/chapter-early.js",
  // Phase 4: the sign-in pages and their forms, the 13+ consent, the settings and their sections, the blocked list,
  // and account deletion (protected-route.jsx is Phase 5A's).
  "src/pages/auth/**",
  "src/components/auth/AuthDivider.jsx",
  "src/components/auth/AuthPanel.jsx",
  "src/components/auth/AuthStatus.jsx",
  "src/components/auth/ChangePasswordForm.jsx",
  "src/components/auth/ForgotPaswordForm.jsx",
  "src/components/auth/FormAlert.jsx",
  "src/components/auth/GoogleAuthButton.jsx",
  "src/components/auth/GoogleMark.jsx",
  "src/components/auth/LoginForm.jsx",
  "src/components/auth/RegisterForm.jsx",
  "src/components/auth/SignInAgainLink.jsx",
  "src/components/auth/TermsConsent.jsx",
  "src/components/auth/TermsConsentSheet.jsx",
  "src/components/auth/account-rules.js",
  "src/components/auth/terms-consent.js",
  "src/components/auth/useFocusFirstInvalid.js",
  "src/components/profile/BlockedUsers.jsx",
  "src/pages/profile/settings.jsx",
  "src/pages/profile/settings/**",
  "src/pages/profile/delete-account.jsx",
  "src/pages/profile/delete-account/**",
  // Phase 5A: the writer studio's dashboard, a new novel and the work page (its parts, the novel form, the chapters,
  // early access), the cover picker and crop sheet, the dashboard's pieces, and the protected route.
  "src/pages/work/dashboard.jsx",
  "src/pages/work/edit.jsx",
  "src/pages/work/edit/**",
  "src/pages/work/studio/**",
  "src/pages/novel/create.jsx",
  "src/components/work/**",
  "src/components/auth/protected-route.jsx",
  // Phase 5B: the chapter editor (its parts, the toolbar, the dialogs) and its Tiptap extensions.
  "src/pages/work/chapter-editor.jsx",
  "src/pages/work/chapter-editor/**",
  "src/components/editor/**",
  // Phase 3B and 3C: the profile, its header and tabs (posts, works, reading lists, the wallet), the sheets they open
  // (a post's comments, the composer, the follow lists, top-up and withdrawal), and the post card and its block menu.
  "src/pages/profile/page.jsx",
  "src/pages/profile/member/**",
  "src/components/profile/AboutMe.jsx",
  "src/components/profile/BlockToggle.jsx",
  "src/components/profile/CreatePostModal.jsx",
  "src/components/profile/FollowersModal.jsx",
  "src/components/profile/Library.jsx",
  "src/components/profile/MyNovels.jsx",
  "src/components/profile/PointsWallet.jsx",
  "src/components/profile/RechargePointsModal.jsx",
  "src/components/profile/WithdrawPointsModal.jsx",
  "src/components/profile/useBlockActions.js",
  "src/components/profile/wallet/**",
  "src/components/common/AboutMePost.jsx",
  "src/components/common/PostCommentPanel.jsx",
  // Phase 2B: a novel's wiki and its entries, their parts, and the section and entry sheets.
  "src/pages/novel/wikipedia.jsx",
  "src/pages/novel/entity-details.jsx",
  "src/pages/novel/wiki/**",
  "src/components/novel/CreateCategoryModal.jsx",
  "src/components/novel/CreateEntityModal.jsx",
  "src/constants/category-icons.js",
  // Phase 5C: the wiki entry editor, its sections, and the sheets it opens (article, attribute, relationship).
  "src/pages/novel/entity-edit.jsx",
  "src/pages/novel/wiki-edit/**",
  "src/components/novel/AddArticleModal.jsx",
  "src/components/novel/AddAttributeModal.jsx",
  "src/components/novel/AddRelationshipModal.jsx",
  "src/components/novel/EditRelationshipModal.jsx",
];

/** Where italic is part of the content (the chapter reader and editor, §6): the chapter editor's toolbar names the mark,
 * and the wiki article editor has an italic button. */
const ITALIC_ALLOWED = ["src/pages/work/chapter-editor/EditorToolbar.jsx", "src/components/novel/AddArticleModal.jsx"];

const EXTENSIONS = new Set([".js", ".jsx", ".mjs"]);

// ---------------------------------------------------------------------------------------------------------------------
// Rules on class strings: every string and template-literal chunk in the code is read as a class list. A utility may
// carry variants (md:, hover:, rtl:, [&>*]:) and the important or negative prefix.

const UTILITY = String.raw`(?<![\w-])(?:[\w-]+:|\[[^\]\s]*\]:)*!?-?`;
const PALETTE =
  "gray|slate|zinc|neutral|stone|red|rose|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink";

const CLASS_RULES = [
  {
    id: "colour-utility",
    pattern: new RegExp(String.raw`${UTILITY}[a-z-]+-(?:${PALETTE})-\d{2,3}(?![\w-])`, "g"),
    message: "Tailwind's default palette: use a token (bg-surface-container, text-on-surface-variant, ...).",
  },
  {
    id: "colour-utility",
    pattern: new RegExp(
      String.raw`${UTILITY}(?:text|bg|border|ring|fill|stroke|from|via|to|outline|divide|decoration|caret|accent)-(?:white|black)(?![\w-])`,
      "g"
    ),
    message: "text-white / bg-black: use on-surface, surface or another token.",
  },
  {
    id: "colour-arbitrary",
    pattern: new RegExp(String.raw`${UTILITY}[a-z-]+-\[(?:#|rgba?\(|hsla?\(|color:)`, "g"),
    message: "A colour in an arbitrary value (bg-[#...]): use a token.",
  },
  {
    id: "font-weight",
    pattern: new RegExp(String.raw`${UTILITY}font-(?:thin|extralight|light|semibold|black)(?![\w-])`, "g"),
    message: "Tajawal is loaded at 400/500/700/800 only: font-normal, font-medium, font-bold, font-extrabold.",
  },
  {
    id: "type-case",
    pattern: new RegExp(String.raw`${UTILITY}(?:tracking-[\w[\]./-]+|uppercase|lowercase|capitalize)(?![\w-])`, "g"),
    message: "No letter-spacing or case transforms on Arabic UI text (§5.1).",
  },
  {
    id: "italic",
    pattern: new RegExp(String.raw`${UTILITY}italic(?![\w-])`, "g"),
    message: "No italic in UI text; only the reader and the editor set it (§5.1).",
    skip: (file) => ITALIC_ALLOWED.includes(file),
  },
  {
    id: "font-size",
    pattern: new RegExp(String.raw`${UTILITY}text-\[(?:\d|\.\d|length:|calc|clamp|min|max|var)`, "g"),
    message: "An arbitrary font size: use the type scale (text-body-md, text-title-sm, ...).",
  },
  {
    id: "shadow",
    pattern: new RegExp(String.raw`${UTILITY}(?:drop-shadow|inset-shadow|shadow)(?:-(?!floating(?![\w-]))[\w[\]./-]+)?(?![\w-])`, "g"),
    message: "No shadows but shadow-floating (menus, popovers, suggestions, the tooltip; §8).",
  },
  {
    id: "physical",
    pattern: new RegExp(
      String.raw`${UTILITY}(?:(?:ml|mr|pl|pr|left|right|scroll-ml|scroll-mr|scroll-pl|scroll-pr|border-l|border-r|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br)-[\w[\]./-]+|(?:border-l|border-r|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br|text-left|text-right|float-left|float-right|clear-left|clear-right)(?![\w-]))`,
      "g"
    ),
    message: "Physical left/right: use the logical utilities (ms-, me-, ps-, pe-, start-, end-, text-start, border-s, rounded-s).",
  },
  {
    id: "spacing-arbitrary",
    pattern: new RegExp(String.raw`${UTILITY}(?:p|px|py|ps|pe|pt|pb|m|mx|my|ms|me|mt|mb|gap|gap-x|gap-y|space-x|space-y)-\[\d`, "g"),
    message: "An arbitrary spacing value: use the 4-point steps (§7.3); calc()/env() for safe areas is fine.",
  },
  {
    id: "dark-variant",
    pattern: /(?<![\w-])dark:/g,
    message: "No dark: in components: tokens already switch with the theme and the reader themes (§4).",
  },
  {
    id: "legacy-icons",
    pattern: /(?<![\w-])material-symbols[\w-]*/g,
    message: "Material Symbols: use a Lucide icon through <Icon> (§9).",
  },
  {
    id: "outline-none",
    pattern: new RegExp(String.raw`${UTILITY}outline-none(?![\w-])`, "g"),
    message: "outline-none hides focus: keep the base focus ring, or use outline-hidden with a visible replacement (§10).",
    warning: true,
  },
];

// Rules on colour values in strings, lifted by design-ok-file.
const COLOUR_VALUE = {
  id: "colour-value",
  pattern: /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|(?<![\w-])(?:rgba?|hsla?|oklch|oklab)\(/g,
  message: "A hard-coded colour: use a token (var(--...) in CSS, a utility in classes).",
};

// Rules on the code itself (comments removed, strings kept).
const IMPORT_SOURCES =
  /(?:\bfrom\s*|\bimport\s*\(?\s*)["'](react-icons(?:\/[\w-]+)?|@fontsource\/(?:noto-sans-arabic|cairo|material-symbols[\w-]*)[\w/.-]*|swiper[\w/.-]*|@heroicons\/[\w/-]+|@mui\/icons-material[\w/-]*|@fortawesome\/[\w/-]+|react-feather|@phosphor-icons\/[\w-]+|@tabler\/icons-react|@radix-ui\/react-icons)["']/g;

const STYLE_PHYSICAL_KEYS =
  /(?<![\w$])(?:marginLeft|marginRight|paddingLeft|paddingRight|borderLeft\w*|borderRight\w*|left|right|textAlign\s*:\s*["'](?:left|right)["'])\s*:/g;

// ---------------------------------------------------------------------------------------------------------------------
// A small tokenizer: enough of JavaScript/JSX to tell comments, strings, template chunks and regex literals apart.

const REGEX_BEFORE = new Set(["", "(", ",", "=", ":", "[", "!", "&", "|", "?", ";", "{", "+", "-", "*", "%", "~", "^"]);

const tokenize = (source) => {
  const tokens = [];
  let i = 0;
  let line = 1;
  let code = "";
  let codeLine = 1;
  let last = "";
  let lastWord = "";

  const flush = () => {
    if (code) tokens.push({ type: "code", value: code, line: codeLine });
    code = "";
    codeLine = line;
  };
  const advance = (text) => {
    for (const ch of text) if (ch === "\n") line += 1;
  };

  const readQuoted = (quote) => {
    const startLine = line;
    let j = i + 1;
    while (j < source.length && source[j] !== quote && source[j] !== "\n") j += source[j] === "\\" ? 2 : 1;
    tokens.push({ type: "string", value: source.slice(i + 1, j), line: startLine });
    advance(source.slice(i, j + 1));
    i = j + 1;
  };

  // A template literal from the backtick at i; its ${...} expressions are scanned for nested strings and templates.
  const readTemplate = () => {
    let chunk = "";
    let chunkLine = line;
    i += 1;
    while (i < source.length && source[i] !== "`") {
      if (source[i] === "\\") {
        chunk += source.slice(i, i + 2);
        advance(source.slice(i, i + 2));
        i += 2;
      } else if (source[i] === "$" && source[i + 1] === "{") {
        tokens.push({ type: "string", value: chunk, line: chunkLine });
        chunk = "";
        i += 2;
        readExpression();
        chunkLine = line;
      } else {
        if (source[i] === "\n") line += 1;
        chunk += source[i];
        i += 1;
      }
    }
    tokens.push({ type: "string", value: chunk, line: chunkLine });
    i += 1;
  };

  const readExpression = () => {
    let depth = 0;
    let expression = "";
    const expressionLine = line;
    while (i < source.length) {
      const ch = source[i];
      if (ch === '"' || ch === "'") readQuoted(ch);
      else if (ch === "`") readTemplate();
      else if (ch === "{") {
        depth += 1;
        expression += ch;
        i += 1;
      } else if (ch === "}") {
        i += 1;
        if (depth === 0) break;
        depth -= 1;
        expression += ch;
      } else {
        if (ch === "\n") line += 1;
        expression += ch;
        i += 1;
      }
    }
    tokens.push({ type: "code", value: expression, line: expressionLine });
  };

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === "/" && next === "/") {
      flush();
      const end = source.indexOf("\n", i);
      const stop = end === -1 ? source.length : end;
      tokens.push({ type: "comment", value: source.slice(i, stop), line });
      i = stop;
      codeLine = line;
    } else if (ch === "/" && next === "*") {
      flush();
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? source.length : end + 2;
      const value = source.slice(i, stop);
      tokens.push({ type: "comment", value, line });
      advance(value);
      i = stop;
      codeLine = line;
    } else if (ch === '"' || ch === "'") {
      flush();
      readQuoted(ch);
      last = ch;
      codeLine = line;
    } else if (ch === "`") {
      flush();
      readTemplate();
      last = "`";
      codeLine = line;
    } else if (ch === "/" && (REGEX_BEFORE.has(last) || /^(?:return|typeof|case|in|of)$/.test(lastWord))) {
      flush();
      let j = i + 1;
      let inClass = false;
      while (j < source.length && source[j] !== "\n") {
        if (source[j] === "\\") j += 1;
        else if (source[j] === "[") inClass = true;
        else if (source[j] === "]") inClass = false;
        else if (source[j] === "/" && !inClass) break;
        j += 1;
      }
      while (/[a-z]/i.test(source[j + 1] ?? "")) j += 1;
      tokens.push({ type: "regex", value: source.slice(i, j + 1), line });
      i = j + 1;
      last = "/";
      codeLine = line;
    } else {
      code += ch;
      if (ch === "\n") line += 1;
      if (!/\s/.test(ch)) {
        last = ch;
        lastWord = /[\w$]/.test(ch) ? (/[\w$]/.test(source[i - 1] ?? "") ? lastWord + ch : ch) : "";
      }
      i += 1;
    }
  }
  flush();
  return tokens;
};

// ---------------------------------------------------------------------------------------------------------------------

const toPosix = (path) => path.split(sep).join("/");

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return EXTENSIONS.has(extname(name)) ? [path] : [];
  });

const migratedFiles = () =>
  MIGRATED.flatMap((entry) => {
    if (entry.endsWith("/**")) {
      const dir = join(ROOT, entry.slice(0, -3));
      return existsSync(dir) ? walk(dir) : [];
    }
    return [join(ROOT, entry)];
  });

const lineOf = (token, index) => token.line + (token.value.slice(0, index).match(/\n/g)?.length ?? 0);

/** The problems in one file: { file, line, rule, message, match, warning }. */
const checkFile = (path) => {
  const file = toPosix(relative(ROOT, path));
  const source = readFileSync(path, "utf8");
  const tokens = tokenize(source);
  const problems = [];

  const exempt = new Set();
  let colourExempt = false;
  for (const token of tokens) {
    if (token.type !== "comment") continue;
    if (token.value.includes("design-ok-file")) colourExempt = true;
    if (/design-ok(?!-file)/.test(token.value)) {
      const endLine = lineOf(token, token.value.length);
      for (let n = token.line; n <= endLine + 1; n += 1) exempt.add(n);
    }
  }
  const report = (rule, line, match) => {
    if (exempt.has(line)) return;
    problems.push({ file, line, rule: rule.id, message: rule.message, match: match.trim(), warning: Boolean(rule.warning) });
  };
  const scan = (rule, token) => {
    for (const found of token.value.matchAll(rule.pattern)) report(rule, lineOf(token, found.index), found[0]);
  };

  for (const token of tokens) {
    if (token.type !== "string") continue;
    for (const rule of CLASS_RULES) if (!rule.skip?.(file)) scan(rule, token);
    if (!colourExempt) scan(COLOUR_VALUE, token);
  }

  // The code without comments, strings kept (quoted again), so imports and style objects read whole.
  const codeTokens = tokens.filter((token) => token.type !== "comment" && token.type !== "regex");
  const pieces = codeTokens.map((token) => (token.type === "string" ? JSON.stringify(token.value) : token.value));
  const plain = pieces.join("");
  const lineAt = (index) => {
    let offset = 0;
    for (const [n, token] of codeTokens.entries()) {
      if (index < offset + pieces[n].length) return lineOf(token, Math.max(0, index - offset - (token.type === "string" ? 1 : 0)));
      offset += pieces[n].length;
    }
    return 1;
  };
  const PHYSICAL_STYLE = { id: "physical-style", message: "A physical side in a style: use inset-inline-start/-end, margin-inline, ..." };

  // style={{ ... }} objects and element.style.x = ...: no physical sides.
  for (const found of plain.matchAll(/style=\{\{([\s\S]*?)\}\}/g)) {
    for (const key of found[1].matchAll(STYLE_PHYSICAL_KEYS)) report(PHYSICAL_STYLE, lineAt(found.index + 8 + key.index), key[0]);
  }
  for (const found of plain.matchAll(/\.style\.(?:left|right|marginLeft|marginRight|paddingLeft|paddingRight)\s*=/g)) {
    report(PHYSICAL_STYLE, lineAt(found.index), found[0]);
  }
  for (const found of plain.matchAll(/onClick=\{\s*\(\)\s*=>\s*navigate\(/g)) {
    report(
      {
        id: "navigate-link",
        message: "Navigation in onClick: a link a person can follow is an <a href> (Anchor, Button href; §16).",
        warning: true,
      },
      lineAt(found.index),
      found[0]
    );
  }

  // Imports: forbidden packages, and Lucide icons rendered directly instead of through <Icon>.
  for (const found of plain.matchAll(IMPORT_SOURCES)) {
    report(
      { id: "forbidden-import", message: `"${found[1]}" is not part of the design system: Lucide icons, Tajawal, CSS scroll-snap.` },
      lineAt(found.index),
      found[0]
    );
  }
  if (!file.endsWith("src/ui/Icon.jsx")) {
    for (const found of plain.matchAll(/import\s*\{([^}]*)\}\s*from\s*"lucide-react"/g)) {
      const names = found[1]
        .split(",")
        .map((part) => part.trim().split(/\s+as\s+/).pop())
        .filter(Boolean);
      for (const name of names) {
        for (const use of plain.matchAll(new RegExp(String.raw`<${name}(?=[\s/>])`, "g"))) {
          report(
            { id: "icon-wrapper", message: `Render Lucide icons through <Icon icon={${name}} />: stroke 1.55, aria-hidden, mirroring (§9).` },
            lineAt(use.index),
            use[0]
          );
        }
      }
    }
  }

  return problems;
};

const args = process.argv.slice(2);
const files = args.length ? args.map((arg) => resolve(arg)) : migratedFiles();
const problems = files.flatMap((path) => (existsSync(path) ? checkFile(path) : [])).sort((a, b) =>
  a.file === b.file ? a.line - b.line : a.file.localeCompare(b.file)
);
const errors = problems.filter((problem) => !problem.warning);
const warnings = problems.filter((problem) => problem.warning);

for (const problem of problems) {
  const level = problem.warning ? "warning" : "error";
  console.log(`${problem.file}:${problem.line}  ${level}  [${problem.rule}] ${problem.match}\n    ${problem.message}`);
}
console.log(
  `\ncheck-design: ${files.length} file${files.length === 1 ? "" : "s"}, ${errors.length} error${errors.length === 1 ? "" : "s"}, ${warnings.length} warning${warnings.length === 1 ? "" : "s"}.`
);
process.exit(errors.length ? 1 : 0);
