import { m } from "@/paraglide/messages";

/**
 * "🧪 Fyll i testdata": a tester's tool, drawn to look like one and not
 * like part of the page. It only ever renders where `hasDemoLogin` is on
 * (local dev and previews); the form it sits in decides that, and what a
 * press fills in. It never submits anything.
 */
export function TestDataButton(props: { hint: string; onFill: () => void }) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-dashed border-current/40 px-3 py-2 text-sm"
      data-test-data=""
    >
      <button
        className="min-h-9 rounded-md border border-current/50 px-3 font-medium hover:bg-current/10"
        onClick={props.onFill}
        type="button"
      >
        {m.test_data_fill()}
      </button>
      <span className="opacity-75">{props.hint}</span>
    </div>
  );
}
