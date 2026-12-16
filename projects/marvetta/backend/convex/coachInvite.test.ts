import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { createAuth } from "./auth";
import { inviteCodeMatches } from "./coachInvite";
import { components } from "./_generated/api";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { TEST_INVITE_CODE, modules, registerComponents } from "./test.setup";
import { INVALID_INVITE_CODE, INVITE_CODE_FIELD } from "../src/coachInvite";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

/** Sets `COACH_INVITE_CODE` (or unsets it) until disposed. */
function withInviteCode(code: string | undefined) {
  const previous = process.env.COACH_INVITE_CODE;
  if (code === undefined) {
    delete process.env.COACH_INVITE_CODE;
  } else {
    process.env.COACH_INVITE_CODE = code;
  }
  return makeResource({}, () => {
    if (previous === undefined) {
      delete process.env.COACH_INVITE_CODE;
    } else {
      process.env.COACH_INVITE_CODE = previous;
    }
  });
}

/** POSTs a sign-up through the HTTP router, as the web app's `/api/auth` proxy does. */
async function postSignUp(t: ReturnType<typeof setup>, body: Record<string, string>) {
  return await t.fetch("/api/auth/sign-up/email", {
    body: JSON.stringify({ name: "Sophie", password: "password123", ...body }),
    headers: { "content-type": "application/json", origin: "http://localhost:3003" },
    method: "POST",
  });
}

async function countUsers(t: ReturnType<typeof setup>) {
  const users = await t.query(components.betterAuth.adapter.findMany, {
    model: "user",
    paginationOpts: { cursor: null, numItems: 100 },
  });
  return users.page.length;
}

test("inviteCodeMatches accepts only the exact code, ignoring surrounding whitespace", async () => {
  expect(await inviteCodeMatches({ expected: "s3cret", given: "s3cret" })).toBe(true);
  expect(await inviteCodeMatches({ expected: "s3cret", given: "  s3cret\n" })).toBe(true);
  expect(await inviteCodeMatches({ expected: "s3cret", given: "s3cre" })).toBe(false);
  expect(await inviteCodeMatches({ expected: "s3cret", given: "S3CRET" })).toBe(false);
  expect(await inviteCodeMatches({ expected: "s3cret", given: "" })).toBe(false);
  expect(await inviteCodeMatches({ expected: "s3cret", given: null })).toBe(false);
});

test("inviteCodeMatches fails closed when no code is configured", async () => {
  expect(await inviteCodeMatches({ expected: undefined, given: "anything" })).toBe(false);
  expect(await inviteCodeMatches({ expected: "", given: "" })).toBe(false);
  expect(await inviteCodeMatches({ expected: "   ", given: "   " })).toBe(false);
});

test("sign-up with the invite code creates the account", async () => {
  const t = setup();

  const response = await postSignUp(t, {
    email: "sophie@example.com",
    [INVITE_CODE_FIELD]: TEST_INVITE_CODE,
  });

  expect(response.status).toBe(200);
  expect(await countUsers(t)).toBe(1);
});

test.each([
  ["without an invite code", {}],
  ["with a wrong invite code", { [INVITE_CODE_FIELD]: "wrong-code" }],
  ["with an empty invite code", { [INVITE_CODE_FIELD]: "" }],
])("sign-up %s is rejected and creates nothing", async (_name, extra) => {
  const t = setup();

  const response = await postSignUp(t, { email: "intruder@example.com", ...extra });

  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: INVALID_INVITE_CODE });
  expect(await countUsers(t)).toBe(0);
});

test("sign-up is closed while COACH_INVITE_CODE is unset", async () => {
  using _env = withInviteCode(undefined);
  const t = setup();

  const response = await postSignUp(t, {
    email: "sophie@example.com",
    [INVITE_CODE_FIELD]: TEST_INVITE_CODE,
  });

  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: INVALID_INVITE_CODE });
  expect(await countUsers(t)).toBe(0);
});

test("the server API enforces the invite code too", async () => {
  const t = setup();

  await expect(
    t.run(async (ctx) => {
      await createAuth(ctx).api.signUpEmail({
        body: { email: "api@example.com", name: "Api", password: "password123" },
      });
    }),
  ).rejects.toMatchObject({ body: { code: INVALID_INVITE_CODE } });
  expect(await countUsers(t)).toBe(0);
});

test("sign-in needs no invite code", async () => {
  const t = setup();
  await postSignUp(t, { email: "sophie@example.com", [INVITE_CODE_FIELD]: TEST_INVITE_CODE });

  const response = await t.fetch("/api/auth/sign-in/email", {
    body: JSON.stringify({ email: "sophie@example.com", password: "password123" }),
    headers: { "content-type": "application/json", origin: "http://localhost:3003" },
    method: "POST",
  });

  expect(response.status).toBe(200);
});

test("the invite code is not stored on the user", async () => {
  const t = setup();
  await postSignUp(t, { email: "sophie@example.com", [INVITE_CODE_FIELD]: TEST_INVITE_CODE });

  const users = await t.query(components.betterAuth.adapter.findMany, {
    model: "user",
    paginationOpts: { cursor: null, numItems: 1 },
  });

  expect(JSON.stringify(users.page)).not.toContain(TEST_INVITE_CODE);
});
