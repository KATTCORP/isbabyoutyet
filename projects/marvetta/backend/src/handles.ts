/**
 * Studio addresses: `marvetta.com/{handle}` once a coach has claimed a name,
 * and `marvetta.com/c-xxxxxx` (the placeholder id) from the day the studio is
 * made. Pure rules shared by the backend and the web app's route tests.
 */

/**
 * Words that can never be a handle: they are app routes, or could pass for
 * Marvetta itself. The web app's route tree must keep every top-level route
 * in this list (it has a test for that), files like `robots.txt` included,
 * even though a handle can't contain a dot.
 */
export const RESERVED_HANDLES = [
  "about",
  "admin",
  "api",
  "app",
  "auth",
  "blog",
  "cal",
  "contact",
  "demo",
  "early-access",
  "faq",
  "features",
  "help",
  "invite",
  "login",
  "manage",
  "marvetta",
  "me",
  "pricing",
  "privacy",
  "robots.txt",
  "settings",
  "signup",
  "sitemap.xml",
  "stripe",
  "studio",
  "swish",
  "terms",
] as const;

export const HANDLE_MIN_LENGTH = 3;
export const HANDLE_MAX_LENGTH = 30;

/** Placeholder ids start with this, so no handle may. */
export const PLACEHOLDER_PREFIX = "c-";

/** Lowercase letters and digits without look-alikes (0/o, 1/l/i). */
export const PLACEHOLDER_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
export const PLACEHOLDER_LENGTH = 6;

export type HandleProblem = "length" | "characters" | "hyphens" | "placeholder" | "reserved";

export type HandleCheck = { handle: string; ok: true } | { ok: false; problem: HandleProblem };

const RESERVED: ReadonlySet<string> = new Set(RESERVED_HANDLES);

export function isReservedHandle(handle: string): boolean {
  return RESERVED.has(handle);
}

/** Normalizes what a coach typed (case, spaces around it) and checks the rules. */
export function checkHandle(input: string): HandleCheck {
  const handle = input.trim().toLowerCase();
  if (handle.length < HANDLE_MIN_LENGTH || handle.length > HANDLE_MAX_LENGTH) {
    return { ok: false, problem: "length" };
  }
  if (!/^[a-z0-9-]+$/.test(handle)) {
    return { ok: false, problem: "characters" };
  }
  if (handle.startsWith("-") || handle.endsWith("-") || handle.includes("--")) {
    return { ok: false, problem: "hyphens" };
  }
  if (handle.startsWith(PLACEHOLDER_PREFIX)) {
    return { ok: false, problem: "placeholder" };
  }
  if (isReservedHandle(handle)) {
    return { ok: false, problem: "reserved" };
  }
  return { handle, ok: true };
}

export function isPlaceholderId(slug: string): boolean {
  return new RegExp(`^${PLACEHOLDER_PREFIX}[${PLACEHOLDER_ALPHABET}]{${PLACEHOLDER_LENGTH}}$`).test(
    slug,
  );
}

/** A placeholder id from `random` (a `Math.random`-like source in [0, 1)). */
export function generatePlaceholderId(random: () => number): string {
  let id = PLACEHOLDER_PREFIX;
  for (let index = 0; index < PLACEHOLDER_LENGTH; index++) {
    id += PLACEHOLDER_ALPHABET[Math.floor(random() * PLACEHOLDER_ALPHABET.length)];
  }
  return id;
}

/**
 * A handle suggestion from a studio name: Swedish and other accented letters
 * folded to ASCII ("Åsa Öberg" → "asa-oberg"), everything else to hyphens,
 * cut to the maximum length. May still be reserved or taken; the caller
 * checks.
 */
export function slugifyHandle(name: string): string {
  return name
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll("ø", "o")
    .replaceAll("æ", "ae")
    .replaceAll("ß", "ss")
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, HANDLE_MAX_LENGTH)
    .replace(/-+$/, "");
}
