// The few newer built-ins the app's dependencies call while rendering, for browsers a little older than the build
// target (Safari and iOS before 15.4, Chrome before 93). react-markdown (the legal and help pages) calls Object.hasOwn;
// without it those pages fail to render. Imported first by App.jsx. Our own code doesn't rely on these
// (tests/old-browsers.build.spec.js loads the app with them removed, and with Object.hasOwn impossible to add).
if (typeof Object.hasOwn !== "function") {
  try {
    Object.defineProperty(Object, "hasOwn", {
      value: (object, key) => Object.prototype.hasOwnProperty.call(object, key),
      configurable: true,
      writable: true,
    });
  } catch {
    // Not definable here: the pages that need it show their error state, the rest of the site works.
  }
}
