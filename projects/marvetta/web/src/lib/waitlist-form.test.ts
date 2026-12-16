import { ConvexError } from "convex/values";
import { describe, expect, it, vi } from "vitest";

import {
  ENHANCED_SUBMIT_HEADER,
  postWaitlist,
  submitWaitlist,
  waitlistPostResponse,
} from "@/lib/waitlist-form";
import type { JoinWaitlist } from "@/lib/waitlist-form";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }
  return data;
}

const filled = {
  city: "Göteborg",
  email: "ada@example.com",
  role: "coach",
  website: "",
} satisfies Record<string, string>;

function joinAnswering(result: Awaited<ReturnType<JoinWaitlist>>) {
  return vi.fn<JoinWaitlist>(async () => result);
}

describe("submitWaitlist", () => {
  it("joins with the fields, the role and the page's locale", async () => {
    const join = joinAnswering("joined");

    expect(await submitWaitlist(form(filled), { join, locale: "sv" })).toBe("joined");
    expect(join).toHaveBeenCalledExactlyOnceWith({
      city: "Göteborg",
      email: "ada@example.com",
      locale: "sv",
      role: "coach",
      website: "",
    });
  });

  it("passes on an existing entry", async () => {
    expect(
      await submitWaitlist(form(filled), { join: joinAnswering("alreadyJoined"), locale: "en-GB" }),
    ).toBe("alreadyJoined");
  });

  it("files an unknown role as someone who trains", async () => {
    const join = joinAnswering("joined");

    await submitWaitlist(form({ ...filled, role: "admin" }), { join, locale: "en-GB" });

    expect(join.mock.calls[0]?.[0].role).toBe("client");
  });

  it.each([
    ["invalidEmail", { email: "ada" }],
    ["invalidEmail", { email: "" }],
    ["invalidCity", { city: " " }],
  ] as const)("answers %s without calling the backend", async (status, change) => {
    const join = joinAnswering("joined");

    expect(await submitWaitlist(form({ ...filled, ...change }), { join, locale: "en-GB" })).toBe(
      status,
    );
    expect(join).not.toHaveBeenCalled();
  });

  it("refuses a file where text belongs", async () => {
    const data = form(filled);
    data.set("email", new File(["x"], "email.txt"));
    const join = joinAnswering("joined");

    expect(await submitWaitlist(data, { join, locale: "en-GB" })).toBe("invalidEmail");
    expect(join).not.toHaveBeenCalled();
  });

  it("pretends a bot (a filled-in honeypot) joined, storing nothing", async () => {
    const join = joinAnswering("joined");

    expect(
      await submitWaitlist(form({ ...filled, website: "https://spam.example" }), {
        join,
        locale: "en-GB",
      }),
    ).toBe("joined");
    expect(join).not.toHaveBeenCalled();
  });

  it("maps the backend's field errors", async () => {
    const join = vi.fn<JoinWaitlist>(async () => {
      throw new ConvexError({ code: "INVALID_INPUT", field: "city" });
    });

    expect(await submitWaitlist(form(filled), { join, locale: "en-GB" })).toBe("invalidCity");
  });

  it.each([new Error("network down"), new ConvexError({ code: "SOMETHING_ELSE" })])(
    "fails on anything else (%s)",
    async (error) => {
      const join = vi.fn<JoinWaitlist>(async () => {
        throw error;
      });

      expect(await submitWaitlist(form(filled), { join, locale: "en-GB" })).toBe("failed");
    },
  );
});

describe("waitlistPostResponse", () => {
  function post(headers: Record<string, string>) {
    return new Request("https://marvetta.com/", { body: form(filled), headers, method: "POST" });
  }

  it("sends a plain form post back to the form with a 303", async () => {
    const response = await waitlistPostResponse(post({}), {
      join: joinAnswering("joined"),
      locale: "en-GB",
      path: "/",
    });

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/?waitlist=joined#waitlist");
  });

  it("answers the enhanced form with JSON", async () => {
    const response = await waitlistPostResponse(post({ [ENHANCED_SUBMIT_HEADER]: "1" }), {
      join: joinAnswering("alreadyJoined"),
      locale: "en-GB",
      path: "/invite",
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ status: "alreadyJoined" });
  });

  it("treats a body that isn't a form as a bad email", async () => {
    const response = await waitlistPostResponse(
      new Request("https://marvetta.com/", { body: "{}", method: "POST" }),
      { join: joinAnswering("joined"), locale: "en-GB", path: "/" },
    );

    expect(response.headers.get("Location")).toBe("/?waitlist=invalidEmail#waitlist");
  });
});

describe("postWaitlist", () => {
  it("posts the form as the enhanced form and reads the status", async () => {
    const post = vi.fn<(init: RequestInit) => Promise<Response>>(async () =>
      Response.json({ status: "joined" }),
    );
    const data = form(filled);

    expect(await postWaitlist(data, post)).toBe("joined");
    expect(post).toHaveBeenCalledExactlyOnceWith({
      body: data,
      headers: { Accept: "application/json", [ENHANCED_SUBMIT_HEADER]: "1" },
      method: "POST",
    });
  });

  it.each([
    ["an unknown status", async () => Response.json({ status: "hacked" })],
    ["a body that isn't JSON", async () => new Response("<html>")],
    ["a JSON body without a status", async () => Response.json(["joined"])],
    [
      "a dropped connection",
      async () => {
        throw new TypeError("Failed to fetch");
      },
    ],
  ])("fails on %s", async (_name, post) => {
    expect(await postWaitlist(form(filled), post)).toBe("failed");
  });
});
