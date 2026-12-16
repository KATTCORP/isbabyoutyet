import { expect, test } from "vitest";

import { m } from "@/paraglide/messages";
import { Route } from "@/routes/admin/emails/index";

// @ts-expect-error — the head reads nothing from its match
const head: () => { meta: ReadonlyArray<{ title: string }> } = Route.options.head;

test("the email list is titled as its section", () => {
  expect(head().meta[0]?.title).toBe(`${m.admin_emails_title()} · ${m.app_name()}`);
});
