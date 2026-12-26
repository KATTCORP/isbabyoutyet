/**
 * Vitest `setupFiles` entry. jsdom's browser asks for American English, so
 * every page would render in English. Most of Sofie's visitors ask for
 * Swedish, and so does the browser in tests; one that needs another language
 * spies on `navigator.languages`.
 */
if (globalThis.window !== undefined) {
  Object.defineProperty(navigator, "languages", {
    configurable: true,
    get: () => ["sv-SE", "sv"],
  });
}
