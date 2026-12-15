// Unit tests for the wiki entry editor's rules (entry-edit.js): npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITS,
  apiLength,
  articleChanges,
  articleExcerpt,
  attributeChanged,
  attributeNameTaken,
  attributeProblems,
  attributeRowsOf,
  attributeValue,
  attributesDirty,
  changedDetails,
  detailsFields,
  detailsOf,
  detailsProblems,
  droppedArticleParts,
  duplicateRelations,
  knowsSides,
  hasArticleText,
  linkedWith,
  listItems,
  mergeAttributes,
  newAttributeRow,
  nextOrderIndex,
  pictureProblem,
  rebaseAttributes,
  rebaseDetails,
  relationshipCandidates,
  relationshipItems,
  relationshipOutcome,
  relationshipPatch,
  resolveSection,
} from "./entry-edit.js";

const ENTRY = "1e2f3a4b-5c6d-4e7f-8a9b-000000000001";
const OTHER = "1e2f3a4b-5c6d-4e7f-8a9b-000000000003";

const entity = {
  name: "سيف بن الحدّاد",
  section: "شخصيات",
  role: "البطل",
  shortDescription: "وريث العرش المفقود",
  description: null,
};

test("details: the form starts from the entry, nulls as empty", () => {
  assert.deepEqual(detailsOf(entity), {
    name: "سيف بن الحدّاد",
    section: "شخصيات",
    role: "البطل",
    shortDescription: "وريث العرش المفقود",
    description: "",
  });
  assert.deepEqual(detailsOf(null), { name: "", section: "", role: "", shortDescription: "", description: "" });
});

test("details: a save sends only the fields that changed, trimmed, by the API's names", () => {
  const baseline = detailsOf(entity);
  assert.deepEqual(changedDetails(baseline, baseline), {});
  // Spaces at the ends are not a change, nor the API's line breaks read back by a text field.
  assert.deepEqual(changedDetails({ ...baseline, name: " سيف بن الحدّاد  " }, baseline), {});
  const stored = { ...baseline, description: "فقرة\r\n\r\nفقرة ثانية" };
  assert.deepEqual(changedDetails({ ...stored, description: "فقرة\n\nفقرة ثانية" }, stored), {});
  const changes = changedDetails({ ...baseline, role: "  الوريث ", description: "سطر\n\nفقرة ثانية\n" }, baseline);
  assert.deepEqual(changes, { role: "الوريث", description: "سطر\n\nفقرة ثانية" });
  assert.deepEqual(detailsFields(changes), [
    ["Role", "الوريث"],
    ["Description", "سطر\n\nفقرة ثانية"],
  ]);
  assert.deepEqual(detailsFields({ section: "أماكن", name: "سيف" }), [
    ["Name", "سيف"],
    ["Section", "أماكن"],
  ]);
});

test("details: a fresh copy of the entry fills the fields she hasn't touched, hers stay", () => {
  const baseline = detailsOf(entity);
  const values = { ...baseline, role: "الوريث" };
  const server = { ...baseline, role: "البطل الأول", shortDescription: "تغيّر في تبويب آخر" };
  assert.deepEqual(rebaseDetails(values, baseline, server), { ...server, role: "الوريث" });
});

