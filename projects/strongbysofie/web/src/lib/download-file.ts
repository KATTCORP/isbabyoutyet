/** A text file to hand the browser: its name, its type and what is in it. */
export type TextFile = {
  readonly filename: string;
  /** For example `text/csv;charset=utf-8`. */
  readonly mimeType: string;
  readonly text: string;
};

/**
 * Saves `file` from the browser, as a click on a link to a blob made on the
 * spot. Nothing is sent anywhere, and the blob's address says nothing about
 * what is in it. Call it from a click handler.
 */
export function downloadTextFile(file: TextFile) {
  const url = URL.createObjectURL(new Blob([file.text], { type: file.mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file.filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
