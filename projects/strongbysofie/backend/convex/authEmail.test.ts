import { expect, test, vi } from "vitest";
import { makeResource } from "./test.resource";
import { resolveEmailSender, sendPasswordResetEmail } from "./authEmail";
import {
  LOCAL_FROM_PLACEHOLDER,
  PREVIEW_SUBJECT_PREFIX,
  PRODUCTION_FROM_NAME,
  createResendEmailSender,
  defaultEmailLog,
  EmailNotConfiguredError,
  EmailUnreachableError,
  RESEND_TIMEOUT_MS,
  resolveEmailIdentity,
  retryAfterMs,
  sendFailure,
  type EmailMessage,
  type EmailSenderEnv,
} from "./emailSender";

const PRODUCTION_FROM = "noreply@strongbysofie.se";
const PREVIEW_FROM = "preview@strongbysofie.se";

function configuredEnv(overrides: Partial<EmailSenderEnv> = {}): EmailSenderEnv {
  return {
    EMAIL_FROM: PRODUCTION_FROM,
    EMAIL_SENDER: undefined,
    RESEND_API_KEY: "re_test_key",
    VERCEL_ENV: "production",
    ...overrides,
  };
}

/** A local backend: not on Vercel, and marked for the fake sender (`src/localDevEnv.ts`). */
const LOCAL: Partial<EmailSenderEnv> = { EMAIL_SENDER: "fake", VERCEL_ENV: undefined };

test("preview identity uses EMAIL_FROM and a subject prefix", () => {
  expect(
    resolveEmailIdentity(configuredEnv({ EMAIL_FROM: PREVIEW_FROM, VERCEL_ENV: "preview" })),
  ).toEqual({
    address: PREVIEW_FROM,
    name: "Strong by Sofie (Preview)",
    subjectPrefix: PREVIEW_SUBJECT_PREFIX,
  });
});

test("production identity uses EMAIL_FROM", () => {
  expect(resolveEmailIdentity(configuredEnv())).toEqual({
    address: PRODUCTION_FROM,
    name: PRODUCTION_FROM_NAME,
    subjectPrefix: "",
  });
});

const MESSAGE: EmailMessage = {
  attempt: 1,
  from: { address: PRODUCTION_FROM, name: "Strong by Sofie" },
  html: "<p>Hej!</p>",
  idempotencyKey: null,
  subject: "Din bokning",
  text: "Hej!",
  to: "anna@example.com",
};

/** What a sender resolved for an environment did with a message. */
type Sent = {
  /** The JSON bodies Resend was asked to send. */
  bodies: Array<{ html: string; subject: string; text: string; to: Array<string> }>;
  log: ReturnType<typeof vi.fn<(message: string, details: EmailMessage) => void>>;
};

async function sentThrough(message: EmailMessage, env: EmailSenderEnv): Promise<Sent> {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
  const log = vi.fn<(message: string, details: EmailMessage) => void>();
  const sender = resolveEmailSender({ env, fetchImpl: fetchMock, log, scheduler: null });
  await sender.send(message);
  const bodies = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  return { bodies, log };
}

test("only production delivers to the recipient", async () => {
  const { bodies, log } = await sentThrough(MESSAGE, configuredEnv());

  expect(bodies).toEqual([
    expect.objectContaining({ subject: "Din bokning", to: ["anna@example.com"] }),
  ]);
  expect(log).not.toHaveBeenCalled();
});

test.each([
  ["a preview", { VERCEL_ENV: "preview" }],
  ["a local backend", LOCAL],
] as const)(
  "%s never calls Resend, even with a key: the fake sender logs the message",
  async (_where, env) => {
    const { bodies, log } = await sentThrough(MESSAGE, configuredEnv(env));

    expect(bodies).toEqual([]);
    expect(log).toHaveBeenCalledExactlyOnceWith("email.fake_delivery", MESSAGE);
  },
);

