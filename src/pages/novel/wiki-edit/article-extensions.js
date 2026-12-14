import { Extension, Mark, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { articleClasses } from "../../../utils/safe-html";

// The article editor's Tiptap setup, moved from the old AddArticleModal and kept compatible with what it stored:
// StarterKit (paragraphs, headings 1-6, lists, quotes, bold, italic, underline, strike, code, links, rules: v3's kit
// already has underline and links, so they are not added again), and the "font" the old editor wrote as a class on a
// <span>: noto-sans-arabic-regular «عادي» or noto-sans-arabic-extrabold «ثقيل» (the other weights of that family are
// older content, kept as they are). safeArticleHtml keeps exactly those classes when the article is shown.

/** The font choices the toolbar offers: the class it writes. */
export const ARTICLE_FONTS = {
  regular: "noto-sans-arabic-regular",
  heavy: "noto-sans-arabic-extrabold",
};

// A <span> carrying one of those classes, as a mark (the old editor's "textStyle"). Any other span is not kept as one:
// its text stays, plain.
const TextStyle = Mark.create({
  name: "textStyle",
  addOptions() {
    return { HTMLAttributes: {} };
  },
  parseHTML() {
    return [{ tag: "span", getAttrs: (element) => (articleClasses(element.getAttribute("class")) ? {} : false) }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0];
  },
});

const FontFamily = Extension.create({
  name: "fontFamily",
  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontFamily: {
            default: null,
            parseHTML: (element) => articleClasses(element.getAttribute("class")),
            renderHTML: (attributes) => (attributes.fontFamily ? { class: attributes.fontFamily } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setFontFamily:
        (fontFamily) =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontFamily }).run(),
      unsetFontFamily:
        () =>
        ({ chain }) =>
          chain().unsetMark("textStyle").run(),
    };
  },
});

/** The extensions of the article editor. Links don't open on a click while she writes. */
export const articleExtensions = () => [
  StarterKit.configure({ link: { openOnClick: false } }),
  TextStyle,
  FontFamily,
];