test("details: what is wrong before a save", () => {
  const baseline = detailsOf(entity);
  assert.deepEqual(detailsProblems(baseline, baseline), {});
  assert.equal(detailsProblems({ ...baseline, name: "  " }, baseline).name, "required");
  assert.equal(detailsProblems({ ...baseline, name: "." }, baseline).name, "invalid");
  assert.equal(detailsProblems({ ...baseline, name: "_section_شخصيات" }, baseline).name, "invalid");
  assert.equal(detailsProblems({ ...baseline, name: "س".repeat(LIMITS.name + 1) }, baseline).name, "tooLong");
  // A placeholder name already saved («.») doesn't stop a save of the other fields.
  const dotted = { ...baseline, name: "." };
  assert.deepEqual(detailsProblems({ ...dotted, role: "الوريث" }, dotted), {});
  // Emptying a field the API can't empty; one that was empty stays fine empty.
  assert.equal(detailsProblems({ ...baseline, role: " " }, baseline).role, "cannotEmpty");
  assert.equal(detailsProblems({ ...baseline, shortDescription: "" }, baseline).shortDescription, "cannotEmpty");
  assert.equal(detailsProblems(baseline, baseline).description, undefined);
  assert.equal(detailsProblems({ ...baseline, description: "و".repeat(5001) }, baseline).description, "tooLong");
  // A line break counts as two, as the API gets it from a form ("\r\n").
  assert.equal(apiLength("أ\nب\r\nج "), 7);
  const lines = `${"و".repeat(2499)}\n${"و".repeat(2499)}`;
  assert.equal(lines.length, 4999);
  assert.equal(detailsProblems({ ...baseline, description: lines }, baseline).description, undefined);
  assert.equal(detailsProblems({ ...baseline, description: `${lines}\nو` }, baseline).description, "tooLong");
  assert.equal(detailsProblems({ ...baseline, shortDescription: `${"و".repeat(499)}\n` }, baseline).shortDescription, undefined);
  assert.equal(detailsProblems({ ...baseline, shortDescription: `${"و".repeat(250)}\n${"و".repeat(249)}` }, baseline).shortDescription, "tooLong");
});

test("details: a new section must be named, valid, short and not one the wiki has", () => {
  const baseline = detailsOf(entity);
  const sectionNames = ["شخصيات", "الأماكن"];
  const check = (newSection) => detailsProblems(baseline, baseline, { newSection, sectionNames }).section;
  assert.equal(check(""), "required");
  assert.equal(check("_section_x"), "invalid");
  assert.equal(check("!!!"), "invalid");
  assert.equal(check("ق".repeat(51)), "tooLong");
  // The same name to a reader: alef forms and tashkeel aside.
  assert.equal(check("الاماكن"), "exists");
  assert.equal(check("شَخصيات"), "exists");
  assert.equal(check("الفصائل"), undefined);
  assert.equal(detailsProblems(baseline, baseline, { newSection: null, sectionNames }).section, undefined);
});

test("details: a typed section resolves to the wiki's own name when it has it", () => {
  assert.deepEqual(resolveSection(" الاماكن ", ["شخصيات", "الأماكن"]), { name: "الأماكن", existing: true });
  assert.deepEqual(resolveSection("الفصائل", ["شخصيات"]), { name: "الفصائل", existing: false });
  assert.deepEqual(resolveSection("الفصائل", null), { name: "الفصائل", existing: false });
});

test("pictures: JPEG, PNG or WebP of 5 MB at most", () => {
  assert.equal(pictureProblem(null), null);
  assert.equal(pictureProblem({ type: "image/png", size: 1000 }), null);
  assert.equal(pictureProblem({ type: "image/jpg", size: 5 * 1024 * 1024 }), null);
  assert.equal(pictureProblem({ type: "image/gif", size: 1000 }), "type");
  assert.equal(pictureProblem({ type: "image/webp", size: 5 * 1024 * 1024 + 1 }), "size");
});

const ATTRIBUTES = {
  العمر: "20",
  الطول: 182,
  القوى: ["الختم الملكي", "مقاومة النار"],
  "": "بلا اسم",
  أخرى: { أ: "ب" },
};

test("attributes: rows keep each value's kind and what it came as", () => {
  const rows = attributeRowsOf(ATTRIBUTES);
  assert.deepEqual(
    rows.map(({ key, kind, text }) => [key, kind, text]),
    [
      ["العمر", "text", "20"],
      ["الطول", "text", "182"],
      ["القوى", "list", "الختم الملكي\nمقاومة النار"],
      ["", "text", "بلا اسم"],
      ["أخرى", "other", "ب"],
    ]
  );
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
  assert.deepEqual(attributeRowsOf(null), []);
  assert.deepEqual(attributeRowsOf([1, 2]), []);
});

