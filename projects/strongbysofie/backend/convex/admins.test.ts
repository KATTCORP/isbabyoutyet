import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { adminNotificationEmails } from "./admins";
import schema from "./schema";
import {
  modules,
  registerComponents,
  sessionIdentity,
  signUpTestUser,
  signedInUser,
} from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

test("setAdmin flips isAdmin on the account with that email", async () => {
  const t = setup();
  const signedUp = await signUpTestUser(t, {
    email: "sofie@example.com",
    headers: null,
    name: "Sofie",
  });
  const sofie = t.withIdentity(await sessionIdentity(t, signedUp));
  expect(await sofie.query(api.profile.get, {})).toMatchObject({ isAdmin: false });

  await t.mutation(internal.admins.setAdmin, { email: " Sofie@Example.com ", isAdmin: true });
  expect(await sofie.query(api.profile.get, {})).toMatchObject({ isAdmin: true });
  expect(await sofie.query(api.courses.listAll, {})).toEqual([]);

  await t.mutation(internal.admins.setAdmin, { email: "sofie@example.com", isAdmin: false });
  expect(await sofie.query(api.courses.listAll, {})).toBeNull();
});

test("setAdmin fails for an unknown email, without the address in the error or the log", async () => {
  const t = setup();
  using warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  const failure = t.mutation(internal.admins.setAdmin, {
    email: "nobody@example.com",
    isAdmin: true,
  });

  await expect(failure).rejects.toThrow("No account with that email");
  await expect(failure).rejects.not.toThrow("nobody@example.com");
  expect(warn.mock.calls).toEqual([["admins.set_admin_refused", { reason: "no_account" }]]);
});

test("each admin turns the booking notifications off and on for themselves", async () => {
  const t = setup();
  const sofie = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const webmaster = await signedInUser(t, { email: "webmaster@example.com", isAdmin: true });
  await signedInUser(t, { email: "someone@example.com", isAdmin: false });
  const recipients = () => t.run(async (ctx) => await adminNotificationEmails(ctx));

  // On by default, for admins only.
  expect(await webmaster.query(api.admins.getNotifications, {})).toEqual({
    bookingNotifications: true,
  });
  expect((await recipients()).toSorted()).toEqual(["sofie@example.com", "webmaster@example.com"]);

  await webmaster.mutation(api.admins.setNotifications, { bookingNotifications: false });
  expect(await webmaster.query(api.admins.getNotifications, {})).toEqual({
    bookingNotifications: false,
  });
  expect(await sofie.query(api.admins.getNotifications, {})).toEqual({
    bookingNotifications: true,
  });
  expect(await recipients()).toEqual(["sofie@example.com"]);

  // With every admin's off, nobody gets one.
  await sofie.mutation(api.admins.setNotifications, { bookingNotifications: false });
  expect(await recipients()).toEqual([]);

  await webmaster.mutation(api.admins.setNotifications, { bookingNotifications: true });
  expect(await recipients()).toEqual(["webmaster@example.com"]);
});

test("only admins read or change the notification setting", async () => {
  const t = setup();
  const visitor = await signedInUser(t, { email: "someone@example.com", isAdmin: false });

  expect(await t.query(api.admins.getNotifications, {})).toBeNull();
  expect(await visitor.query(api.admins.getNotifications, {})).toBeNull();
  await expect(
    t.mutation(api.admins.setNotifications, { bookingNotifications: false }),
  ).rejects.toThrow("Not authenticated");
  await expect(
    visitor.mutation(api.admins.setNotifications, { bookingNotifications: false }),
  ).rejects.toThrow("Not authorized");
});
