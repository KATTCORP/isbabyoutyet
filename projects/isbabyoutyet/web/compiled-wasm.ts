import { readFile } from "node:fs/promises";
import type { Plugin } from "vite";

/** Imports a `.wasm` file as a compiled module in Node, as Workers do. */
export function compiledWasm(): Plugin {
  return {
    enforce: "pre",
    async load(id) {
      if (!id.endsWith(".wasm")) {
        return null;
      }
      const bytes = (await readFile(id)).toString("base64");
      return `export default new WebAssembly.Module(Buffer.from("${bytes}", "base64"));`;
    },
    name: "compiled-wasm",
  };
}
