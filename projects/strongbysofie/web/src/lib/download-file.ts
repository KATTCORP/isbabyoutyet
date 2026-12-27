/**
 * Saves files from the browser, and owns the external thing that takes: a
 * blob URL, alive until the browser has read the file behind it.
 */

/** A text file to hand the browser: its name, its type and what is in it. */
export type TextFile = {
  readonly filename: string;
  /** For example `text/csv;charset=utf-8`. */
  readonly mimeType: string;
  readonly text: string;
};

/** Any file, as a blob that carries its own type. */
export type BlobFile = { readonly blob: Blob; readonly filename: string };

/**
 * How long a blob's address stays alive after the click. Safari on an iPhone
 * asks "Do you want to download…?" first and reads the blob only once that
 * is answered; let go of at once, the download fails.
 */
const BLOB_URL_LIFETIME_MS = 60_000;

/**
 * Saves `file` from the browser, as a click on a link to it. Nothing is sent
 * anywhere, and the blob's address says nothing about what is in it. Works
 * after an `await` too.
 */
export function downloadBlob(file: BlobFile) {
  const url = URL.createObjectURL(file.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, BLOB_URL_LIFETIME_MS);
}

/** {@link downloadBlob} for a text file made on the spot. */
export function downloadTextFile(file: TextFile) {
  downloadBlob({
    blob: new Blob([file.text], { type: file.mimeType }),
    filename: file.filename,
  });
}
