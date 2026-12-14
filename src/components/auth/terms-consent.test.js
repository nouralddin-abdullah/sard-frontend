// Unit tests for src/components/auth/terms-consent.js: npm run test:unit (node --test, no dependency).
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { acceptTermsConsent, forgetTermsConsent, hasTermsConsent } from "./terms-consent.js";

const memoryStorage = () => {
  const items = new Map();
  return {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
};

const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const useStorage = (storage) =>
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

afterEach(() => {
  if (original) Object.defineProperty(globalThis, "localStorage", original);
  else delete globalThis.localStorage;
});

test("the confirmation is remembered until it is forgotten", () => {
  useStorage(memoryStorage());
  assert.equal(hasTermsConsent(), false);
  acceptTermsConsent();
  assert.equal(hasTermsConsent(), true);
  forgetTermsConsent();
  assert.equal(hasTermsConsent(), false);
});

test("a browser that refuses storage asks every time, and nothing throws", () => {
  useStorage({
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {
      throw new Error("SecurityError");
    },
  });
  assert.doesNotThrow(() => acceptTermsConsent());
  assert.equal(hasTermsConsent(), false);
  assert.doesNotThrow(() => forgetTermsConsent());
});

test("without localStorage at all (a server, an old browser)", () => {
  useStorage(undefined);
  assert.equal(hasTermsConsent(), false);
  assert.doesNotThrow(() => acceptTermsConsent());
});
