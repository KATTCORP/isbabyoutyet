# session

`@workspace/ui-patterns/session`, part of [`ui-patterns`](../../README.md):
a store shaped like `sessionStorage` (`getItem`, `setItem`, `removeItem`,
plus `keys()`), kept in cookies so a server render can read it too. Form
drafts use it ([`form-draft`](../form-draft/README.md)); nothing else does
yet.

TanStack Start 1.170 has no isomorphic cookie or session store:
`@tanstack/react-start/server` has request-scoped `getCookie` / `setCookie`
(server only), and `useSession` (server only, sealed, so the browser could
not write it) was removed before 1.0. So this one is built on Start's
`createIsomorphicFn`:

| Export                                | What                                                                                                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `session`                             | The side it runs on: the request's `Cookie` header on the server (read-only), `document.cookie` in the browser                                                                        |
| `documentSession`                     | The browser's side, for code that only runs there (`clearFormDrafts`, jsdom tests: Vitest has no Start compiler, and the uncompiled `createIsomorphicFn` always runs the server side) |
| `createCookieSession(jar)`            | The seam: a store over any `CookieJar` (`{ read, write, secure }`)                                                                                                                    |
| `MAX_COOKIE_BYTES`, `MAX_TOTAL_BYTES` | 4000 bytes per cookie (name and value encoded), 8000 for every cookie the browser can see                                                                                             |

- **Cookies:** session cookies (no `Expires`), `Path=/`, `SameSite=Lax`,
  `Secure` over HTTPS (not on `http://localhost`, where the browser would
  drop it). Never `HttpOnly`: the browser writes them.
- **Encoding:** names `encodeURIComponent`ed (`form-draft:booking:1` is
  `form-draft%3Abooking%3A1`), values UTF-8 then base64url: 12–21 % smaller
  than `encodeURIComponent` for the drafts measured.
- **Too big:** `setItem` throws a `QuotaExceededError`, as a full
  `sessionStorage` does, and sets nothing.
- **The server only reads.** It never sends `Set-Cookie`, so it can't
  overwrite a write the browser made after the request left, and a
  streamed response never needs headers after it started.

Lives here, not in `@workspace/runtime` (which has no dependencies and no
Start), because its one user is `form-draft` and it needs Start's
compiler, which every app that uses `ui-patterns/form` already runs.

## Source files

- `session.ts` — the store, both jars, the isomorphic `session`
- `session.test.ts` — the store over a fake jar (attributes, limits, a
  read-only server side), over `document.cookie`, and `session` inside a
  real Start request scope (`createServerEntry`)
