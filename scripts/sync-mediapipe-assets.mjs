import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const sourceDirectory = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const targetDirectory = join(root, "public", "mediapipe", "wasm");
const defaultLogger = 'var err=Module["printErr"]||console.error.bind(console);';
const scopedLogger = 'var err=Module["printErr"]||function(){if(arguments.length===1&&arguments[0]==="INFO: Created TensorFlow Lite XNNPACK delegate for CPU."){console.info(arguments[0])}else{console.error.apply(console,arguments)}};';

await mkdir(targetDirectory, { recursive: true });

for (const variant of ["vision_wasm_internal", "vision_wasm_nosimd_internal"]) {
  const source = await readFile(join(sourceDirectory, `${variant}.js`), "utf8");
  const occurrences = source.split(defaultLogger).length - 1;
  if (occurrences !== 1) {
    throw new Error(`Expected one MediaPipe stderr hook in ${variant}.js; found ${occurrences}.`);
  }
  await writeFile(join(targetDirectory, `${variant}.js`), source.replace(defaultLogger, scopedLogger));
  await copyFile(
    join(sourceDirectory, `${variant}.wasm`),
    join(targetDirectory, `${variant}.wasm`),
  );
}

console.info("Synchronized MediaPipe WASM assets; only the known XNNPACK INFO line is classified as info.");
