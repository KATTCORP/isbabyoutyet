/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as authConvexToken from "../authConvexToken.js";
import type * as authEmail from "../authEmail.js";
import type * as authIdentity from "../authIdentity.js";
import type * as coachInvite from "../coachInvite.js";
import type * as emailSender from "../emailSender.js";
import type * as http from "../http.js";
import type * as i18n from "../i18n.js";
import type * as profile from "../profile.js";
import type * as profileBootstrap from "../profileBootstrap.js";
import type * as seed from "../seed.js";
import type * as waitlist from "../waitlist.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  authConvexToken: typeof authConvexToken;
  authEmail: typeof authEmail;
  authIdentity: typeof authIdentity;
  coachInvite: typeof coachInvite;
  emailSender: typeof emailSender;
  http: typeof http;
  i18n: typeof i18n;
  profile: typeof profile;
  profileBootstrap: typeof profileBootstrap;
  seed: typeof seed;
  waitlist: typeof waitlist;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
};
