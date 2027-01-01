import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import type { ReactElement } from "react";
import satori, { init } from "satori/standalone";
import layoutWasm from "satori/layout.wasm";
import type { SatoriOptions } from "satori/standalone";

export type OgPictureOptions = {
  fonts: SatoriOptions["fonts"];
  height: number;
  width: number;
};

/** Runs `start` once per isolate, and again only if it failed. */
function once(start: () => Promise<void>) {
  let started: Promise<void> | null = null;
  return async () => {
    const attempt = (started ??= start());
    try {
      await attempt;
    } catch (error) {
      if (started === attempt) {
        started = null;
      }
      throw error;
    }
  };
}

// Workers refuse to compile WebAssembly from bytes, so both take a module the
// deploy compiled. Each on its own: `initWasm` throws once it has succeeded.
const startSatori = once(() => init(layoutWasm));
const startResvg = once(async () => {
  try {
    await initWasm(resvgWasm);
  } catch (error) {
    // Tests and `vite dev` can load this file again while resvg stays started.
    if (!String(error).includes("Already initialized")) {
      throw error;
    }
  }
});

/** Draws `element` as a PNG. */
export async function renderOgPng(element: ReactElement, opts: OgPictureOptions) {
  await Promise.all([startSatori(), startResvg()]);
  const svg = await satori(element, opts);
  // WebAssembly memory is not garbage-collected, and an isolate has 128 MB.
  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: opts.width } });
  try {
    const image = resvg.render();
    try {
      return image.asPng();
    } finally {
      image.free();
    }
  } finally {
    resvg.free();
  }
}
