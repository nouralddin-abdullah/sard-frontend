// A wiki entry's relationships on its crawler page: each line names the other entry and says what that entry is to
// this one. The API sends a relationship from the entry's own side: `label` is what this entry is, `reverseLabel` what
// the other one is (the editor's two fields; GetEntityByIdQueryHandler swaps them on the reverse side), as the web app
// shows it (src/pages/novel/wiki/wiki.js relationshipRows). Links to entries since deleted (no name) are left out.
import test from "node:test";
import assert from "node:assert/strict";
import { NOVELS, call, fakeApi } from "./helpers/fake-api.mjs";

const NOVEL = NOVELS.revolution;
const ENTRY = {
  id: "e1e1e1e1-0000-4000-8000-000000000002",
  novelId: NOVEL.id,
  name: "سيف بن الحدّاد",
  section: "الشخصيات",
  shortDescription: "وريث العرش المفقود.",
  relationships: [
    { id: "r1", targetEntityId: "E1E1E1E1-0000-4000-8000-000000000003", targetEntityName: "سالم الحدّاد", label: "ابن", reverseLabel: "الأب الذي ربّاه" },
    { id: "r2", targetEntityId: "e1e1e1e1-0000-4000-8000-000000000004", targetEntityName: "المدينة البيضاء", label: "زائر", reverseLabel: null },
    { id: "r3", targetEntityId: "e1e1e1e1-0000-4000-8000-000000000005", targetEntityName: "", label: "صديق", reverseLabel: "صديق" },
    { id: "r4", targetEntityId: "e1e1e1e1-0000-4000-8000-000000000006", targetEntityName: "نوار <الساحرة>", label: "تلميذ", reverseLabel: " معلّمته & حارسته " },
  ],
  createdAt: "2026-11-01T10:00:00",
  updatedAt: "2026-11-02T10:00:00",
};

test("relationships: the other entry's name, then what it is to this one (reverseLabel), never this one's label", async () => {
  const api = fakeApi([{ ...NOVEL, wiki: [ENTRY] }]);
  try {
    const html = await (await call(`/novel/${NOVEL.id}/wikipedia/${ENTRY.id}`)).text();
    const list = html.match(/<h2>العلاقات<\/h2>\s*<ul>([\s\S]*?)<\/ul>/)?.[1] ?? "";
    const lines = [...list.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]);
    const wiki = `/novel/${NOVEL.id}/wikipedia`;
    assert.deepEqual(lines, [
      `<a href="${wiki}/e1e1e1e1-0000-4000-8000-000000000003">سالم الحدّاد</a>: الأب الذي ربّاه`,
      // One-way (no reverse label): the name alone.
      `<a href="${wiki}/e1e1e1e1-0000-4000-8000-000000000004">المدينة البيضاء</a>`,
      // Escaped, trimmed.
      `<a href="${wiki}/e1e1e1e1-0000-4000-8000-000000000006">نوار &lt;الساحرة&gt;</a>: معلّمته &amp; حارسته`,
    ]);
    assert.doesNotMatch(list, /: ابن<|: زائر<|: تلميذ</);
  } finally {
    api.restore();
  }
});
