import { httpRouter } from "convex/server";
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

export default http;
