/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activity from "../activity.js";
import type * as adminAccess from "../adminAccess.js";
import type * as admins from "../admins.js";
import type * as auth from "../auth.js";
import type * as authConvexToken from "../authConvexToken.js";
import type * as authEmail from "../authEmail.js";
import type * as authIdentity from "../authIdentity.js";
import type * as bookingEmail from "../bookingEmail.js";
import type * as bookingEmailMachine from "../bookingEmailMachine.js";
import type * as bookingEmailValidators from "../bookingEmailValidators.js";
import type * as bookingMachine from "../bookingMachine.js";
import type * as bookingValidators from "../bookingValidators.js";
import type * as bookings from "../bookings.js";
import type * as calendarFeed from "../calendarFeed.js";
import type * as cdnPurge from "../cdnPurge.js";
import type * as courseSlugs from "../courseSlugs.js";
import type * as courseSpots from "../courseSpots.js";
import type * as courseValidators from "../courseValidators.js";
import type * as courses from "../courses.js";
import type * as crons from "../crons.js";
import type * as demoReset from "../demoReset.js";
import type * as emailDeliveries from "../emailDeliveries.js";
import type * as emailPreview from "../emailPreview.js";
import type * as emailSender from "../emailSender.js";
import type * as fakeEmailSender from "../fakeEmailSender.js";
import type * as http from "../http.js";
import type * as i18n from "../i18n.js";
import type * as machines from "../machines.js";
import type * as mcp from "../mcp.js";
import type * as mcpTokens from "../mcpTokens.js";
import type * as mcpValidators from "../mcpValidators.js";
import type * as migrations from "../migrations.js";
import type * as personalData from "../personalData.js";
import type * as profile from "../profile.js";
import type * as profileBootstrap from "../profileBootstrap.js";
import type * as resendComponent from "../resendComponent.js";
import type * as resendWebhook from "../resendWebhook.js";
import type * as seed from "../seed.js";
import type * as settings from "../settings.js";
import type * as swish from "../swish.js";
import type * as swishNode from "../swishNode.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  activity: typeof activity;
  adminAccess: typeof adminAccess;
  admins: typeof admins;
  auth: typeof auth;
  authConvexToken: typeof authConvexToken;
  authEmail: typeof authEmail;
  authIdentity: typeof authIdentity;
  bookingEmail: typeof bookingEmail;
  bookingEmailMachine: typeof bookingEmailMachine;
  bookingEmailValidators: typeof bookingEmailValidators;
  bookingMachine: typeof bookingMachine;
  bookingValidators: typeof bookingValidators;
  bookings: typeof bookings;
  calendarFeed: typeof calendarFeed;
  cdnPurge: typeof cdnPurge;
  courseSlugs: typeof courseSlugs;
  courseSpots: typeof courseSpots;
  courseValidators: typeof courseValidators;
  courses: typeof courses;
  crons: typeof crons;
  demoReset: typeof demoReset;
  emailDeliveries: typeof emailDeliveries;
  emailPreview: typeof emailPreview;
  emailSender: typeof emailSender;
  fakeEmailSender: typeof fakeEmailSender;
  http: typeof http;
  i18n: typeof i18n;
  machines: typeof machines;
  mcp: typeof mcp;
  mcpTokens: typeof mcpTokens;
  mcpValidators: typeof mcpValidators;
  migrations: typeof migrations;
  personalData: typeof personalData;
  profile: typeof profile;
  profileBootstrap: typeof profileBootstrap;
  resendComponent: typeof resendComponent;
  resendWebhook: typeof resendWebhook;
  seed: typeof seed;
  settings: typeof settings;
  swish: typeof swish;
  swishNode: typeof swishNode;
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
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  stateMachines: import("@convex-dev/state-machines/_generated/component.js").ComponentApi<"stateMachines">;
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
};
