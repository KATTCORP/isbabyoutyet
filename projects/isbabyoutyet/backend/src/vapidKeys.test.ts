// @vitest-environment node
import { expect, test } from "vitest";
import { getVapidHeaders } from "web-push";
import { vapidKeysOf } from "./vapidKeys";

test.each(["ab".repeat(32), `00${"cd".repeat(31)}`, `0000${"01".repeat(30)}`])(
  "web-push takes the keys of the seed %s",
  (seed) => {
    const keys = vapidKeysOf(seed);

    const headers = getVapidHeaders(
      "https://push.example.com",
      "mailto:a@example.com",
      keys.publicKey,
      keys.privateKey,
      "aes128gcm",
    );

    expect(headers.Authorization).toContain(keys.publicKey);
    expect(vapidKeysOf(seed)).toEqual(keys);
  },
);
