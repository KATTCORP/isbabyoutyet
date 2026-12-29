import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import type { ReactElement } from "react";
import satori, { init } from "satori/standalone";
import layoutWasm from "satori/layout.wasm";
import type { OgPictureOptions } from "./og-renderer";

/** Workers refuse to compile WebAssembly from bytes, so both take a module the deploy compiled. */
let ready: Promise<unknown> | null = null;

/** `og-renderer.ts` for Cloudflare Workers. */
export async function renderOgPng(element: ReactElement, opts: OgPictureOptions) {
  // `initWasm` throws the second time, so once per isolate.
  ready ??= Promise.all([init(layoutWasm), initWasm(resvgWasm)]);
  await ready;
  const svg = await satori(element, opts);
  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: opts.width } });
  const image = resvg.render();
  const png = image.asPng();
  // WebAssembly memory is not garbage-collected, and an isolate has 128 MB.
  image.free();
  resvg.free();
  return png;
}
