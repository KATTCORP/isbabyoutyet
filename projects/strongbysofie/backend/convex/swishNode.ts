"use node";

/**
 * One HTTP call to Swish over mutual TLS: our merchant certificate and key,
 * Swish's root CA, all from the deployment's env (never an argument, so
 * never in a log). Node, for `node:https`'s client certificates; everything
 * else about Swish (what to send, what the answer means) is in `swish.ts`
 * and `src/swish/`, in Convex's own runtime.
 */
import https from "node:https";
import { v } from "convex/values";
import { swishConfigFromEnv } from "../src/swish/client";
import { createPaymentRequestUrl, retrievePaymentRequestUrl } from "../src/swish/paymentRequest";
import type { SwishHttpResponse } from "../src/swish/paymentRequest";
import { env, internalAction } from "./_generated/server";

const REQUEST_TIMEOUT_MS = 15_000;

function headerText(value: string | Array<string> | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? null;
}

/**
 * `PUT` a payment request (`body` is its JSON), or `GET` it back (`body`
 * `null`). Answers Swish's status, body and `PaymentRequestToken` header;
 * throws when Swish can't be reached or doesn't answer in 15 seconds.
 */
export const call = internalAction({
  args: { body: v.union(v.string(), v.null()), instructionId: v.string() },
  handler: async (_ctx, args): Promise<SwishHttpResponse> => {
    const config = swishConfigFromEnv(env);
    if (config.kind !== "tls") {
      throw new Error("SWISH_API_URL is the fake: swish.ts answers for it");
    }
    const { tls } = config;
    const agent = new https.Agent({
      ca: tls.caPem,
      cert: tls.certPem,
      keepAlive: false,
      key: tls.keyPem,
    });
    const body = args.body;
    const url =
      body === null
        ? retrievePaymentRequestUrl(tls.apiUrl, args.instructionId)
        : createPaymentRequestUrl(tls.apiUrl, args.instructionId);
    return await new Promise<SwishHttpResponse>((resolve, reject) => {
      const request = https.request(
        url,
        {
          agent,
          headers: body === null ? {} : { "Content-Type": "application/json" },
          method: body === null ? "GET" : "PUT",
        },
        (response) => {
          const chunks: Array<Buffer> = [];
          response.on("data", (chunk: Buffer) => chunks.push(chunk));
          response.on("end", () =>
            resolve({
              body: Buffer.concat(chunks).toString("utf8"),
              status: response.statusCode ?? 0,
              token: headerText(response.headers.paymentrequesttoken),
            }),
          );
          response.on("error", reject);
        },
      );
      request.setTimeout(REQUEST_TIMEOUT_MS, () =>
        request.destroy(new Error("Swish did not answer in time")),
      );
      request.on("error", reject);
      request.end(body ?? undefined);
    });
  },
  returns: v.object({
    body: v.string(),
    status: v.number(),
    token: v.union(v.string(), v.null()),
  }),
});
