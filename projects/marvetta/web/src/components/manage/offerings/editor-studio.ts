import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";

import type { EditorStudio } from "@/components/manage/offerings/offering-editor";

/** What the offering editor needs to know about the studio. */
export function editorStudio(
  studio: Pick<Doc<"studios">, "currency" | "defaultLocale" | "timeZone">,
): EditorStudio {
  return {
    currency: studio.currency,
    primary: studio.defaultLocale === "sv" ? "sv" : "en",
    timeZone: studio.timeZone,
  };
}
