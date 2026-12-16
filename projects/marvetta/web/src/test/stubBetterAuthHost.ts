/**
 * Vitest `setupFiles` entry. Better Auth's React client registers a broadcast
 * channel, focus manager and online manager on `window` / `document` when it
 * loads, and its cleanup runs after jsdom tears down, which Vitest reports as
 * an unhandled error. Replacing them with no-ops before the package loads
 * keeps the auth client importable in tests (copied from Is Baby Out Yet?'s
 * `stubJsdomWindow.ts`). Never restored: leftover cleanup must keep hitting
 * these no-ops.
 */

class StubAuthHostManager {
  isOnline = true;

  post() {}

  setFocused() {}

  setOnline() {}

  setup() {
    return () => {};
  }

  subscribe() {
    return () => {};
  }
}

Object.assign(globalThis, {
  [Symbol.for("better-auth:broadcast-channel")]: new StubAuthHostManager(),
  [Symbol.for("better-auth:focus-manager")]: new StubAuthHostManager(),
  [Symbol.for("better-auth:online-manager")]: new StubAuthHostManager(),
});
