// Spike S bench (P-002 §12). Each run measures one model in a fresh process so RSS is clean.
//   node bench.mjs tts <kokoro-int8|piper-amy-low> [threads]   → writes test utterances to ./out
//   node bench.mjs stt <moonshine-tiny|moonshine-base|whisper-base> [threads]
//   node bench.mjs vad
// Prints one JSON line (prefixed "RESULT ") for the driver.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { modelPath } from "./fetch-models.mjs";

const require = createRequire(import.meta.url);
const sherpa = require("sherpa-onnx-node");
const OUT = fileURLToPath(new URL("./out/", import.meta.url));
mkdirSync(OUT, { recursive: true });

// Utterances a studio user would say: project terms, identifiers, numbers.
export const PROMPTS = [
  "Open the checkout module and show me the discount decision table.",
  "Why does the auth service reject a refresh token after rotation?",
  "Approve change request forty two and run the conformance check.",
  "Show the sequence diagram for the Razorpay payment webhook.",
  "What test cases cover tenant ID isolation in Postgres?",
  "Deploy to staging after the Playwright suite passes.",
];
// Typical agent reply sentence (the `say` half of D11).
const REPLY = "The discount rule in row three overrides the coupon when the cart total is above five hundred.";

const mb = () => Math.round(process.memoryUsage().rss / 1e6);
const ms = (t) => Math.round(performance.now() - t);
const rss0 = mb();
const [mode, name, threadsArg] = process.argv.slice(2);
const numThreads = Number(threadsArg ?? 4);

function wer(ref, hyp) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
  const r = norm(ref), h = norm(hyp);
  const d = Array.from({ length: r.length + 1 }, (_, i) => [i, ...Array(h.length).fill(0)]);
  for (let j = 1; j <= h.length; j++) d[0][j] = j;
  for (let i = 1; i <= r.length; i++)
    for (let j = 1; j <= h.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
  return d[r.length][h.length] / r.length;
}

function ttsConfig(n) {
  const dir = modelPath(n);
  if (n.startsWith("kokoro"))
    return { model: { kokoro: { model: join(dir, existsSync(join(dir, "model.int8.onnx")) ? "model.int8.onnx" : "model.onnx"), voices: join(dir, "voices.bin"), tokens: join(dir, "tokens.txt"), dataDir: join(dir, "espeak-ng-data") }, numThreads, provider: "cpu" }, maxNumSentences: 1 };
  const onnx = join(dir, readdirSync(dir).find((f) => f.endsWith(".onnx")));
  return { model: { vits: { model: onnx, tokens: join(dir, "tokens.txt"), dataDir: join(dir, "espeak-ng-data") }, numThreads, provider: "cpu" }, maxNumSentences: 1 };
}

function sttConfig(n) {
  const dir = modelPath(n);
  const modelConfig = { numThreads, provider: "cpu", debug: 0 };
  if (n.startsWith("moonshine")) {
    Object.assign(modelConfig, {
      moonshine: { preprocessor: join(dir, "preprocess.onnx"), encoder: join(dir, "encode.int8.onnx"), uncachedDecoder: join(dir, "uncached_decode.int8.onnx"), cachedDecoder: join(dir, "cached_decode.int8.onnx") },
      tokens: join(dir, "tokens.txt"),
    });
  } else {
    Object.assign(modelConfig, {
      whisper: { encoder: join(dir, "base.en-encoder.int8.onnx"), decoder: join(dir, "base.en-decoder.int8.onnx"), language: "en", task: "transcribe" },
      tokens: join(dir, "base.en-tokens.txt"),
    });
  }
  return { featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig };
}

function runTts() {
  let t = performance.now();
  const tts = new sherpa.OfflineTts(ttsConfig(name));
  const loadMs = ms(t);
  const rssLoaded = mb();
  const runs = [];
  for (const [i, text] of [...PROMPTS, REPLY].entries()) {
    t = performance.now();
    const audio = tts.generate({ text, sid: 0, speed: 1.0 });
    const genMs = ms(t);
    const durMs = Math.round((audio.samples.length / audio.sampleRate) * 1000);
    runs.push({ text: text.slice(0, 40), genMs, durMs, rtf: +(genMs / durMs).toFixed(2) });
    if (i < PROMPTS.length) sherpa.writeWave(join(OUT, `${name}-${i}.wav`), { samples: audio.samples, sampleRate: audio.sampleRate });
  }
  const reply = runs.at(-1);
  return { mode, name, numThreads, loadMs, rssModelMb: rssLoaded - rss0, rssPeakMb: mb() - rss0, replyGenMs: reply.genMs, replyDurMs: reply.durMs, meanRtf: +(runs.reduce((a, r) => a + r.rtf, 0) / runs.length).toFixed(2), runs };
}

