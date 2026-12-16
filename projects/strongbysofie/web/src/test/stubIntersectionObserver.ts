/**
 * Vitest `setupFiles` entry. jsdom has no `IntersectionObserver`, and every
 * design with one of Sofie's clips watches it with one (`playWhenVisible`).
 * This one never reports anything, so in tests a clip just never comes into
 * view. Tests that need it to are free to `vi.stubGlobal` their own.
 */
class NeverIntersects {
  disconnect() {}

  observe() {}

  takeRecords() {
    return [];
  }

  unobserve() {}
}

if (!("IntersectionObserver" in globalThis)) {
  Object.assign(globalThis, { IntersectionObserver: NeverIntersects });
}