test.each([
  ["production", { VERCEL_ENV: "production" }],
  ["production marked fake by mistake", { EMAIL_SENDER: "fake", VERCEL_ENV: "production" }],
  ["a deployment missing VERCEL_ENV", { VERCEL_ENV: undefined }],
] as const)("%s never fakes: without a key it fails loudly", async (_where, env) => {
  const fetchMock = vi.fn<typeof fetch>();
  const log = vi.fn<(message: string, details: EmailMessage) => void>();
  const sender = resolveEmailSender({
    env: configuredEnv({ ...env, RESEND_API_KEY: undefined }),
    fetchImpl: fetchMock,
    log,
    scheduler: null,
  });

  await expect(sender.send(MESSAGE)).rejects.toThrow(EmailNotConfiguredError);
  expect(log).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

test("a send answers Resend's id, and the fake sender a made-up one", async () => {
  const resend = resolveEmailSender({
    env: configuredEnv(),
    fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(Response.json({ id: "re_123" })),
    log: vi.fn(),
    scheduler: null,
  });
  const fake = resolveEmailSender({
    env: configuredEnv({ RESEND_API_KEY: undefined, VERCEL_ENV: "preview" }),
    fetchImpl: vi.fn<typeof fetch>(),
    log: vi.fn(),
    scheduler: null,
  });

  expect(await resend.send(MESSAGE)).toEqual({ emailId: null, resendId: "re_123" });
  expect(await fake.send(MESSAGE)).toEqual({
    emailId: null,
    resendId: expect.stringMatching(/^fake_[0-9a-f-]{36}$/u),
  });
});

test("the fake sender answers a retry of the same send with the same id, as Resend does", async () => {
  const fake = resolveEmailSender({
    env: configuredEnv({ RESEND_API_KEY: undefined, VERCEL_ENV: "preview" }),
    fetchImpl: vi.fn<typeof fetch>(),
    log: vi.fn(),
    scheduler: null,
  });
  const keyed: EmailMessage = { ...MESSAGE, idempotencyKey: "b1:confirmation:e1" };

  const first = await fake.send(keyed);
  expect(await fake.send({ ...keyed, attempt: 2 })).toEqual(first);
  expect(first.resendId).toMatch(
    /^fake_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u,
  );
  expect((await fake.send({ ...keyed, idempotencyKey: "b1:confirmation:e2" })).resendId).not.toBe(
    first.resendId,
  );
  // Without a key every send is its own.
  expect((await fake.send(MESSAGE)).resendId).not.toBe((await fake.send(MESSAGE)).resendId);
});

test("sends password reset email through Resend", async () => {
  await using _cleanup = makeResource({}, () => {
    vi.unstubAllGlobals();
  });
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await sendPasswordResetEmail({
    deps: {
      env: configuredEnv(),
      fetchImpl: fetchMock,
      log: vi.fn(),
      scheduler: null,
      sender: null,
    },
    locale: "sv",
    recipient: "sofie@example.com",
    resetUrl: "https://strongbysofie.katt.dev/auth/reset-password?token=secret",
  });

  expect(fetchMock).toHaveBeenCalledOnce();
  const [url, init] = fetchMock.mock.calls[0] ?? [];
  expect(url).toBe("https://api.resend.com/emails");
  expect(Object.fromEntries(new Headers(init?.headers))).toEqual({
    authorization: "Bearer re_test_key",
    "content-type": "application/json",
  });
  expect(JSON.parse(String(init?.body))).toMatchObject({
    from: "Strong by Sofie <noreply@strongbysofie.se>",
    subject: "Återställ ditt lösenord till Strong by Sofie",
    to: ["sofie@example.com"],
  });
});

test("a preview's password reset is logged with its prefixed subject, never sent", async () => {
  const fetchMock = vi.fn<typeof fetch>();
  const log = vi.fn<(message: string, details: EmailMessage) => void>();

  await sendPasswordResetEmail({
    deps: {
      env: configuredEnv({ EMAIL_FROM: PREVIEW_FROM, VERCEL_ENV: "preview" }),
      fetchImpl: fetchMock,
      log,
      scheduler: null,
      sender: null,
    },
    locale: "sv",
    recipient: "sofie@example.com",
    resetUrl: "https://preview.example/auth/reset-password?token=secret",
  });

  expect(fetchMock).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledExactlyOnceWith(
    "email.fake_delivery",
    expect.objectContaining({
      from: { address: PREVIEW_FROM, name: "Strong by Sofie (Preview)" },
      subject: "[Preview] Återställ ditt lösenord till Strong by Sofie",
      to: "sofie@example.com",
    }),
  );
});

test("fails when Resend rejects the email", async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 403 }));

  await expect(
    sendPasswordResetEmail({
      deps: {
        env: configuredEnv(),
        fetchImpl: fetchMock,
        log: vi.fn(),
        scheduler: null,
        sender: null,
      },
      locale: "sv",
      recipient: "sofie@example.com",
      resetUrl: "https://strongbysofie.katt.dev/auth/reset-password?token=secret",
    }),
  ).rejects.toThrow("Resend rejected the message (403)");
});