test("attributes: an untouched row saves exactly as it came; a changed one as text or a list", () => {
  const rows = attributeRowsOf(ATTRIBUTES);
  for (const row of rows) {
    assert.equal(attributeChanged(row), false);
    assert.deepEqual(attributeValue(row), row.original);
  }
  const height = { ...rows[1], text: "185 " };
  assert.equal(attributeValue(height), "185");
  const powers = { ...rows[2], text: "* الختم الملكي\n\n- قراءة المعادن\n" };
  assert.deepEqual(attributeValue(powers), ["الختم الملكي", "قراءة المعادن"]);
  assert.deepEqual(listItems("• أ\n  \n·ب\n"), ["أ", "ب"]);
});

test("attributes: a save merges her changes into the attributes as the API has them now", () => {
  const rows = attributeRowsOf(ATTRIBUTES);
  const edited = rows.map((row) => (row.key === "العمر" ? { ...row, text: "21" } : row));
  const added = [...edited, newAttributeRow({ name: " الموطن ", kind: "text", text: "القرية" }, "new-1")];
  const removed = ["الطول"];
  assert.equal(attributesDirty(rows, []), false);
  assert.equal(attributesDirty(added, removed), true);
  // Meanwhile, another tab changed القوى and added اللقب.
  const fresh = { ...ATTRIBUTES, القوى: ["الختم"], اللقب: "ابن الحدّاد" };
  assert.deepEqual(mergeAttributes(fresh, added, removed), {
    العمر: "21",
    القوى: ["الختم"],
    "": "بلا اسم",
    أخرى: { أ: "ب" },
    اللقب: "ابن الحدّاد",
    الموطن: "القرية",
  });
});

test("attributes: her rows over a fresh copy keep her changes and follow the rest", () => {
  const rows = attributeRowsOf({ العمر: "20", الطول: 182, الحالة: "حيّ" });
  const mine = [
    { ...rows[0], text: "21" },
    rows[1],
    newAttributeRow({ name: "الموطن", kind: "text", text: "القرية" }, "new-1"),
  ];
  const removed = ["الحالة"];
  const server = { العمر: "22", الطول: 190, الحالة: "حيّ", اللقب: "ابن الحدّاد" };
  const next = rebaseAttributes(mine, removed, server);
  assert.deepEqual(
    next.rows.map(({ key, name, text }) => [key, name, text]),
    [
      ["العمر", "العمر", "21"],
      ["الطول", "الطول", "190"],
      ["اللقب", "اللقب", "ابن الحدّاد"],
      [null, "الموطن", "القرية"],
    ]
  );
  assert.deepEqual(next.removedKeys, ["الحالة"]);
  assert.equal(attributesDirty(next.rows, next.removedKeys), true);
  // A row she changed whose attribute went meanwhile stays, as a new one.
  const gone = rebaseAttributes([{ ...rows[0], text: "21" }], [], {});
  assert.deepEqual(gone.rows.map(({ key, name, text }) => [key, name, text]), [[null, "العمر", "21"]]);
  // Her save read back: the server has her changes, so nothing is left unsaved.
  const saved = rebaseAttributes(mine, removed, { العمر: "21", الطول: 182, الموطن: "القرية" });
  assert.deepEqual(saved.removedKeys, []);
  assert.equal(attributesDirty(saved.rows, saved.removedKeys), false);
  assert.deepEqual(saved.rows.map(({ key, text }) => [key, text]), [
    ["العمر", "21"],
    ["الطول", "182"],
    ["الموطن", "القرية"],
  ]);
});

