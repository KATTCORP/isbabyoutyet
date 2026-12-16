import type { Id, TableNames } from "@marvetta/backend/convex/_generated/dataModel";

/**
 * A Convex document id: 31–37 characters of Convex's lowercase base32
 * (digits and letters without i, l, o and u).
 */
const ID_PATTERN = /^[0-9a-hjkmnp-tv-z]{31,37}$/;

/**
 * Whether a URL segment can be a document id, so route params can be typed
 * as `Id<…>`, and a mistyped address (`/studio/clients`) is a 404 before any
 * loader sends it to the backend, whose argument validation would fail the
 * request instead. The backend still checks it is a document, and the
 * coach's.
 */
export function isConvexId<Table extends TableNames>(value: string): value is Id<Table> {
  return ID_PATTERN.test(value);
}

const ID_ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";

/**
 * A made-up id in Convex's shape, for pages that never reach the backend
 * (the marketing site's product shots) and for tests. Still readable:
 * `exampleId("kraft-studio")` is `kraftdstnd9f` padded with zeros
 * (characters outside Convex's alphabet map into it); a key longer than 32
 * keeps its first 20 characters and a hash of the whole.
 */
export function exampleId<Table extends TableNames>(key: string): Id<Table> {
  const body = [...key.toLowerCase()]
    .map((char) => (ID_ALPHABET.includes(char) ? char : ID_ALPHABET[char.charCodeAt(0) % 32]))
    .join("");
  const id = body.length <= 32 ? body.padEnd(32, "0") : body.slice(0, 20) + idHash(key);
  // Always id-shaped by construction; the guard only types it.
  return [id].find((candidate): candidate is Id<Table> => isConvexId<Table>(candidate))!;
}

/** Twelve id characters from two FNV-1a passes over `value`. */
function idHash(value: string): string {
  let out = "";
  for (const seed of [0x81_1c_9d_c5, 0x05_0c_5d_1f]) {
    let hash = seed;
    for (const char of value) {
      hash = Math.imul(hash ^ char.charCodeAt(0), 0x01_00_01_93) >>> 0;
    }
    for (let index = 0; index < 6; index += 1) {
      out += ID_ALPHABET[hash % 32];
      hash = Math.floor(hash / 32);
    }
  }
  return out;
}
