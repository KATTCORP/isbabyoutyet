import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";

import { renderOgPng } from "./og-renderer";
import { renderOgPng as renderOgPngOnWorkers } from "./og-renderer.workerd";
import type { OgPictureOptions } from "./og-renderer";

test("Workers draw the same picture as Node, byte for byte", async () => {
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
    expect(Buffer.from(await renderOgPngOnWorkers(card(name), opts)).equals(png)).toBe(true);
  }
});