test("attributes: a new one changed while its save was on its way carries on as a change of the saved one", () => {
  const added = newAttributeRow({ name: "المهنة", kind: "text", text: "حدّاد" }, "new-1");
  const typed = { ...added, text: "حدّاد ماهر" };
  const next = rebaseAttributes([typed], [], { المهنة: "حدّاد" });
  // One row by that name, the server's attribute, with what she typed since: unsaved, and no «nameTaken».
  assert.deepEqual(
    next.rows.map(({ id, key, name, text, originalText }) => [id, key, name, text, originalText]),
    [["new-1", "المهنة", "المهنة", "حدّاد ماهر", "حدّاد"]]
  );
  assert.equal(attributesDirty(next.rows, next.removedKeys), true);
  assert.deepEqual(attributeProblems(next.rows), {});
  assert.deepEqual(mergeAttributes({ المهنة: "حدّاد" }, next.rows, next.removedKeys), { المهنة: "حدّاد ماهر" });
  // A list stays a list.
  const list = { ...newAttributeRow({ name: "القوى", kind: "list", text: "النار" }, "new-2"), text: "النار\nالريح" };
  const lists = rebaseAttributes([list], [], { القوى: ["النار"] });
  assert.deepEqual(lists.rows.map(({ key, kind, text }) => [key, kind, text]), [["القوى", "list", "النار\nالريح"]]);
  // A name she removed and added again stays new until the removal is saved.
  const again = rebaseAttributes([added], ["المهنة"], { المهنة: "قديم" });
  assert.deepEqual(again.rows.map(({ key, text }) => [key, text]), [[null, "حدّاد"]]);
  assert.deepEqual(again.removedKeys, ["المهنة"]);
});

test("attributes: what is wrong with the rows she changed or added", () => {
  const rows = attributeRowsOf({ العمر: "20", القوى: ["النار"], "": "قديم" });
  // The old unnamed row, untouched, is not her problem.
  assert.deepEqual(attributeProblems(rows), {});
  const checks = [
    { ...rows[0], text: " " },
    { ...rows[1], text: "\n- \n" },
    rows[2],
    newAttributeRow({ name: "", kind: "text", text: "x" }, "n1"),
    newAttributeRow({ name: "العُمر", kind: "text", text: "x" }, "n2"),
    newAttributeRow({ name: "الموطن", kind: "list", text: "" }, "n3"),
    newAttributeRow({ name: "اللقب", kind: "text", text: "ابن الحدّاد" }, "n4"),
  ];
  assert.deepEqual(attributeProblems(checks), {
    [rows[0].id]: "valueRequired",
    [rows[1].id]: "valueRequired",
    n1: "nameRequired",
    n2: "nameTaken",
    n3: "valueRequired",
  });
  assert.equal(attributeNameTaken(rows, "القُوى"), true);
  assert.equal(attributeNameTaken(rows, "الموطن"), false);
  assert.equal(attributeNameTaken(rows, " "), false);
});

test("articles: the next order index, the excerpt, text, what the editor drops, what an update sends", () => {
  assert.equal(nextOrderIndex([]), 0);
  assert.equal(nextOrderIndex([{ orderIndex: 0 }, { orderIndex: 4 }, { orderIndex: 2 }]), 5);
  assert.equal(nextOrderIndex(null), 0);
  assert.equal(articleExcerpt("<h1>الختم</h1><p>ختمٌ&nbsp;على <strong>هيئة</strong> نسر</p>"), "الختم ختمٌ على هيئة نسر");
  assert.equal(articleExcerpt(`<p>${"ك".repeat(200)}</p>`, 10), `${"ك".repeat(10)}…`);
  assert.equal(hasArticleText("<p></p>"), false);
  assert.equal(hasArticleText("<p> </p><p>نص</p>"), true);
  assert.deepEqual(droppedArticleParts('<p>نص</p><img src="x"><TABLE><tr><td>1</td></tr></TABLE><img src="y">'), ["img", "table"]);
  assert.deepEqual(droppedArticleParts("<p><strong>نص</strong> <a href='x'>رابط</a></p><ul><li>أ</li></ul>"), []);
  const base = { title: "الختم", html: "<p>نص</p>" };
  assert.deepEqual(articleChanges(base, base), {});
  assert.deepEqual(articleChanges({ title: " الختم ", html: "<p>نص جديد</p>" }, base), { content: "<p>نص جديد</p>" });
  assert.deepEqual(articleChanges({ title: "", html: "<p>نص</p>" }, base), { title: "" });
});