test("says why Resend rejected the email when it answers a reason", async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json(
      {
        message: "The strongbysofie.se domain is not verified.",
        name: "validation_error",
        statusCode: 403,
      },
      { status: 403 },
    ),
  );

  using errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const thrown = await sendPasswordResetEmail({
    deps: {
      env: configuredEnv(),
      fetchImpl: fetchMock,
      log: vi.fn(),
      scheduler: null,
      sender: null,
    },
    locale: "sv",
    recipient: "sofie@example.com",
    resetUrl: "https://strongbysofie.katt.dev/auth/reset-password?token=secret",
  }).then(
    () => null,
    (error: Error) => error.message,
  );
  // What is thrown reaches Sentry unredacted: the status and Resend's error name only.
  expect(thrown).toBe("Resend rejected the message (403): validation_error");
  // Resend's text goes to the log line, which is redacted on its way to Sentry Logs.
  expect(errors).toHaveBeenCalledWith("auth.reset_email_not_sent", {
    failure: "config",
    reason:
      "Resend rejected the message (403): validation_error: The strongbysofie.se domain is not verified.",
  });
});

test("nothing thrown about a refused or unreachable send carries an address", async () => {
  const thrownBy = async (fetchImpl: typeof fetch) =>
    await createResendEmailSender({ apiKey: "re_test_key", fetchImpl })
      .send(MESSAGE)
      .then(
        () => "",
        (error: Error) => `${error.name}: ${error.message}`,
      );
  const thrown = [
    await thrownBy(async () =>
      Response.json(
        {
          message:
            "You can only send testing emails to your own email address (owner@example.com).",
          name: "validation_error",
        },
        { status: 403 },
      ),
    ),
    await thrownBy(async () =>
      Response.json(
        { message: "Invalid `to` field: anna@@example", name: "validation_error" },
        {
          status: 422,
        },
      ),
    ),
    await thrownBy(async () => {
      throw new DOMException("The operation timed out for anna@example.com", "TimeoutError");
    }),
  ];
  expect(thrown).toEqual([
    "EmailRefusedError: Resend rejected the message (403): validation_error",
    "EmailRefusedError: Resend rejected the message (422): validation_error",
    "EmailUnreachableError: Resend couldn't be reached (TimeoutError)",
  ]);
  expect(thrown.join("\n")).not.toContain("@");
});

type ResendErrorBody = { message: string; name: string };

type Refusal = { kind: string; message: string };

/** What the Resend sender throws when Resend answers `status` with `body` (`null`: not JSON). */
async function refusal(status: number, body: ResendErrorBody | null): Promise<Refusal> {
  const sender = createResendEmailSender({
    apiKey: "re_test_key",
    fetchImpl: async () =>
      body === null ? new Response("Bad gateway", { status }) : Response.json(body, { status }),
  });
  const caught = await sender
    .send({
      attempt: 1,
      from: { address: PRODUCTION_FROM, name: PRODUCTION_FROM_NAME },
      html: "<p>Hej</p>",
      idempotencyKey: null,
      subject: "Hej",
      text: "Hej",
      to: "anna@example.com",
    })
    .then(
      () => null,
      (error: Error) => error,
    );
  if (caught === null) {
    throw new TypeError("expected the send to fail");
  }
  const failure = sendFailure(caught);
  const refused: Refusal = { kind: failure.kind, message: failure.reason };
  return refused;
}

test("tells an address Resend won't take from a failure of the sending", async () => {
  const invalidTo =
    "Invalid `to` field. The email address needs to follow the `email@example.com` or `Name <email@example.com>` format.";
  // The recipient's address: a typo for the person to fix.
  expect(await refusal(422, { message: invalidTo, name: "validation_error" })).toEqual({
    kind: "recipient",
    message: `Resend rejected the message (422): validation_error: ${invalidTo.replaceAll("email@example.com", "<address>")}`,
  });
  expect(
    await refusal(400, { message: "Invalid `to` field.", name: "validation_error" }),
  ).toMatchObject({ kind: "recipient" });
  // Ours to fix in the code: another field, a payload Resend won't take. Not retried.
  expect(
    await refusal(422, { message: "Invalid `subject` field.", name: "validation_error" }),
  ).toMatchObject({ kind: "payload" });
  expect(
    await refusal(422, { message: "Missing `to` field.", name: "missing_required_field" }),
  ).toMatchObject({ kind: "payload" });
  // Ours to fix in the setup: the domain, the key. Retried slowly.
  expect(
    await refusal(403, {
      message: "The strongbysofie.se domain is not verified.",
      name: "validation_error",
    }),
  ).toMatchObject({ kind: "config" });
  expect(
    await refusal(401, { message: "API key is invalid", name: "validation_error" }),
  ).toMatchObject({ kind: "config" });
  // Passing: a limit, Resend itself. Retried with backoff.
  expect(
    await refusal(429, { message: "Too many requests.", name: "rate_limit_exceeded" }),
  ).toMatchObject({ kind: "transient" });
  expect(await refusal(502, null)).toEqual({
    kind: "transient",
    message: "Resend rejected the message (502)",
  });
});

