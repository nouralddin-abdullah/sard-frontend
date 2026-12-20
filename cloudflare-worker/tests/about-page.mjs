// SEO S5 (P2-7): every crawler page links «عن سرد» (/about) in its footer, as the app's footer does, and /about says
// what it is: an AboutPage about the home page's Organization (the same @id and facts), the block the app writes too.
import test from "node:test";
import assert from "node:assert/strict";
import { ABOUT_PAGE_NAME, LANDING_DESCRIPTION, aboutPageJsonLd, organizationJsonLd } from "../../src/utils/seo.js";
import { NOVELS, SITE, call, fakeApi, jsonLd, novelUrl } from "./helpers/fake-api.mjs";
import { schemaProblems } from "./helpers/schema-org.mjs";

test("every crawler page's footer links /about", async () => {
  const api = fakeApi(Object.values(NOVELS));
  const { revolution } = NOVELS;
  try {
    for (const path of ["/", "/about", "/android", "/privacy", "/delete-account", "/genre/fantasy", "/profile/Writer_A",
      novelUrl(revolution), novelUrl(revolution, revolution.chapters[0].id)]) {
      const html = await (await call(path)).text();
      const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)?.[1] ?? "";
      assert.ok(footer.includes(`<a href="/about">${ABOUT_PAGE_NAME}</a>`), path);
    }
  } finally { api.restore(); }
});

test("/about is an AboutPage of the site about its Organization, as the app writes it", async () => {
  const api = fakeApi(Object.values(NOVELS));
  try {
    const blocks = jsonLd(await (await call("/about")).text());
    assert.deepEqual(blocks, [JSON.parse(JSON.stringify(aboutPageJsonLd()))]);
    const [about] = blocks;
    assert.equal(about["@type"], "AboutPage");
    assert.equal(about.url, `${SITE}/about`);
    assert.equal(about.name, "عن سرد");
    assert.equal(about.description, LANDING_DESCRIPTION);
    assert.equal(about.isPartOf["@id"], `${SITE}/#website`);
    // The home page's Organization, whole and by the same @id, without a second @context.
    const { "@context": context, ...organization } = organizationJsonLd();
    assert.equal(context, "https://schema.org");
    assert.deepEqual(about.mainEntity, JSON.parse(JSON.stringify(organization)));
    assert.deepEqual(schemaProblems(about), []);
    const home = jsonLd(await (await call("/")).text()).find((b) => b["@type"] === "Organization");
    assert.equal(about.mainEntity["@id"], home["@id"]);
  } finally { api.restore(); }
});
