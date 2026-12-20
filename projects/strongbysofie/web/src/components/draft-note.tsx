import { useFormDraft } from "@workspace/ui-patterns/form";

import { m } from "@/paraglide/messages";

/**
 * Inside a `Form` that keeps a draft: once the form was filled in from it,
 * says so, with "Börja om" to drop the draft and empty the form again.
 * Nothing otherwise.
 */
export function DraftNote() {
  const draft = useFormDraft();
  if (!draft.restored) {
    return null;
  }
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-2 border-current/30 px-4 py-3 text-base"
      data-draft-note=""
      role="status"
    >
      <span>{m.form_draft_restored()}</span>
      <button
        className="min-h-10 border-2 border-current/60 px-3 font-medium hover:bg-current/10"
        onClick={draft.clear}
        type="button"
      >
        {m.form_draft_start_over()}
      </button>
    </div>
  );
}
