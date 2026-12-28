import type { BookingStatus } from "@strongbysofie/backend/src/bookings";

/** What a list of bookings was filtered on, for the name of a file made from it. */
export type ExportScope = {
  /** The course they are all of: its slug, or a deleted one's title. `null` for bookings across courses. */
  readonly course: string | null;
  /** `null` for any status. */
  readonly status: BookingStatus | null;
};

type ExportKind = "bokningar" | "kvitton";

const EXTENSIONS = { bokningar: "csv", kvitton: "zip" } as const satisfies Record<
  ExportKind,
  string
>;

/** Swedish whatever the admin's language, like the rest of the name. */
const STATUS_WORDS = {
  booked: "obetalda",
  cancelled: "avbokade",
  free: "gratis",
  paid: "betalda",
} as const satisfies Record<BookingStatus, string>;

/**
 * `bokningar-mammatraning-var-2027-betalda-3f9a1c.csv`: what the file holds,
 * the filters that were on, and a checksum of its content (`content`), so
 * the same content always gets the same name and any change another one.
 */
export async function exportFilename(
  what: ExportKind,
  opts: { content: string; scope: ExportScope },
) {
  const { course, status } = opts.scope;
  const slug = (course ?? "")
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(opts.content));
  const checksum = Array.from(new Uint8Array(digest).slice(0, 3), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const name = [what, slug, status === null ? "" : STATUS_WORDS[status], checksum]
    .filter((part) => part !== "")
    .join("-");
  return `${name}.${EXTENSIONS[what]}`;
}
