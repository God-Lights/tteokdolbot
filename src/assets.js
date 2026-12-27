// Workers 번들용 바이너리(wasm/폰트). Node에서는 src/node-register.mjs 로더로 같은 import가 동작.
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
import font from "./vendor/NotoSansKR-subset-bold.ttf";
export { wasm, font };