test("reads Resend's Retry-After, in seconds or as a date", async () => {
  const sender = createResendEmailSender({
    apiKey: "re_test_key",
    fetchImpl: async () =>
      Response.json(
        { message: "Too many requests.", name: "rate_limit_exceeded" },
        { headers: { "Retry-After": "3" }, status: 429 },
      ),
  });
  const failure = await sender.send(MESSAGE).then(
    () => null,
    (error: Error) => sendFailure(error),
  );
  expect(failure).toMatchObject({ kind: "transient", retryAfterMs: 3000 });

  const now = Date.parse("2027-01-12T09:30:00.000Z");
  expect(retryAfterMs({ header: " 120 ", now })).toBe(120_000);
  expect(retryAfterMs({ header: "Tue, 12 Jan 2027 09:31:00 GMT", now })).toBe(60_000);
  expect(retryAfterMs({ header: "Tue, 12 Jan 2027 09:00:00 GMT", now })).toBe(0);
  expect(retryAfterMs({ header: "soon", now })).toBeNull();
  expect(retryAfterMs({ header: null, now })).toBeNull();
});

test("never puts an address in the reason, not even the one Resend names", async () => {
  expect(
    await refusal(403, {
      message:
        "You can only send testing emails to your own email address (owner@example.com). To send emails to other recipients, please verify a domain.",
      name: "validation_error",
    }),
  ).toEqual({
    kind: "config",
    message:
      "Resend rejected the message (403): validation_error: You can only send testing emails to your own email address (<address>). To send emails to other recipients, please verify a domain.",
  });
});

test("sends the idempotency key, and gives up waiting after RESEND_TIMEOUT_MS", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ id: "re_1" }));
  const sender = createResendEmailSender({ apiKey: "re_test_key", fetchImpl: fetchMock });

  await sender.send({ ...MESSAGE, idempotencyKey: "booking1:confirmation" });
  await sender.send(MESSAGE);

  const [first, second] = fetchMock.mock.calls.map(([, init]) => new Headers(init?.headers));
  expect(first?.get("Idempotency-Key")).toBe("booking1:confirmation");
  expect(second?.has("Idempotency-Key")).toBe(false);
  expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  expect(RESEND_TIMEOUT_MS).toBe(15_000);
});

test("a network failure or a timeout is worth trying again, and names no address", async () => {
  const sender = createResendEmailSender({
    apiKey: "re_test_key",
    fetchImpl: async () => {
      throw new DOMException("The operation timed out for anna@example.com", "TimeoutError");
    },
  });

  const failure = await sender.send(MESSAGE).then(
    () => null,
    (error: Error) => sendFailure(error),
  );

  expect(failure).toEqual({
    kind: "transient",
    reason: "Resend couldn't be reached (TimeoutError): The operation timed out for <address>",
    retryAfterMs: null,
  });
});

test("an email that can't even be written is a bug of ours", () => {
  expect(sendFailure(new Error("A booking's access token is unreadable"))).toEqual({
    kind: "payload",
    reason: "A booking's access token is unreadable",
    retryAfterMs: null,
  });
  // No key: ours to set up, then it goes.
  expect(sendFailure(new EmailNotConfiguredError())).toMatchObject({ kind: "config" });
});

test("fails clearly when RESEND_API_KEY is missing on production", async () => {
  const fetchMock = vi.fn<typeof fetch>();

  await expect(
    sendPasswordResetEmail({
      deps: {
        env: configuredEnv({ RESEND_API_KEY: undefined }),
        fetchImpl: fetchMock,
        log: vi.fn(),
        scheduler: null,
        sender: null,
      },
      locale: "sv",
      recipient: "sofie@example.com",
      resetUrl: "https://strongbysofie.katt.dev/auth/reset-password?token=secret",
    }),
  ).rejects.toThrow("Resend is not configured");
  expect(fetchMock).not.toHaveBeenCalled();
});

