import { Suspense, use } from "react";

import { momentLabel } from "@/lib/admin-bookings";
import { compactDiagram, loadPele, markTaken } from "@/lib/machine-diagram";
import type { DiagramStep } from "@/lib/machine-diagram";
import type { Locale } from "@/paraglide/runtime";
import { m } from "@/paraglide/messages";

/** One machine of a booking, as `activity.diagrams` answers it. */
export type MachineDiagramData = {
  readonly current: string;
  readonly path: ReadonlyArray<DiagramStep & { readonly at: number }>;
  readonly source: string;
};

/** The diagram, drawn by Pele once it has loaded (`loadPele`). */
function DrawnDiagram(props: { readonly diagram: MachineDiagramData }) {
  const pele = use(loadPele());
  const source = compactDiagram(props.diagram.source, props.diagram);
  // At its own size, scrolled sideways on a narrow screen: shrunk to fit a phone, its
  // labels would be too small to read.
  const { svg } = pele.render(source, { responsive: false });
  return (
    <div
      // Decorative beside the list of steps, which says the same in words.
      aria-hidden="true"
      className="machine-diagram overflow-x-auto"
      // SAFETY: Pele's own output for a diagram the backend drew from the machine's rules; Pele escapes its text.
      dangerouslySetInnerHTML={{ __html: markTaken(svg, { path: props.diagram.path, source }) }}
    />
  );
}

/**
 * A machine's diagram with where its row is now and the transitions it
 * took, and under it the same in words: the steps, oldest first, which is
 * what a screen reader reads (the drawing is hidden from it).
 */
export function MachineDiagram(props: {
  readonly diagram: MachineDiagramData;
  readonly locale: Locale;
  readonly title: string;
}) {
  const { diagram } = props;
  return (
    <section className="space-y-3 rounded-lg border border-border p-4" data-machine-diagram="">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-xl uppercase">{props.title}</h3>
        <p className="text-sm font-semibold">{m.admin_diagram_now({ state: diagram.current })}</p>
      </div>
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">{m.admin_diagram_loading()}</p>}
      >
        <DrawnDiagram diagram={diagram} />
      </Suspense>
      <h4 className="text-sm font-semibold">{m.admin_diagram_steps()}</h4>
      {diagram.path.length === 0 ? (
        <p className="text-sm text-muted-foreground">{m.admin_diagram_no_steps()}</p>
      ) : (
        <ol className="list-decimal space-y-1 pl-5 text-sm" data-diagram-steps="">
          {diagram.path.map((step, index) => (
            <li key={`${step.at}-${index}`}>
              <span className="font-mono">{step.event}</span>: {step.from} → {step.to}{" "}
              <span className="whitespace-nowrap text-muted-foreground">
                ({momentLabel(step.at, props.locale)})
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
