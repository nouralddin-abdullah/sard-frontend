// A novel's name of the longest length allowed (TITLE_MAX, src/pages/work/studio/novel-form.js) in its title tag: never
// cut, and none of our own words beside it but the site's name. The SEO worker answers the same (cloudflare-worker/tests/
// novel-and-chapter-pages.mjs). Shorter names: that file too.
import test from "node:test";
import assert from "node:assert/strict";
import { TITLE_MAX } from "../pages/work/studio/novel-form.js";
import { chapterPageTitle, novelTitle } from "./seo.js";

const NAME = "حكاية الأميرة التي عبرت صحراء الظلال السبع بحثا عن مدينة لا يذكرها أحد";

test("novelTitle: the longest name allowed stands whole, with the site's name alone", () => {
  assert.equal(NAME.length, TITLE_MAX);
  for (const status of ["Ongoing", "Completed"]) assert.equal(novelTitle({ title: NAME, status }), `${NAME} | سرد`);
  const sixty = NAME.slice(0, 60);
  assert.equal(novelTitle({ title: sixty, status: "Completed" }), `${sixty} | سرد`);
});

test("chapterPageTitle: the longest chapter's and novel's names, both whole", () => {
  const chapter = "الفصل الثالث والعشرون: حين انطفأت مصابيح المدينة وعاد الغريب إلى بيتها";
  assert.equal(chapterPageTitle({ chapter: { title: chapter }, novel: { title: NAME } }), `${chapter} - ${NAME} | سرد`);
});
