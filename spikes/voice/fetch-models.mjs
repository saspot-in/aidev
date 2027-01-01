// Downloads the spike's speech models into ~/.adekit/models (P-002 D16).
// Usage: node fetch-models.mjs [name ...]   (no names = default set; "bench" = models bench.mjs compares)
import { createWriteStream, existsSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { execFileSync } from "node:child_process";

export const MODELS_DIR = process.env.ADEKIT_MODELS_DIR ?? join(homedir(), ".adekit", "models");
const BASE = "https://github.com/k2-fsa/sherpa-onnx/releases/download";

// name -> release path. Archives extract to a folder with the archive's base name.
export const CATALOG = {
  "silero-vad": { path: "asr-models/silero_vad.onnx", file: "silero_vad.onnx" },
  "moonshine-tiny": { path: "asr-models/sherpa-onnx-moonshine-tiny-en-int8.tar.bz2" },
  "moonshine-base": { path: "asr-models/sherpa-onnx-moonshine-base-en-int8.tar.bz2" },
  "whisper-base": { path: "asr-models/sherpa-onnx-whisper-base.en.tar.bz2" },
  "whisper-small": { path: "asr-models/sherpa-onnx-whisper-small.en.tar.bz2" },
  "kokoro-fp32": { path: "tts-models/kokoro-en-v0_19.tar.bz2" },
  "kokoro-int8": { path: "tts-models/kokoro-int8-en-v0_19.tar.bz2" },
  "piper-amy-low": { path: "tts-models/vits-piper-en_US-amy-low.tar.bz2" },
  "piper-lessac-medium": { path: "tts-models/vits-piper-en_US-lessac-medium.tar.bz2" },
  "piper-ryan-medium": { path: "tts-models/vits-piper-en_US-ryan-medium.tar.bz2" },
  "piper-hfc_female-medium": { path: "tts-models/vits-piper-en_US-hfc_female-medium.tar.bz2" },
  "piper-hfc_male-medium": { path: "tts-models/vits-piper-en_US-hfc_male-medium.tar.bz2" },
  "piper-alba-medium": { path: "tts-models/vits-piper-en_GB-alba-medium.tar.bz2" },
  "piper-northern_english_male-medium": { path: "tts-models/vits-piper-en_GB-northern_english_male-medium.tar.bz2" },
};

const DEFAULT = ["silero-vad", "moonshine-base", "piper-hfc_male-medium"];
const BENCH = ["moonshine-tiny", "whisper-base", "kokoro-int8", "kokoro-fp32", "piper-amy-low", "piper-lessac-medium"]; // extra models used only by bench.mjs

export function modelPath(name) {
  const m = CATALOG[name];
  if (m.file) return join(MODELS_DIR, m.file);
  return join(MODELS_DIR, m.path.split("/").pop().replace(/\.tar\.bz2$/, ""));
}

async function fetchOne(name) {
  const m = CATALOG[name];
  if (!m) throw new Error(`unknown model "${name}". known: ${Object.keys(CATALOG).join(", ")}`);
  const target = modelPath(name);
  if (existsSync(target)) return console.log(`✓ ${name} (cached)`);
  const url = `${BASE}/${m.path}`;
  const tmp = join(MODELS_DIR, `${m.path.split("/").pop()}.part`);
  const t0 = Date.now();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(tmp));
  if (m.file) {
    execFileSync(process.platform === "win32" ? "cmd" : "mv", process.platform === "win32" ? ["/c", "move", "/y", tmp, target] : [tmp, target]);
  } else {
    const tar = process.platform === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
    execFileSync(tar, ["-xjf", tmp, "-C", MODELS_DIR]);
    rmSync(tmp);
  }
  console.log(`↓ ${name} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}` || process.argv[1].endsWith("fetch-models.mjs")) {
  mkdirSync(MODELS_DIR, { recursive: true });
  const args = process.argv.slice(2);
  const names = !args.length ? DEFAULT : args[0] === "bench" ? [...DEFAULT, ...BENCH] : args;
  console.log(`models dir: ${MODELS_DIR}`);
  for (const n of names) await fetchOne(n);
}
