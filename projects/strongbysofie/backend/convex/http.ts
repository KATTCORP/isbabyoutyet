import { httpRouter } from "convex/server";
import { SWISH_CALLBACK_PATH, callbackInstructionId } from "../src/swish/paymentRequest";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { authComponent, createAuth } from "./auth";
import { RESEND_WEBHOOK_PATH, handleResendWebhook } from "./resendWebhook";

const http = httpRouter();

authComponent.registerRoutes(http, createAuth);

// Resend's delivery events for the emails bookings send (`resendWebhook.ts`).
http.route({
  handler: httpAction(async (ctx, request) => await handleResendWebhook(ctx, request)),
  method: "POST",
  path: RESEND_WEBHOOK_PATH,
});

/**
 * Swish posts here when a booking's payment request changes. The body is
 * never trusted: only its `id` is read, and the booking holding that
 * request has it read back from Swish itself (`swish.onCallback`, then
 * `swish.checkPayment`). Answers 200 at once, also for ids no booking
 * holds, and 400 for a body without one.
 */
http.route({
  handler: httpAction(async (ctx, request) => {
    const instructionId = callbackInstructionId(await request.text());
    if (instructionId === null) {
      return new Response(null, { status: 400 });
    }
    await ctx.runMutation(internal.swish.onCallback, { instructionId });
    return new Response(null, { status: 200 });
  }),
  method: "POST",
  path: SWISH_CALLBACK_PATH,
});

export default http;
