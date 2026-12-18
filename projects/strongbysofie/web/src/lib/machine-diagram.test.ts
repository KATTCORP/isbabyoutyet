import { expect, test } from "vitest";

import { compactDiagram, loadPele, markTaken } from "@/lib/machine-diagram";

/** A small machine as `drawStateDiagram` draws one: notes, fields, long labels. */
const SOURCE = `stateDiagram-v2
  direction LR
  state "reserved" as reserved
  reserved : notifyBy, since
  note right of reserved
Its places are held.
  end note
  state "confirmed" as confirmed
  confirmed : at
  state "cancelled" as cancelled
  [*] --> reserved : BOOK (participant) / book
  reserved --> cancelled : CANCEL (admin) / cancel
  reserved --> confirmed : CONFIRMATION_DELIVERED from bookingEmail / confirm, starts job notifyAdmins
  confirmed --> cancelled : CANCEL (admin) / cancel
  cancelled --> [*]`;

const PATH = [
  { event: "BOOK", from: "start", to: "reserved" },
  { event: "CONFIRMATION_DELIVERED", from: "reserved", to: "confirmed" },
  { event: "CANCEL", from: "confirmed", to: "cancelled" },
] as const;

test("the diagram for a screen keeps the states and events, and marks where it is and has been", () => {
  const compact = compactDiagram(SOURCE, { current: "cancelled", path: PATH });
  expect(compact).not.toContain("note right");
  expect(compact).not.toContain("Its places are held");
  expect(compact).not.toContain("notifyBy");
  expect(compact).toContain("  [*] --> reserved : BOOK\n");
  expect(compact).toContain("  reserved --> confirmed : CONFIRMATION_DELIVERED\n");
  expect(compact).toContain("  cancelled --> [*]\n");
  expect(compact).toContain("  class cancelled current");
  expect(compact).toContain("  class reserved,confirmed visited");
});

test("the transitions it took are marked, and only those: CANCEL from confirmed, not from reserved", async () => {
  const pele = await loadPele();
  const source = compactDiagram(SOURCE, { current: "cancelled", path: PATH });
  const svg = markTaken(pele.render(source).svg, { path: PATH, source });
  const taken = [...svg.matchAll(/data-id="(edge\d+)" data-taken=""/gu)].map((match) => match[1]);
  // The order of the source's transitions: BOOK, CANCEL (reserved), CONFIRMATION_DELIVERED, CANCEL (confirmed), end.
  expect(taken).toEqual(["edge0", "edge2", "edge3"]);
  expect(svg).toContain('class="pele-node pele-state current"');
  expect(svg).toContain('class="pele-node pele-state visited"');
});

test("Pele is loaded once, however many diagrams ask", async () => {
  expect(await loadPele()).toBe(await loadPele());
});

test("states the diagram doesn't have (history from before a rename) are left unmarked", async () => {
  const compact = compactDiagram(SOURCE, {
    current: "announced",
    path: [...PATH, { event: "NOTIFY_ADMINS", from: "cancelled", to: "announced" }],
  });
  expect(compact).not.toContain("announced");
  expect(compact).toContain("  class reserved,confirmed,cancelled visited");
  // Pele draws it without a node of its own for the unknown state.
  const pele = await loadPele();
  expect(pele.render(compact).svg).not.toContain("announced");
});

test("only the part it has been in is drawn: the ways out of where it went, and where they lead", () => {
  const compact = compactDiagram(SOURCE, {
    current: "reserved",
    path: [{ event: "BOOK", from: "start", to: "reserved" }],
  });
  expect(compact).toContain("  [*] --> reserved : BOOK\n");
  expect(compact).toContain("  reserved --> confirmed : CONFIRMATION_DELIVERED\n");
  expect(compact).toContain("  reserved --> cancelled : CANCEL\n");
  // Out of a state it never reached: left out.
  expect(compact).not.toContain("confirmed --> cancelled");
  expect(compact).not.toContain("cancelled --> [*]");
});
