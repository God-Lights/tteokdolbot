// Node(테스트/스크립트)에서 Workers 방식의 .wasm/.ttf import를 쓰기 위한 로더 등록
import { register } from "node:module";
register("./node-assets-hooks.mjs", import.meta.url);
