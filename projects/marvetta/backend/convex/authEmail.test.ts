import { expect, test, vi } from "vitest";
import { makeResource } from "./test.resource";
import { renderPasswordResetEmail, sendPasswordResetEmail } from "./authEmail";
import {
  callbackUrlsFromEmailText,
  LOCAL_FROM_PLACEHOLDER,
  PREVIEW_SUBJECT_PREFIX,
  PRODUCTION_FROM_NAME,
  createLogEmailSender,
  defaultEmailLog,
  isReservedTestAddress,
  resolveEmailIdentity,
  resolveEmailSender,
  type EmailSenderEnv,
} from "./emailSender";

const PRODUCTION_FROM = "noreply@marvetta.com";
const PREVIEW_FROM = "preview@marvetta.com";

function configuredEnv(overrides: Partial<EmailSenderEnv> = {}): EmailSenderEnv {
  return {
    EMAIL_FROM: PRODUCTION_FROM,
    RESEND_API_KEY: "re_test_key",
    VERCEL_ENV: "production",
    ...overrides,
  };
}

test("preview identity uses EMAIL_FROM and a subject prefix", () => {
  expect(
    resolveEmailIdentity(configuredEnv({ EMAIL_FROM: PREVIEW_FROM, VERCEL_ENV: "preview" })),
  ).toEqual({
    address: PREVIEW_FROM,
    name: "Marvetta (Preview)",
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

test("local backends resolve to the log sender", () => {
  const sender = resolveEmailSender({
    env: configuredEnv({ VERCEL_ENV: undefined }),
    fetchImpl: vi.fn<typeof fetch>(),
    log: vi.fn(),
  });
  expect(sender.kind).toBe("log");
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
      sender: null,
    },
    recipient: "coach@marvetta.com",
    resetUrl: "https://marvetta.com/auth/reset-password?token=secret",
  });

  expect(fetchMock).toHaveBeenCalledOnce();
  const [url, init] = fetchMock.mock.calls[0] ?? [];
  expect(url).toBe("https://api.resend.com/emails");
  expect(init?.headers).toEqual({
    Authorization: "Bearer re_test_key",
    "Content-Type": "application/json",
  });
  expect(JSON.parse(String(init?.body))).toMatchObject({
    from: "Marvetta <noreply@marvetta.com>",
    subject: "Reset your Marvetta password",
    to: ["coach@marvetta.com"],
  });
});

test("preview sends with prefixed subject and that environment's EMAIL_FROM", async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));

  await sendPasswordResetEmail({
    deps: {
      env: configuredEnv({ EMAIL_FROM: PREVIEW_FROM, VERCEL_ENV: "preview" }),
      fetchImpl: fetchMock,
      log: vi.fn(),
      sender: null,
    },
    recipient: "coach@marvetta.com",
    resetUrl: "https://preview.example/auth/reset-password?token=secret",
  });

  expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
    from: "Marvetta (Preview) <preview@marvetta.com>",
    subject: "[Preview] Reset your Marvetta password",
  });
});

test("fails when Resend rejects the email", async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 403 }));

  await expect(
    sendPasswordResetEmail({
      deps: {
        env: configuredEnv(),
        fetchImpl: fetchMock,
        log: vi.fn(),
        sender: null,
      },
      recipient: "coach@marvetta.com",
      resetUrl: "https://marvetta.com/auth/reset-password?token=secret",
    }),
  ).rejects.toThrow("Resend rejected the message (403)");
});

test("fails clearly when RESEND_API_KEY is missing on Vercel", async () => {
  const fetchMock = vi.fn<typeof fetch>();

  await expect(
    sendPasswordResetEmail({
      deps: {
        env: configuredEnv({ RESEND_API_KEY: undefined }),
        fetchImpl: fetchMock,
        log: vi.fn(),
        sender: null,
      },
      recipient: "coach@marvetta.com",
      resetUrl: "https://marvetta.com/auth/reset-password?token=secret",
    }),
  ).rejects.toThrow("Resend is not configured");
  expect(fetchMock).not.toHaveBeenCalled();
});

