// Authors' text sometimes carries control characters (a NUL inside one novel's summary reached the home page's HTML on
// 2026-12-20). They aren't valid in HTML text, so the worker drops them wherever it writes API text (escapeHtml).
import test from "node:test";
import assert from "node:assert/strict";
import { NOVELS, call, fakeApi, novelUrl } from "./helpers/fake-api.mjs";

test("a NUL or other control character in a summary never reaches the crawler HTML", async () => {
  const { revolution } = NOVELS;
  const novel = { ...revolution, summary: `ملخص فيه\u0000 حرف\u0007 خفي\u001F وسطر\nجديد.` };
  const api = fakeApi([novel, ...Object.values(NOVELS).filter((n) => n.id !== revolution.id)]);
  try {
    for (const path of ["/", novelUrl(novel), "/genre/fantasy"]) {
      const html = await (await call(path)).text();
      assert.doesNotMatch(html, /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/, path);
    }
    const page = await (await call(novelUrl(novel))).text();
    assert.ok(page.includes("ملخص فيه حرف خفي"), "the summary's text stays, only the control characters go");
  } finally { api.restore(); }
});
