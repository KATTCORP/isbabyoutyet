// @vitest-environment jsdom
import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { fireEvent, screen, within } from "@testing-library/react";
import { ConvexError } from "convex/values";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";

import { ApiKeysView, claudeCodeCommand } from "@/components/admin/api-keys-view";
import type {
  ApiCall,
  ApiKey,
  ApiKeyActions,
  CreatedApiKey,
} from "@/components/admin/api-keys-view";
import { m } from "@/paraglide/messages";
import { courseId } from "@/test/adminFixtures";
import { renderWithRouter } from "@/test/renderWithRouter";

const NOW = Date.parse("2026-12-16T10:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const ENDPOINT = "https://strongbysofie.se/api/mcp";
const TOKEN = "sbs_mcp_q7Jc0mVb3xZk_9-PfL2aWnE5sYtRu8Hd1GiOoKjMlNv";

function keyId(id: string): Id<"mcpTokens"> {
  // SAFETY: a Convex id is a string with a type-level brand; these never leave the tests.
  return id as Id<"mcpTokens">;
}

function callId(id: string): Id<"mcpAuditLog"> {
  // SAFETY: as `keyId`.
  return id as Id<"mcpAuditLog">;
}

function apiKey(overrides: Partial<ApiKey>): ApiKey {
  return {
    createdAt: NOW - 10 * DAY,
    expiresAt: NOW + 80 * DAY,
    id: keyId("key-1"),
    lastUsedAt: null,
    name: "Claude på min dator",
    prefix: "sbs_mcp_q7Jc",
    revokedAt: null,
    ...overrides,
  };
}

function actions(overrides: Partial<ApiKeyActions>): ApiKeyActions & {
  onCreate: ReturnType<typeof vi.fn<ApiKeyActions["onCreate"]>>;
  onRevoke: ReturnType<typeof vi.fn<ApiKeyActions["onRevoke"]>>;
} {
  const created: CreatedApiKey = {
    expiresAt: NOW + 90 * DAY,
    id: keyId("key-new"),
    prefix: TOKEN.slice(0, 12),
    token: TOKEN,
  };
  return {
    onCreate: vi.fn<ApiKeyActions["onCreate"]>(overrides.onCreate ?? (async () => created)),
    onRevoke: vi.fn<ApiKeyActions["onRevoke"]>(overrides.onRevoke ?? (async () => {})),
  };
}

async function renderView(opts: {
  actions: ApiKeyActions;
  calls: ReadonlyArray<ApiCall>;
  connectGuide: boolean;
  keys: ReadonlyArray<ApiKey>;
}) {
  return await renderWithRouter(
    <ApiKeysView
      actions={opts.actions}
      calls={opts.calls}
      connectGuide={opts.connectGuide}
      endpoint={ENDPOINT}
      keys={opts.keys}
      locale="sv"
      now={NOW}
    />,
  );
}

function create(name: string) {
  fireEvent.change(screen.getByLabelText(m.admin_api_name()), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: new RegExp(m.admin_api_create()) }));
}

test("a new key is shown once, with the command that connects Claude Code, until it is put away", async () => {
  const keyActions = actions({});
  using _view = await renderView({ actions: keyActions, calls: [], connectGuide: false, keys: [] });
  expect(document.querySelector("[data-revealed-key]")).toBeNull();
  expect(screen.getByText(m.admin_api_tokens_empty_title())).toBeTruthy();

  fireEvent.change(screen.getByLabelText(m.admin_api_lifetime()), { target: { value: "365" } });
  create("  Claude  ");

  await vi.waitFor(() => {
    expect(document.querySelector("[data-revealed-key]")).not.toBeNull();
  });
  expect(keyActions.onCreate).toHaveBeenCalledWith({ lifetimeDays: 365, name: "Claude" });
  const revealed = within(
    document.querySelector<HTMLElement>("[data-revealed-key]") ?? document.body,
  );
  expect(revealed.getByLabelText<HTMLInputElement>(m.admin_api_new_token_label()).value).toBe(
    TOKEN,
  );
  expect(revealed.getByText(claudeCodeCommand({ endpoint: ENDPOINT, token: TOKEN }))).toBeTruthy();
  expect(claudeCodeCommand({ endpoint: ENDPOINT, token: TOKEN })).toBe(
    `claude mcp add --transport http strongbysofie ${ENDPOINT} --header "Authorization: Bearer ${TOKEN}"`,
  );
  // The form is ready for another key.
  expect(screen.getByLabelText<HTMLInputElement>(m.admin_api_name()).value).toBe("");

  fireEvent.click(screen.getByRole("button", { name: m.admin_api_done() }));
  await vi.waitFor(() => {
    expect(document.querySelector("[data-revealed-key]")).toBeNull();
  });
  expect(document.body.textContent).not.toContain(TOKEN);
});

