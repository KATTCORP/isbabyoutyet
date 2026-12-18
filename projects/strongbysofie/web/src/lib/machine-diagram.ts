/**
 * A machine's diagram for the admin ("Avancerat"): the Mermaid source the
 * backend draws from the machine's rules (`drawStateDiagram`, as the README
 * shows it), made compact for a screen, rendered by Pele, with where the
 * row is now and the transitions it took marked for CSS (`styles/app.css`,
 * `.machine-diagram`). Pele is loaded the first time a diagram asks, so no
 * public page ships it.
 */

/** One step a row took, as `activity.diagrams` answers it. */
export type DiagramStep = { readonly event: string; readonly from: string; readonly to: string };

/** A transition line of a state diagram: `a --> b : EVENT …`. */
const TRANSITION = /^\s*(\[\*\]|\w+)\s*-->\s*(\[\*\]|\w+)\s*(?::\s*(\w+))?/u;

/**
 * The diagram for a screen: the states and their transitions, each labelled
 * by its event only (the README keeps the notes, fields, guards and jobs),
 * the row's current state given the class `current` and the states it went
 * through `visited`. Only the part the row has been in: the transitions out
 * of the start, of each state it visited and of where it is now, and the
 * states they lead to. The whole email machine is some 4000 by 2000 pixels
 * at a readable size; the README has it all.
 */
export function compactDiagram(
  source: string,
  opts: { readonly current: string; readonly path: ReadonlyArray<DiagramStep> },
) {
  const lines: Array<string> = [];
  let inNote = false;
  for (const line of source.split("\n")) {
    if (/^\s*note\b/u.test(line)) {
      inNote = true;
      continue;
    }
    if (inNote) {
      inNote = !/^\s*end note\s*$/u.test(line);
      continue;
    }
    // A state's fields (`reserved : notifyBy, since`) are the README's.
    if (/^\s*\w+\s*:/u.test(line)) {
      continue;
    }
    const transition = TRANSITION.exec(line);
    lines.push(
      transition
        ? `  ${transition[1]} --> ${transition[2]}${transition[3] ? ` : ${transition[3]}` : ""}`
        : line,
    );
  }
  // Only states the diagram has: a class on any other name would draw a node of its own
  // (history from before a state was renamed, or `start`).
  const declared = new Set(
    lines.flatMap((line) => /^\s*state "[^"]*" as (\w+)/u.exec(line)?.[1] ?? []),
  );
  const visited = new Set(
    opts.path.flatMap((step) => [step.from, step.to]).filter((state) => declared.has(state)),
  );
  // Where it has been and is: its transitions, and the states they reach, are drawn.
  const here = new Set(["[*]", opts.current, ...visited]);
  const kept = lines.filter((line) => {
    const transition = TRANSITION.exec(line);
    return transition === null || here.has(transition[1] ?? "");
  });
  const reached = new Set(
    kept.flatMap((line) => {
      const transition = TRANSITION.exec(line);
      return transition ? [transition[1], transition[2]] : [];
    }),
  );
  visited.delete(opts.current);
  return [
    ...kept.filter((line) => {
      const state = /^\s*state "[^"]*" as (\w+)/u.exec(line)?.[1];
      return state === undefined || reached.has(state);
    }),
    "  classDef current font-weight:bold",
    "  classDef visited font-style:normal",
    ...(declared.has(opts.current) ? [`  class ${opts.current} current`] : []),
    ...(visited.size > 0 ? [`  class ${[...visited].join(",")} visited`] : []),
  ].join("\n");
}

/**
 * The SVG with the transitions the row took marked `data-taken`: Pele
 * draws a state diagram's transitions in the order of its source, so the
 * n-th `pele-transition` is the n-th `-->` line.
 */
export function markTaken(
  svg: string,
  opts: { readonly path: ReadonlyArray<DiagramStep>; readonly source: string },
) {
  const transitions = opts.source.split("\n").flatMap((line) => {
    const found = TRANSITION.exec(line);
    return found
      ? [
          {
            event: found[3] ?? "",
            from: found[1] === "[*]" ? "start" : found[1],
            to: found[2],
          },
        ]
      : [];
  });
  const edgeIds = [...svg.matchAll(/class="pele-edge pele-transition" data-id="([^"]+)"/gu)].map(
    (match) => match[1],
  );
  const taken = new Set(
    transitions.flatMap((transition, index) =>
      opts.path.some(
        (step) =>
          step.event === transition.event &&
          step.from === transition.from &&
          step.to === transition.to,
      )
        ? [edgeIds[index]]
        : [],
    ),
  );
  return svg.replaceAll(/class="pele-edge pele-transition" data-id="[^"]+"/gu, (attributes) => {
    const id = /data-id="([^"]+)"/u.exec(attributes)?.[1] ?? "";
    return taken.has(id) ? `${attributes} data-taken=""` : attributes;
  });
}

/** Pele's core with only the state diagram registered: the one type the admin draws. */
type Pele = typeof import("pele/core");

let pele: Promise<Pele> | null = null;

/**
 * Pele, loaded once, the first time a diagram asks: its core and the state
 * diagram only, not every diagram type. The same promise every time, as
 * React's `use` needs.
 */
export function loadPele() {
  if (pele === null) {
    const loading = Promise.all([import("pele/core"), import("pele/diagrams/state")]).then(
      ([core, state]) => {
        core.register(state.default);
        return core;
      },
    );
    // React's `use` reads a settled promise's `status` and `value`: once Pele has
    // loaded, every later diagram draws at once, with no "Ritar…" in between.
    void loading.then((value) => Object.assign(loading, { status: "fulfilled", value }));
    pele = loading;
  }
  return pele;
}