const relations = [
  { id: "r1", targetEntityId: OTHER, targetEntityName: "سالم الحدّاد", targetEntityImage: "https://x.test/a.png", relationType: "custom", label: "ابن", reverseLabel: "أب" },
  { id: "r2", targetEntityId: "t2", targetEntityName: ".", targetEntityImage: "data:x", relationType: "custom", label: "", reverseLabel: null },
  { id: "r3", targetEntityId: "t3", targetEntityName: "نوار", relationType: "custom", label: "تلميذ", reverseLabel: "معلّمة", sourceEntityId: "t3" },
  { id: "r4", targetEntityId: OTHER.toUpperCase(), targetEntityName: "سالم الحدّاد", relationType: "custom", label: "منافس", reverseLabel: "منافس", sourceEntityId: ENTRY },
  { id: null, targetEntityId: "t5" },
];

test("relationships: rows from this entry's side, and which side each is known to be", () => {
  const items = relationshipItems(relations, ENTRY);
  assert.deepEqual(
    items.map(({ id, otherName, otherImage, thisIs, otherIs, side }) => [id, otherName, otherImage, thisIs, otherIs, side]),
    [
      ["r1", "سالم الحدّاد", "https://x.test/a.png", "ابن", "أب", "unknown"],
      // No label: only its source's view can have none.
      ["r2", null, null, "", "", "source"],
      ["r3", "نوار", null, "تلميذ", "معلّمة", "target"],
      ["r4", "سالم الحدّاد", null, "منافس", "منافس", "source"],
    ]
  );
});

test("relationships: an edit is written by the side it is on, and checked after", () => {
  const next = { thisIs: " الابن ", otherIs: "الأب" };
  assert.deepEqual(relationshipPatch(next, "source"), { label: "الابن", reverseLabel: "الأب" });
  assert.deepEqual(relationshipPatch(next, "unknown"), { label: "الابن", reverseLabel: "الأب" });
  assert.deepEqual(relationshipPatch(next, "target"), { label: "الأب", reverseLabel: "الابن" });
  const after = (label, reverseLabel) => relationshipItems([{ ...relations[0], label, reverseLabel }], ENTRY);
  assert.equal(relationshipOutcome(after("الابن", "الأب"), "r1", next), "ok");
  assert.equal(relationshipOutcome(after("الأب", "الابن"), "r1", next), "swapped");
  assert.equal(relationshipOutcome(after("x", "y"), "r1", next), "other");
  assert.equal(relationshipOutcome([], "r1", next), "missing");
});

test("relationships: doubles with one entry, a link from the other side, and who a new one can point to", () => {
  const items = relationshipItems(relations, ENTRY);
  assert.deepEqual(duplicateRelations(items), [{ otherId: OTHER.toUpperCase(), otherName: "سالم الحدّاد" }]);
  assert.deepEqual(duplicateRelations(items.slice(0, 3)), []);
  assert.equal(linkedWith({ relationships: [{ targetEntityId: ENTRY.toUpperCase() }] }, ENTRY), true);
  assert.equal(linkedWith({ relationships: [{ targetEntityId: OTHER }] }, ENTRY), false);
  assert.equal(linkedWith(null, ENTRY), false);
  // Whether the API says which entry each relationship was made from (backend #98), from any of the lists given.
  assert.equal(knowsSides(relations.slice(0, 2)), false);
  assert.equal(knowsSides(relations), true);
  assert.equal(knowsSides([], null, [{ id: "r", sourceEntityId: OTHER }]), true);
  assert.equal(knowsSides(undefined), false);
  const entries = [
    { id: ENTRY, name: "سيف" },
    { id: OTHER, name: "سالم الحدّاد" },
    { id: "t2", name: "." },
    { id: "t3", name: "الساحرة نوار" },
    { id: "t4", name: "_section_x" },
  ];
  assert.deepEqual(relationshipCandidates(entries, { entityId: ENTRY }).map((entry) => entry.id), [OTHER, "t3"]);
  assert.deepEqual(relationshipCandidates(entries, { entityId: ENTRY, query: "الحداد" }).map((entry) => entry.id), [OTHER]);
  assert.deepEqual(relationshipCandidates(entries, { entityId: ENTRY, query: "نوّار" }).map((entry) => entry.id), ["t3"]);
});
