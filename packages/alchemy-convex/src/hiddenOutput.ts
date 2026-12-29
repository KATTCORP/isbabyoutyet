import { stripVTControlCharacters } from "node:util";
import { Schema } from "effect";

/**
 * What the Convex CLI says about a failure without quoting a document. Never add
 * the reason or the path: both can hold the keys of a record.
 */
const SAFE_PARTS =
  /Schema validation failed in component "[^"]*"|^Document with ID "\w*" in table "\w*"|^✖ Failed to run function "[^"]*"|^✖ You do not have permission to perform this operation \([\w:]+\)|^Error: \[Request ID: \w+\]|^Uncaught Error: Failed to insert or update a document in table "\w+"|^Validator: .*$/gm;

/** A failure of the CLI, less what it printed: GitHub shows this repo's logs to all. */
export class HiddenOutputError extends Schema.TaggedError<HiddenOutputError>()(
  "HiddenOutputError",
  { details: Schema.Array(Schema.String), summary: Schema.String },
) {
  static of(failure: { readonly output: string; readonly summary: string }) {
    return new HiddenOutputError({
      details: stripVTControlCharacters(failure.output).match(SAFE_PARTS) ?? [],
      summary: failure.summary,
    });
  }

  override get message() {
    return [
      this.summary,
      ...this.details,
      "The rest is left out, as it can quote stored documents.",
    ].join("\n");
  }
}
