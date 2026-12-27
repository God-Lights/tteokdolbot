import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export async function load(url, context, nextLoad) {
  if (url.endsWith(".wasm")) {
    const b = readFileSync(fileURLToPath(url)).toString("base64");
    return { format: "module", shortCircuit: true, source: `export default new WebAssembly.Module(Buffer.from("${b}", "base64"));` };
  }
  if (url.endsWith(".ttf")) {
    const b = readFileSync(fileURLToPath(url)).toString("base64");
    return { format: "module", shortCircuit: true, source: `const b = Buffer.from("${b}", "base64"); export default b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);` };
  }
  return nextLoad(url, context);
}
