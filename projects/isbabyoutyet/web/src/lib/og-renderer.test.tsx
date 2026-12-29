import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, vi } from "vitest";

import { renderOgPng } from "./og-renderer";
import type { OgPictureOptions } from "./og-renderer";

test("draws a PNG of the asked size, more than once", async () => {
  const font = await readFile(join(import.meta.dirname, "og-image.test.font.ttf"));
  const opts: OgPictureOptions = {
    fonts: [{ data: font, name: "Nunito", style: "normal", weight: 700 }],
    height: 200,
    width: 400,
  };
  const card = (name: string) => (
    <div
      style={{
        background: "linear-gradient(90deg, #f1840b, #fff4e5)",
        color: "#3b2314",
        display: "flex",
        fontSize: 40,
        height: "100%",
        width: "100%",
      }}
    >
      {name}
    </div>
  );

  for (const name of ["Alba", "Åsa Örn"]) {
    const png = Buffer.from(await renderOgPng(card(name), opts));
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([opts.width, opts.height]);
  }
});

test("still draws when its file is loaded again, as a dev server does", async () => {
  const font = await readFile(join(import.meta.dirname, "og-image.test.font.ttf"));
  const opts: OgPictureOptions = {
    fonts: [{ data: font, name: "Nunito", style: "normal", weight: 700 }],
    height: 20,
    width: 40,
  };
  const card = <div style={{ display: "flex" }}>Alba</div>;
  await renderOgPng(card, opts);

  vi.resetModules();
  const reloaded = await import("./og-renderer");

  expect(reloaded.renderOgPng).not.toBe(renderOgPng);
  expect(
    Buffer.from(await reloaded.renderOgPng(card, opts))
      .subarray(1, 4)
      .toString(),
  ).toBe("PNG");
});
