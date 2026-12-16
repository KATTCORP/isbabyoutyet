import type { Doc } from "@marvetta/backend/convex/_generated/dataModel";

import type { EditorStudio } from "@/components/manage/offerings/offering-editor";
import { contentSides } from "@/lib/studio-languages";

/** What the offering editor needs to know about the studio. */
export function editorStudio(
  studio: Pick<Doc<"studios">, "currency" | "defaultLocale" | "languages" | "timeZone">,
): EditorStudio {
  return {
    currency: studio.currency,
    sides: contentSides(studio),
    timeZone: studio.timeZone,
  };
}
