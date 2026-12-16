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
import type * as booking from "../booking.js";
import type * as bookingCore from "../bookingCore.js";
import type * as bookingFlows from "../bookingFlows.js";
import type * as clients from "../clients.js";
import type * as coachInvite from "../coachInvite.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as demoGuards from "../demoGuards.js";
import type * as demoReset from "../demoReset.js";
import type * as demoStudio from "../demoStudio.js";
import type * as emailSender from "../emailSender.js";
import type * as http from "../http.js";
import type * as i18n from "../i18n.js";
import type * as liveStudios from "../liveStudios.js";
import type * as migrations from "../migrations.js";
import type * as offerings from "../offerings.js";
import type * as profile from "../profile.js";
import type * as profileBootstrap from "../profileBootstrap.js";
import type * as publicDto from "../publicDto.js";
import type * as publicStudio from "../publicStudio.js";
import type * as roster from "../roster.js";
import type * as schedule from "../schedule.js";
import type * as seed from "../seed.js";
import type * as seedStudio from "../seedStudio.js";
import type * as sessionGeneration from "../sessionGeneration.js";
import type * as studioAccess from "../studioAccess.js";
import type * as studioHandles from "../studioHandles.js";
import type * as studios from "../studios.js";
import type * as validators from "../validators.js";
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
  booking: typeof booking;
  bookingCore: typeof bookingCore;
  bookingFlows: typeof bookingFlows;
  clients: typeof clients;
  coachInvite: typeof coachInvite;
  crons: typeof crons;
  dashboard: typeof dashboard;
  demoGuards: typeof demoGuards;
  demoReset: typeof demoReset;
  demoStudio: typeof demoStudio;
  emailSender: typeof emailSender;
  http: typeof http;
  i18n: typeof i18n;
  liveStudios: typeof liveStudios;
  migrations: typeof migrations;
  offerings: typeof offerings;
  profile: typeof profile;
  profileBootstrap: typeof profileBootstrap;
  publicDto: typeof publicDto;
  publicStudio: typeof publicStudio;
  roster: typeof roster;
  schedule: typeof schedule;
  seed: typeof seed;
  seedStudio: typeof seedStudio;
  sessionGeneration: typeof sessionGeneration;
  studioAccess: typeof studioAccess;
  studioHandles: typeof studioHandles;
  studios: typeof studios;
  validators: typeof validators;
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
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
};
