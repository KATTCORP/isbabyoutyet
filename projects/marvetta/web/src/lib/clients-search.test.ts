import { expect, test } from "vitest";

import { clientsSearchSchema, serverOrder, visibleClients } from "@/lib/clients-search";
import { CUSTOMERS, customerDoc } from "@/test/studioFixtures";

const clients = [
  CUSTOMERS.sam,
  CUSTOMERS.maja,
  CUSTOMERS.johan,
  customerDoc("asa", { email: "asa@example.com", name: "Åsa Öberg" }),
];

function names(sort: Parameters<typeof visibleClients>[0]["sort"], query = "") {
  return visibleClients({ clients, query, sort }).map((client) => client.name);
}

test("the URL's search and sort fall back instead of failing", () => {
  expect(clientsSearchSchema.parse({})).toEqual({ q: "", sort: "name" });
  expect(clientsSearchSchema.parse({ q: "maja", sort: "value" })).toEqual({
    q: "maja",
    sort: "value",
  });
  expect(clientsSearchSchema.parse({ sort: "shoe-size" })).toEqual({ q: "", sort: "name" });
});

test("only the newest sort loads newest first from the server", () => {
  expect(serverOrder("newest")).toBe("newest");
  expect(serverOrder("value")).toBe("name");
  expect(serverOrder("name")).toBe("name");
});

test("every sort orders the loaded clients, ties by name", () => {
  expect(names("name")).toEqual(["Åsa Öberg", "Johan Berg", "Maja Lind", "Sam Okafor"]);
  expect(names("value")).toEqual(["Maja Lind", "Sam Okafor", "Åsa Öberg", "Johan Berg"]);
  expect(names("bookings")).toEqual(["Maja Lind", "Sam Okafor", "Åsa Öberg", "Johan Berg"]);
  expect(names("newest")[0]).toBe("Johan Berg");
  // Never visited goes last.
  expect(names("recent").at(-1)).toBe("Johan Berg");
});

test("search matches every word in the name or email, ignoring case and accents", () => {
  expect(names("name", "asa")).toEqual(["Åsa Öberg"]);
  expect(names("name", "  MAJA  lind ")).toEqual(["Maja Lind"]);
  expect(names("name", "okafor@gmail")).toEqual([]);
  expect(names("name", "sam.okafor")).toEqual(["Sam Okafor"]);
});