test("the key can be copied", async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  using copied = vi.spyOn(toast, "success").mockImplementation(() => "");
  using failed = vi.spyOn(toast, "error").mockImplementation(() => "");
  using _view = await renderView({
    actions: actions({}),
    calls: [],
    connectGuide: false,
    keys: [],
  });
  const restore: Disposable = {
    [Symbol.dispose]: () => {
      vi.unstubAllGlobals();
    },
  };
  using _restore = restore;
  create("Claude");
  await vi.waitFor(() => {
    expect(screen.getByRole("button", { name: m.admin_api_copy() })).toBeTruthy();
  });

  fireEvent.click(screen.getByRole("button", { name: m.admin_api_copy() }));
  await vi.waitFor(() => {
    expect(copied).toHaveBeenCalledWith(m.admin_api_copied());
  });
  expect(writeText).toHaveBeenCalledWith(TOKEN);

  writeText.mockRejectedValueOnce(new Error("denied"));
  fireEvent.click(screen.getByRole("button", { name: m.admin_api_copy() }));
  await vi.waitFor(() => {
    expect(failed).toHaveBeenCalledWith(m.admin_api_copy_failed());
  });
});

test("a key needs a name; what the backend refuses is said where it belongs", async () => {
  const tooMany = actions({
    onCreate: async () => {
      throw new ConvexError({ code: "TOKEN_REJECTED", problem: "TOO_MANY_TOKENS" });
    },
  });
  using _view = await renderView({ actions: tooMany, calls: [], connectGuide: false, keys: [] });

  create("   ");
  await vi.waitFor(() => {
    expect(screen.getByText(m.admin_api_name_invalid())).toBeTruthy();
  });
  expect(tooMany.onCreate).not.toHaveBeenCalled();

  create("Claude");
  await vi.waitFor(() => {
    expect(screen.getByRole("alert").textContent).toBe(m.admin_api_too_many());
  });
  expect(document.querySelector("[data-revealed-key]")).toBeNull();
});

test("a name the backend refuses lands on the name, and any other failure says so", async () => {
  const errors = [
    new ConvexError({ code: "TOKEN_REJECTED", problem: "NAME_INVALID" }),
    new Error("offline"),
  ];
  const failing = actions({
    onCreate: async () => {
      throw errors.shift() ?? new Error("done");
    },
  });
  using _view = await renderView({ actions: failing, calls: [], connectGuide: false, keys: [] });

  create("Claude");
  await vi.waitFor(() => {
    expect(screen.getByLabelText(m.admin_api_name()).getAttribute("aria-invalid")).toBe("true");
  });
  create("Claude");
  await vi.waitFor(() => {
    expect(screen.getByRole("alert").textContent).toBe(m.admin_api_create_failed());
  });
});

test("each key shows its name, its start, when it was used and when it stops, and only active ones can be revoked", async () => {
  const keyActions = actions({});
  using revoked = vi.spyOn(toast, "success").mockImplementation(() => "");
  const keys = [
    apiKey({ lastUsedAt: NOW - DAY }),
    apiKey({ expiresAt: null, id: keyId("key-2"), name: "Forever", prefix: "sbs_mcp_aaaa" }),
    apiKey({ id: keyId("key-3"), name: "Old", prefix: "sbs_mcp_bbbb", revokedAt: NOW - 2 * DAY }),
    apiKey({ expiresAt: NOW - DAY, id: keyId("key-4"), name: "Gone", prefix: "sbs_mcp_cccc" }),
  ];
  using _view = await renderView({ actions: keyActions, calls: [], connectGuide: false, keys });

  const item = (prefix: string) =>
    within(document.querySelector<HTMLElement>(`[data-api-key="${prefix}"]`) ?? document.body);
  expect(item("sbs_mcp_q7Jc").getByText(m.admin_api_state_active())).toBeTruthy();
  expect(item("sbs_mcp_q7Jc").getByText("sbs_mcp_q7Jc…")).toBeTruthy();
  expect(item("sbs_mcp_q7Jc").queryByText(new RegExp(m.admin_api_never_used()))).toBeNull();
  expect(item("sbs_mcp_aaaa").getByText(new RegExp(m.admin_api_never_expires()))).toBeTruthy();
  expect(item("sbs_mcp_aaaa").getByText(new RegExp(m.admin_api_never_used()))).toBeTruthy();
  expect(item("sbs_mcp_bbbb").getByText(m.admin_api_state_revoked())).toBeTruthy();
  expect(item("sbs_mcp_cccc").getByText(m.admin_api_state_expired())).toBeTruthy();
  expect(screen.getAllByRole("button", { name: m.admin_api_revoke() })).toHaveLength(2);

  fireEvent.click(item("sbs_mcp_q7Jc").getByRole("button", { name: m.admin_api_revoke() }));
  fireEvent.click(await screen.findByRole("button", { name: m.admin_api_revoke_confirm() }));

  await vi.waitFor(() => {
    expect(keyActions.onRevoke).toHaveBeenCalledWith("key-1");
  });
  await vi.waitFor(() => {
    expect(revoked).toHaveBeenCalledWith(m.admin_api_revoked());
  });
});

