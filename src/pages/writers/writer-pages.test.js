// Unit tests for the writer pages (/authorsbenefits, /earnings): npm run test:unit (node --test, no dependency).
import { test } from "node:test";
import assert from "node:assert/strict";

// utils/return-path keeps the path in sessionStorage: a plain in-memory one for node.
const store = new Map();
globalThis.sessionStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

const { WRITER_LOGIN_PATH, WRITER_START_PATH, writerCtaTarget } = await import("./writer-cta.js");
const { faqJsonLd } = await import("./faq.js");
const { rememberReturnPath, takeReturnPath } = await import("../../utils/return-path.js");
const { PAYOUT_RULES } = await import("../../constants/payout-rules.js");
const { EXAMPLE, withdrawal, workedExample } = await import("../earnings/worked-example.js");
const authors = await import("../../content/authors-benefits-page.js");
const earnings = await import("../../content/earnings-page.js");

test("«ابدأ الكتابة الآن» opens the studio for a member, and while a stored token is being checked", () => {
  assert.equal(WRITER_START_PATH, "/dashboard/works");
  assert.deepEqual(writerCtaTarget({ hasToken: true, member: true }), { href: "/dashboard/works", returnTo: null, guest: false });
  assert.deepEqual(writerCtaTarget({ hasToken: true, loading: true }), { href: "/dashboard/works", returnTo: null, guest: false });
});

test("a guest signs up and comes back to the studio; an expired token counts as a guest", () => {
  const guest = { href: "/register", returnTo: "/dashboard/works", guest: true };
  assert.deepEqual(writerCtaTarget(), guest);
  assert.deepEqual(writerCtaTarget({ hasToken: false, loading: false }), guest);
  assert.deepEqual(writerCtaTarget({ hasToken: true, member: false, loading: false }), guest);
  assert.equal(WRITER_LOGIN_PATH, "/login");
});

test("the studio is a return path sign-up and sign-in follow, once", () => {
  rememberReturnPath(WRITER_START_PATH);
  assert.equal(takeReturnPath(), "/dashboard/works");
  assert.equal(takeReturnPath(), null);
  rememberReturnPath("/dashboard/works/123/edit");
  assert.equal(takeReturnPath(), null);
});

test("each page's FAQPage JSON-LD is its visible FAQ, word for word and in order", () => {
  for (const faq of [authors.FAQ, earnings.FAQ]) {
    const ld = faqJsonLd(faq);
    assert.equal(ld["@context"], "https://schema.org");
    assert.equal(ld["@type"], "FAQPage");
    assert.deepEqual(
      ld.mainEntity.map((entry) => [entry["@type"], entry.name, entry.acceptedAnswer["@type"], entry.acceptedAnswer.text]),
      faq.map(({ question, answer }) => ["Question", question, "Answer", answer])
    );
    for (const { question, answer } of faq) {
      assert.equal(typeof answer, "string", question);
      assert.ok(question.endsWith("؟"), question);
    }
    assert.equal(new Set(faq.map((item) => item.question)).size, faq.length, "no question twice");
  }
});

test("the worked example follows the rules: everything reaches the wallet, 10 points a pound, 10% off", () => {
  assert.deepEqual(EXAMPLE, { subscribers: 8, price: 200, gifts: 400 });
  assert.deepEqual(workedExample(), {
    subscribers: 8,
    price: 200,
    gifts: 400,
    subscriptions: 1600,
    total: 2000,
    pounds: 200,
    deduction: 20,
    net: 180,
  });
  assert.throws(() => workedExample({ subscribers: 1, price: 50, gifts: 0 }), RangeError);
  assert.throws(() => workedExample({ subscribers: 1, price: 2500, gifts: 0 }), RangeError);
});

test("the withdrawal arithmetic matches the payout rules the pages print", () => {
  const minimum = withdrawal(1000);
  assert.deepEqual(minimum, { pounds: 100, deduction: 10, net: 90 });
  assert.ok(PAYOUT_RULES.some((rule) => rule.includes(`${minimum.net} جنيهًا عن كل 1000 نقطة`)));
  const answer = earnings.FAQ.find((item) => item.question === "كم تساوي النقاط عند السحب؟").answer;
  assert.ok(answer.includes(`${minimum.net} جنيهًا عن كل 1000 نقطة`));
});

test("the descriptions keep the pages' searches and the owner's claim, at a length search results show", () => {
  assert.ok(authors.META.description.includes("400,000 كاتب عربي"));
  assert.ok(authors.META.title.includes("مميزات الكتّاب"));
  assert.ok(earnings.META.title.includes("الربح من كتابة الروايات"));
  assert.ok(earnings.META.description.startsWith(earnings.HERO.title));
  for (const meta of [authors.META, earnings.META]) {
    assert.ok(meta.title.length <= 65, meta.title);
    assert.ok(meta.description.length <= 160, meta.description);
  }
});
