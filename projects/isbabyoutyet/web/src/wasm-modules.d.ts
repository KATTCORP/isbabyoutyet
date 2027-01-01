/** On Workers, importing a `.wasm` file gives the module the deploy compiled. */
declare module "@resvg/resvg-wasm/index_bg.wasm" {
  const compiled: WebAssembly.Module;
  export default compiled;
}

declare module "satori/layout.wasm" {
  const compiled: WebAssembly.Module;
  export default compiled;
}