test("a revoke that fails says so", async () => {
  const failing = actions({
    onRevoke: async () => {
      throw new Error("offline");
    },
  });
  using failed = vi.spyOn(toast, "error").mockImplementation(() => "");
  using _view = await renderView({
    actions: failing,
    calls: [],
    connectGuide: false,
    keys: [apiKey({})],
  });

  fireEvent.click(screen.getByRole("button", { name: m.admin_api_revoke() }));
  fireEvent.click(await screen.findByRole("button", { name: m.admin_api_revoke_confirm() }));

  await vi.waitFor(() => {
    expect(failed).toHaveBeenCalledWith(m.admin_api_revoke_failed());
  });
});

test("the latest API calls name their tool, how they ended, their key and their courses", async () => {
  const calls: Array<ApiCall> = [
    {
      at: NOW - 1000,
      courseCount: 7,
      courses: [
        { id: courseId("c1"), title: "Mammaträning höst" },
        { id: courseId("c2"), title: null },
      ],
      id: callId("call-1"),
      outcome: "ok",
      problems: [],
      token: { name: "Claude", prefix: "sbs_mcp_q7Jc" },
      tool: "create_courses",
    },
    {
      at: NOW - 2000,
      courseCount: 0,
      courses: [],
      id: callId("call-2"),
      outcome: "rejected",
      problems: ["PRICES_EMPTY", "WEEKS_INVALID"],
      token: { name: "Claude", prefix: "sbs_mcp_q7Jc" },
      tool: "update_course",
    },
  ];
  using _view = await renderView({ actions: actions({}), calls, connectGuide: false, keys: [] });

  const created = within(
    document.querySelector<HTMLElement>('[data-api-call="create_courses"]') ?? document.body,
  );
  expect(created.getByText(m.admin_api_call_outcome_ok())).toBeTruthy();
  expect(created.getByText(m.admin_api_call_token({ name: "Claude" }))).toBeTruthy();
  expect(created.getByRole("link", { name: "Mammaträning höst" }).getAttribute("href")).toBe(
    "/admin/courses/c1",
  );
  expect(created.getByText(m.admin_api_call_deleted_course())).toBeTruthy();
  expect(created.getByText(m.admin_api_call_more_courses({ count: 5 }))).toBeTruthy();
  const refused = within(
    document.querySelector<HTMLElement>('[data-api-call="update_course"]') ?? document.body,
  );
  expect(refused.getByText(m.admin_api_call_outcome_rejected())).toBeTruthy();
  expect(refused.getByText("PRICES_EMPTY, WEEKS_INVALID")).toBeTruthy();
});

test("with no calls yet it says so; on previews it shows how to connect to this deployment", async () => {
  using _view = await renderView({ actions: actions({}), calls: [], connectGuide: true, keys: [] });

  expect(screen.getByText(m.admin_api_calls_empty())).toBeTruthy();
  const guide = document.querySelector("[data-connect-guide]");
  expect(guide?.textContent).toContain(
    claudeCodeCommand({ endpoint: ENDPOINT, token: m.admin_api_connect_placeholder() }),
  );
});

test("production shows the address but no connection guide", async () => {
  using _view = await renderView({
    actions: actions({}),
    calls: [],
    connectGuide: false,
    keys: [],
  });

  expect(document.querySelector("[data-connect-guide]")).toBeNull();
  expect(screen.getByText(ENDPOINT)).toBeTruthy();
});
