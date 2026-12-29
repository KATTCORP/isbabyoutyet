import { Resvg } from "@resvg/resvg-js";
import type { ReactElement } from "react";
import satori from "satori";
import type { SatoriOptions } from "satori";

export type OgPictureOptions = {
  fonts: SatoriOptions["fonts"];
  height: number;
  width: number;
};

/**
 * Draws `element` as a PNG, with resvg's native addon. Cloudflare Workers can't
 * load one: there, `#og-renderer` (`imports` in `package.json`) is
 * `og-renderer.workerd.ts`, the same versions as WebAssembly.
 */
export async function renderOgPng(element: ReactElement, opts: OgPictureOptions) {
  const svg = await satori(element, opts);
  return new Resvg(svg, { fitTo: { mode: "width", value: opts.width } }).render().asPng();
}