function decode(rec, wave) {
  const stream = rec.createStream();
  stream.acceptWaveform({ samples: wave.samples, sampleRate: wave.sampleRate });
  const t = performance.now();
  rec.decode(stream);
  const decMs = ms(t);
  return { text: rec.getResult(stream).text.trim(), decMs };
}

function runStt() {
  let t = performance.now();
  const rec = new sherpa.OfflineRecognizer(sttConfig(name));
  const loadMs = ms(t);
  const rssLoaded = mb();
  const runs = [];
  // Synthetic technical speech (generated by the TTS bench), then real read speech (LibriSpeech test wavs).
  for (const voice of ["kokoro-int8", "piper-amy-low"]) {
    PROMPTS.forEach((ref, i) => {
      const f = join(OUT, `${voice}-${i}.wav`);
      if (!existsSync(f)) return;
      const wave = sherpa.readWave(f);
      const { text, decMs } = decode(rec, wave);
      const durMs = Math.round((wave.samples.length / wave.sampleRate) * 1000);
      runs.push({ src: voice, ref, hyp: text, decMs, durMs, wer: +wer(ref, text).toFixed(2) });
    });
  }
  const tw = join(modelPath("moonshine-base"), "test_wavs");
  const trans = Object.fromEntries(readFileSync(join(tw, "trans.txt"), "utf8").trim().split("\n").map((l) => [l.split(" ")[0], l.slice(l.indexOf(" ") + 1)]));
  for (const f of ["0.wav", "1.wav"]) {
    const wave = sherpa.readWave(join(tw, f));
    const { text, decMs } = decode(rec, wave);
    const durMs = Math.round((wave.samples.length / wave.sampleRate) * 1000);
    runs.push({ src: "human", ref: trans[f], hyp: text, decMs, durMs, wer: +wer(trans[f], text).toFixed(2) });
  }
  const avg = (xs, k) => +(xs.reduce((a, r) => a + r[k], 0) / xs.length).toFixed(2);
  const tech = runs.filter((r) => r.src !== "human");
  const human = runs.filter((r) => r.src === "human");
  return {
    mode, name, numThreads, loadMs, rssModelMb: rssLoaded - rss0, rssPeakMb: mb() - rss0,
    techMeanDecMs: Math.round(avg(tech, "decMs")), techMaxDecMs: Math.max(...tech.map((r) => r.decMs)), techMeanWer: avg(tech, "wer"),
    humanMeanDecMs: Math.round(avg(human, "decMs")), humanMeanDurMs: Math.round(avg(human, "durMs")), humanMeanWer: avg(human, "wer"),
    runs,
  };
}

function runVad() {
  const minSilence = 0.3;
  const vad = new sherpa.Vad({ sileroVad: { model: modelPath("silero-vad"), threshold: 0.5, minSilenceDuration: minSilence, minSpeechDuration: 0.25, windowSize: 512 }, sampleRate: 16000, numThreads: 1, debug: 0 }, 30);
  const wave = sherpa.readWave(join(modelPath("moonshine-base"), "test_wavs", "0.wav"));
  const samples = new Float32Array(wave.samples.length + 16000); // + 1 s trailing silence
  samples.set(wave.samples);
  let chunkWorstMs = 0, firstSegmentAt = null;
  const t0 = performance.now();
  for (let i = 0; i + 512 <= samples.length; i += 512) {
    const t = performance.now();
    vad.acceptWaveform(samples.subarray(i, i + 512));
    chunkWorstMs = Math.max(chunkWorstMs, performance.now() - t);
    if (firstSegmentAt === null && !vad.isEmpty()) firstSegmentAt = i + 512;
  }
  const totalMs = ms(t0);
  // Detection delay in audio time: samples consumed past the real end of speech when the segment closed.
  const delayMs = firstSegmentAt === null ? null : Math.round(((firstSegmentAt - wave.samples.length) / 16000) * 1000);
  return { mode, minSilenceS: minSilence, audioMs: Math.round((samples.length / 16000) * 1000), processMs: totalMs, chunkWorstMs: +chunkWorstMs.toFixed(2), endDetectDelayMs: delayMs, rssPeakMb: mb() - rss0 };
}

const result = mode === "tts" ? runTts() : mode === "stt" ? runStt() : runVad();
console.log("RESULT " + JSON.stringify(result));
