/**
 * The Swish client port, which one a deployment's env picks, and the fake.
 * The real one talks mutual TLS over `node:https` in `convex/swishNode.ts`
 * (it needs Node; this file doesn't). Which Swish number is paid is Sofie's
 * setting (`settings.payment`), not the env: the env only says where Swish
 * is and holds the certificate.
 */
import type {
  RemotePaymentRequest,
  SentPaymentRequest,
  SwishCreateResult,
  SwishRetrieveResult,
} from "./paymentRequest";

export type SwishClient = {
  /** Sends a payment request (`PUT`). */
  create(request: SentPaymentRequest): Promise<SwishCreateResult>;
  /**
   * Reads a payment request back (`GET`). Takes the whole sent request so the
   * stateless fake can answer; the real client only uses `instructionId`.
   */
  retrieve(request: SentPaymentRequest): Promise<SwishRetrieveResult>;
};

/** `SWISH_API_URL` value that selects {@link createFakeSwishClient}. */
export const FAKE_SWISH_API_URL = "fake";

/** Swish's simulator, the Merchant Swish Simulator (MSS): previews pay there. */
export const SWISH_SIMULATOR_API_URL = "https://mss.cpc.getswish.net/swish-cpcapi";

/** The fake reports a request paid this long after it was sent. */
export const FAKE_PAID_AFTER_MS = 3000;

/**
 * A Swish that needs no certificate, for local dev and tests
 * (`SWISH_API_URL=fake`): every request is accepted with a fake token and
 * reported `PAID` from {@link FAKE_PAID_AFTER_MS} after it was sent.
 */
export function createFakeSwishClient(now: () => number): SwishClient {
  return {
    async create(request) {
      return { kind: "created", token: `fake-${request.instructionId.toLowerCase()}` };
    },
    async retrieve(request) {
      const paidAt = request.requestedAt + FAKE_PAID_AFTER_MS;
      const paid = now() >= paidAt;
      const remote: RemotePaymentRequest = {
        amount: Number(request.body.amount),
        currency: request.body.currency,
        datePaid: paid ? new Date(paidAt).toISOString() : null,
        errorCode: null,
        errorMessage: null,
        id: request.instructionId,
        payeeAlias: request.body.payeeAlias,
        payeePaymentReference: request.body.payeePaymentReference,
        payerAlias: paid ? "46700000000" : null,
        paymentReference: paid ? `FAKE${request.instructionId.slice(0, 28)}` : null,
        status: paid ? "PAID" : "CREATED",
      };
      return { kind: "found", request: remote };
    },
  };
}

/** The Swish env vars a deployment reads (`convex/convex.config.ts`). */
export type SwishEnv = {
  readonly SWISH_API_URL: string | undefined;
  readonly SWISH_CERT_PEM: string | undefined;
  readonly SWISH_KEY_PEM: string | undefined;
  readonly SWISH_SERVER_CA_PEM: string | undefined;
};

/** What the mutual-TLS client needs, all PEM text. */
export type SwishTlsConfig = {
  readonly apiUrl: string;
  /** Swish's root CA (simulator and production differ). */
  readonly caPem: string;
  /** The merchant certificate chain. */
  readonly certPem: string;
  /** The merchant certificate's private key, unencrypted. */
  readonly keyPem: string;
};

/** Which Swish a deployment talks to. */
export type SwishConfig =
  | { readonly kind: "fake" }
  | { readonly kind: "tls"; readonly tls: SwishTlsConfig };

type SwishEnvName = keyof SwishEnv;

function required(env: SwishEnv, name: SwishEnvName) {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is not set on this Convex deployment`);
  }
  return value;
}

function decodeBase64(value: string) {
  try {
    return atob(value.replaceAll(/\s/g, ""));
  } catch {
    return "";
  }
}

/**
 * A PEM variable's value as PEM text. Base64 of the PEM file is accepted
 * too, for places that mangle multi-line values.
 */
export function decodePem(name: SwishEnvName, value: string) {
  if (value.includes("-----BEGIN")) {
    return value;
  }
  const decoded = decodeBase64(value);
  if (!decoded.includes("-----BEGIN")) {
    throw new Error(`${name} is neither PEM nor base64 of PEM`);
  }
  return decoded;
}

function requiredPem(env: SwishEnv, name: SwishEnvName) {
  return decodePem(name, required(env, name));
}

/**
 * Which Swish this deployment talks to: the fake for `SWISH_API_URL=fake`,
 * otherwise that URL over mutual TLS. Throws naming the first missing
 * variable.
 */
export function swishConfigFromEnv(env: SwishEnv): SwishConfig {
  const apiUrl = required(env, "SWISH_API_URL");
  if (apiUrl === FAKE_SWISH_API_URL) {
    return { kind: "fake" };
  }
  return {
    kind: "tls",
    tls: {
      apiUrl,
      caPem: requiredPem(env, "SWISH_SERVER_CA_PEM"),
      certPem: requiredPem(env, "SWISH_CERT_PEM"),
      keyPem: requiredPem(env, "SWISH_KEY_PEM"),
    },
  };
}