test("local delivery logs instead of calling Resend", async () => {
  const fetchMock = vi.fn<typeof fetch>();
  const log = vi.fn();

  await sendPasswordResetEmail({
    deps: {
      env: configuredEnv({ VERCEL_ENV: undefined }),
      fetchImpl: fetchMock,
      log,
      sender: createLogEmailSender(log),
    },
    recipient: "coach@marvetta.com",
    resetUrl: "http://localhost:3003/auth/reset-password?token=secret",
  });

  expect(fetchMock).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledWith(
    "email.skipped_local_delivery",
    expect.objectContaining({
      subject: "Reset your Marvetta password",
      to: "coach@marvetta.com",
    }),
  );
});

test("defaultEmailLog writes a structured console line", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await using _restore = makeResource({}, () => {
    log.mockRestore();
  });

  defaultEmailLog("email.skipped_local_delivery", {
    from: { address: LOCAL_FROM_PLACEHOLDER, name: PRODUCTION_FROM_NAME },
    html: "<p>Reset</p>",
    subject: "Reset your Marvetta password",
    text: "Reset your password: http://localhost:3003/auth/reset-password?token=secret",
    to: "coach@marvetta.com",
  });

  expect(log).toHaveBeenCalledWith(
    "email.skipped_local_delivery",
    expect.objectContaining({
      subject: "Reset your Marvetta password",
      to: "coach@marvetta.com",
    }),
  );
  expect(log).toHaveBeenCalledWith("http://localhost:3003/auth/reset-password?token=secret");
});

test("omitted deps read Convex env and log on local backends", async () => {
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
    recipient: "coach@marvetta.com",
    resetUrl: "http://localhost:3003/auth/reset-password?token=secret",
  });

  expect(log).toHaveBeenCalledWith(
    "email.skipped_local_delivery",
    expect.objectContaining({
      to: "coach@marvetta.com",
    }),
  );
  expect(log).toHaveBeenCalledWith("http://localhost:3003/auth/reset-password?token=secret");
});

test("the reset email carries the link in both bodies and escapes it in HTML", () => {
  const rendered = renderPasswordResetEmail({
    resetUrl: "https://marvetta.com/auth/reset-password?token=a&b=<c>",
    subjectPrefix: PREVIEW_SUBJECT_PREFIX,
  });

  expect(rendered.subject).toBe("[Preview] Reset your Marvetta password");
  expect(rendered.text).toContain("https://marvetta.com/auth/reset-password?token=a&b=<c>");
  expect(rendered.html).toContain(
    'href="https://marvetta.com/auth/reset-password?token=a&amp;b=&lt;c&gt;"',
  );
  expect(rendered.html).not.toContain("<c>");
});

test("isReservedTestAddress matches only domains that can never receive mail", () => {
  for (const address of [
    "elin.andersson@example.com",
    "HANNAH@Example.ORG",
    "a@example.net",
    "a@mail.example",
    "a@coach.test",
    "a@nowhere.invalid",
    "a@localhost",
  ]) {
    expect(isReservedTestAddress(address)).toBe(true);
  }
  for (const address of ["coach@marvetta.com", "a@example.com.se", "a@notexample.com"]) {
    expect(isReservedTestAddress(address)).toBe(false);
  }
});

test("preview logs a reset for a seeded @example.com coach instead of calling Resend", async () => {
  const fetchMock = vi.fn<typeof fetch>();
  const log = vi.fn();

  await sendPasswordResetEmail({
    deps: {
      env: configuredEnv({ EMAIL_FROM: PREVIEW_FROM, VERCEL_ENV: "preview" }),
      fetchImpl: fetchMock,
      log,
      sender: null,
    },
    recipient: "elin.andersson@example.com",
    resetUrl: "https://marvetta-git-feat.vercel.app/auth/reset-password?token=secret",
  });

  expect(fetchMock).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledWith(
    "email.skipped_reserved_address",
    expect.objectContaining({ to: "elin.andersson@example.com" }),
  );
});

test("callback links are pulled out of an email's text, without trailing punctuation", () => {
  expect(callbackUrlsFromEmailText("Reset it at https://marvetta.com/reset?token=abc.")).toEqual([
    "https://marvetta.com/reset?token=abc",
  ]);
  expect(callbackUrlsFromEmailText("No links here.")).toEqual([]);
});