test("a local backend logs the reset email instead of calling Resend", async () => {
  const fetchMock = vi.fn<typeof fetch>();
  const log = vi.fn();

  await sendPasswordResetEmail({
    deps: {
      env: configuredEnv(LOCAL),
      fetchImpl: fetchMock,
      log,
      scheduler: null,
      sender: null,
    },
    locale: "sv",
    recipient: "sofie@example.com",
    resetUrl: "http://localhost:3004/auth/reset-password?token=secret",
  });

  expect(fetchMock).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledWith(
    "email.fake_delivery",
    expect.objectContaining({
      subject: "Återställ ditt lösenord till Strong by Sofie",
      to: "sofie@example.com",
    }),
  );
});

test("defaultEmailLog writes a structured console line", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await using _restore = makeResource({}, () => {
    log.mockRestore();
  });

  defaultEmailLog("email.fake_delivery", {
    attempt: 1,
    from: { address: LOCAL_FROM_PLACEHOLDER, name: PRODUCTION_FROM_NAME },
    html: "<p>Reset</p>",
    idempotencyKey: null,
    subject: "Återställ ditt lösenord till Strong by Sofie",
    text: "Reset your password: http://localhost:3004/auth/reset-password?token=secret",
    to: "sofie@example.com",
  });

  expect(log).toHaveBeenCalledWith(
    "email.fake_delivery",
    expect.objectContaining({
      subject: "Återställ ditt lösenord till Strong by Sofie",
      to: "sofie@example.com",
    }),
  );
  expect(log).toHaveBeenCalledWith("http://localhost:3004/auth/reset-password?token=secret");
});

test("omitted deps read Convex env and use the fake sender on local backends", async () => {
  const previousVercelEnv = process.env.VERCEL_ENV;
  await using _env = makeResource({}, () => {
    if (previousVercelEnv === undefined) {
      delete process.env.VERCEL_ENV;
    } else {
      process.env.VERCEL_ENV = previousVercelEnv;
    }
  });
  delete process.env.VERCEL_ENV;

  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await using _restore = makeResource({}, () => {
    log.mockRestore();
  });

  await sendPasswordResetEmail({
    deps: null,
    locale: "sv",
    recipient: "sofie@example.com",
    resetUrl: "http://localhost:3004/auth/reset-password?token=secret",
  });

  expect(log).toHaveBeenCalledWith(
    "email.fake_delivery",
    expect.objectContaining({
      to: "sofie@example.com",
    }),
  );
  expect(log).toHaveBeenCalledWith("http://localhost:3004/auth/reset-password?token=secret");
});

/** The reset email as the fake sender "sends" it: logged, with what it says. */
async function loggedResetEmail(opts: { locale: "en" | "sv"; resetUrl: string }) {
  const log = vi.fn<(message: string, details: EmailMessage) => void>();
  await sendPasswordResetEmail({
    deps: {
      env: configuredEnv(LOCAL),
      fetchImpl: vi.fn<typeof fetch>(),
      log,
      scheduler: null,
      sender: null,
    },
    locale: opts.locale,
    recipient: "sofie@example.com",
    resetUrl: opts.resetUrl,
  });
  const [, message] = log.mock.calls[0] ?? [];
  if (!message) {
    throw new Error("expected the reset email");
  }
  return message;
}

test("the reset email carries the link in both bodies, escapes it in HTML, and has the site's logo", async () => {
  const resetUrl = "https://strongbysofie.katt.dev/auth/reset-password?token=a&b=<c>";
  const message = await loggedResetEmail({ locale: "sv", resetUrl });

  expect(message.subject).toBe("Återställ ditt lösenord till Strong by Sofie");
  expect(message.text).toContain(resetUrl);
  expect(message.html).toContain(
    'href="https://strongbysofie.katt.dev/auth/reset-password?token=a&amp;b=&lt;c&gt;"',
  );
  expect(message.html).not.toContain("<c>");
  // The logo is the deployment's own (`SITE_URL`).
  expect(message.html).toContain('src="http://localhost:3004/email/logo-on-black@2x.png"');
});

test("English-speaking users get the English email", async () => {
  const message = await loggedResetEmail({
    locale: "en",
    resetUrl: "https://strongbysofie.katt.dev/auth/reset-password?token=abc",
  });

  expect(message.subject).toBe("Reset your Strong by Sofie password");
  expect(message.text).toContain("Choose a new one here: https://strongbysofie.katt.dev/");
});

test("an unreachable Resend whose failure isn't an Error still says only that", () => {
  const error = new EmailUnreachableError("socket hang up for anna@example.com");
  expect(error.message).toBe("Resend couldn't be reached (unknown)");
  expect(error.detail).toBeNull();
});
