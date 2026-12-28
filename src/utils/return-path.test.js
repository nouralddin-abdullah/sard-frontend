// Unit tests for src/utils/return-path.js: npm run test:unit (node --test, no dependency).
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { peekReturnPath, rememberReturnPath, takeReturnPath } from "./return-path.js";

const memoryStorage = () => {
  const items = new Map();
  return {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
};

beforeEach(() => {
  globalThis.sessionStorage = memoryStorage();
});
afterEach(() => {
  delete globalThis.sessionStorage;
});

test("a remembered page is peeked as often as needed, then taken once", () => {
  rememberReturnPath("/settings");
  assert.equal(peekReturnPath(), "/settings");
  assert.equal(peekReturnPath(), "/settings");
  assert.equal(takeReturnPath(), "/settings");
  assert.equal(takeReturnPath(), null);
  assert.equal(peekReturnPath(), null);
});

test("only the listed pages are remembered", () => {
  rememberReturnPath("https://evil.example/");
  assert.equal(takeReturnPath(), null);
  rememberReturnPath("/delete-account");
  assert.equal(takeReturnPath(), "/delete-account");
});

test("the badges' page is remembered for a guest asked to sign in there, another member's isn't one", () => {
  rememberReturnPath("/badges");
  assert.equal(takeReturnPath(), "/badges");
  rememberReturnPath("/profile/someone/badges");
  assert.equal(takeReturnPath(), null);
});

test("the admins' badges are remembered with the view that was open, in those exact shapes only", () => {
  for (const path of ["", "?new=1", "?edit=first-ones", "?members=reader", "?members=reader&level=2&page=3", "?members=reader&taken=1"]) {
    rememberReturnPath(`/admin/badges${path}`);
    assert.equal(takeReturnPath(), `/admin/badges${path}`);
  }
  for (const path of ["?edit=", "?edit=//evil.example", "?edit=reader#x", "?edit=reader&next=/x", "/../../evil", "?members=reader&level=2&taken=1"]) {
    rememberReturnPath(`/admin/badges${path}`);
    assert.equal(takeReturnPath(), null, path);
  }
});

test("the frames' shop is remembered at the frame that was open, and the admins' page of them with its view", () => {
  for (const path of ["/frames", "/frames?frame=cat", "/frames?frame=night-moon", "/admin/frames", "/admin/frames?new=1", "/admin/frames?edit=cat"]) {
    rememberReturnPath(path);
    assert.equal(takeReturnPath(), path);
  }
  for (const path of ["/frames?frame=", "/frames?frame=//evil.example", "/frames?frame=cat&next=/x", "/framesx", "/admin/frames?members=cat"]) {
    rememberReturnPath(path);
    assert.equal(takeReturnPath(), null, path);
  }
});

test("the competition page and the studio are remembered for a guest asked to sign in there (Phase 6B)", () => {
  rememberReturnPath("/contests/im-special");
  assert.equal(takeReturnPath(), "/contests/im-special");
  rememberReturnPath("/dashboard/works");
  assert.equal(takeReturnPath(), "/dashboard/works");
  rememberReturnPath("/contests/judging-criteria");
  assert.equal(takeReturnPath(), null);
});

test("after 15 minutes it is forgotten", () => {
  globalThis.sessionStorage.setItem(
    "sard-return-path",
    JSON.stringify({ path: "/library", at: Date.now() - 16 * 60 * 1000 })
  );
  assert.equal(peekReturnPath(), null);
  assert.equal(takeReturnPath(), null);
});

test("without storage nothing throws", () => {
  globalThis.sessionStorage = {
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("SecurityError");
    },
    removeItem: () => {
      throw new Error("SecurityError");
    },
  };
  assert.doesNotThrow(() => rememberReturnPath("/settings"));
  assert.equal(peekReturnPath(), null);
  assert.equal(takeReturnPath(), null);
});

test("a novel's page in the studio is remembered, nothing else under /dashboard", () => {
  rememberReturnPath("/dashboard/works/5a000000-0000-4000-8000-000000000001/edit");
  assert.equal(takeReturnPath(), "/dashboard/works/5a000000-0000-4000-8000-000000000001/edit");
  rememberReturnPath("/dashboard/works/5a000000-0000-4000-8000-000000000001/edit/../../evil");
  assert.equal(takeReturnPath(), null);
  rememberReturnPath("/dashboard/works/not-an-id/edit");
  assert.equal(takeReturnPath(), null);
});

test("a wiki entry's editor is remembered, in that exact shape only", () => {
  const editor = "/novel/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/wikipedia/1E2F3A4B-5C6D-4E7F-8A9B-0C1D2E3F4A51/edit";
  rememberReturnPath(editor);
  assert.equal(takeReturnPath(), editor);
  for (const path of [
    "/novel/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/wikipedia/1e2f3a4b-5c6d-4e7f-8a9b-0c1d2e3f4a51",
    "/novel/3f9a2c71-8b4e-4d1a-9c6f-2e7b5a1d0c84/wikipedia/x/edit",
    "/novel/3f9a2-slug/wikipedia/1e2f3a4b-5c6d-4e7f-8a9b-0c1d2e3f4a51/edit",
    `${editor}/../../evil`,
  ]) {
    rememberReturnPath(path);
    assert.equal(takeReturnPath(), null, path);
  }
});
