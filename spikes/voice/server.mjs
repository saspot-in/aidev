// Spike S loop (P-002 §12 step 5): browser push-to-talk → local STT → glossary fix → local TTS echo.
// No LLM yet: the reply is an echo, so the timings shown are the local speech budget only.
//   node server.mjs   then open http://localhost:4317
// Env: STT=moonshine-base|moonshine-tiny|whisper-base  TTS=<default Piper voice>  THREADS=4
// Voices: every installed Piper model (~/.adekit/models/vits-piper-*) plus the OS's local voices, which the
// browser speaks itself (engine "system": the server sends text, not audio). Online browser voices are
// filtered out in the page, so text never leaves the machine either.
import { createServer } from "node:http";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { WebSocketServer } from "ws";
import { MODELS_DIR, modelPath } from "./fetch-models.mjs";
import { correct } from "./glossary.mjs";

const require = createRequire(import.meta.url);
const sherpa = require("sherpa-onnx-node");
const PORT = 4317;
const STT = process.env.STT ?? "moonshine-base";
const TTS = process.env.TTS ?? "piper-hfc_male-medium";
const numThreads = Number(process.env.THREADS ?? 4);
// Stand-in for spec/product.md glossary.
const GLOSSARY = ["Razorpay", "Postgres", "Playwright", "conformance", "tenant ID", "webhook", "checkout", "staging", "Kubernetes", "Supabase"];

function makeRecognizer() {
  const dir = modelPath(STT);
  const modelConfig = { numThreads, provider: "cpu", debug: 0 };
  if (STT.startsWith("moonshine")) {
    modelConfig.moonshine = { preprocessor: join(dir, "preprocess.onnx"), encoder: join(dir, "encode.int8.onnx"), uncachedDecoder: join(dir, "uncached_decode.int8.onnx"), cachedDecoder: join(dir, "cached_decode.int8.onnx") };
    modelConfig.tokens = join(dir, "tokens.txt");
  } else {
    modelConfig.whisper = { encoder: join(dir, "base.en-encoder.int8.onnx"), decoder: join(dir, "base.en-decoder.int8.onnx"), language: "en", task: "transcribe" };
    modelConfig.tokens = join(dir, "base.en-tokens.txt");
  }
  return new sherpa.OfflineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig });
}

// Installed Piper voices: folder vits-piper-<lang>-<name>-<quality> → id "piper-<name>-<quality>".
function piperVoices() {
  if (!existsSync(MODELS_DIR)) return [];
  return readdirSync(MODELS_DIR)
    .filter((d) => d.startsWith("vits-piper-"))
    .map((d) => {
      const [lang, ...rest] = d.replace("vits-piper-", "").split("-");
      return { id: `piper-${rest.join("-")}`, dir: join(MODELS_DIR, d), lang: lang.replace("_", "-"), label: `${rest.join(" ").replace(/_/g, " ")} (${lang.replace("_", "-")})` };
    });
}

const ttsCache = new Map(); // voice id → OfflineTts, loaded on first use
function getTts(id) {
  if (ttsCache.has(id)) return ttsCache.get(id);
  const v = piperVoices().find((x) => x.id === id);
  if (!v) throw new Error(`voice not installed: ${id}`);
  const onnx = readdirSync(v.dir).find((f) => f.endsWith(".onnx"));
  const t0 = performance.now();
  const tts = new sherpa.OfflineTts({ model: { vits: { model: join(v.dir, onnx), tokens: join(v.dir, "tokens.txt"), dataDir: join(v.dir, "espeak-ng-data") }, numThreads, provider: "cpu" }, maxNumSentences: 1 });
  tts.generate({ text: "Ready.", sid: 0, speed: 1.0 }); // warm-up: the first generate after load is ~2x slower
  console.log(`loaded voice ${id} in ${Math.round(performance.now() - t0)}ms (incl. warm-up), RSS ${mb()}MB`);
  ttsCache.set(id, tts);
  return tts;
}

const mb = () => Math.round(process.memoryUsage().rss / 1e6);
const rssStart = mb();
let t = performance.now();
const recognizer = makeRecognizer();
getTts(TTS);
console.log(`loaded STT=${STT} TTS=${TTS} threads=${numThreads} in ${Math.round(performance.now() - t)}ms, RSS +${mb() - rssStart}MB`);

const page = readFileSync(new URL("./public/index.html", import.meta.url));
const http = createServer((req, res) => {
  if (req.url === "/" || req.url === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(page);
  }
  res.writeHead(404).end();
});

const wss = new WebSocketServer({ server: http });
wss.on("connection", (ws) => {
  let chunks = [];
  let sampleRate = 48000;
  let turn = 0; // increments on every new utterance; stale TTS sentences are dropped (barge-in)

  let voice = { engine: "piper", id: TTS, speed: 1.0 };
  const send = (obj) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(obj));
  send({ type: "voices", piper: piperVoices().map(({ id, label, lang }) => ({ id, label, lang })), defaultId: TTS });

  // Speak a reply sentence by sentence; stop if the user starts a new turn (barge-in).
  async function speak(reply, myTurn, tEnd) {
    const sentences = reply.match(/[^.!?]+[.!?]+/g) ?? [reply];
    for (const [i, raw] of sentences.entries()) {
      const sentence = raw.trim();
      if (myTurn !== turn) return;
      if (voice.engine === "system") {
        send({ type: "say", index: i, text: sentence, sinceEndMs: Math.round(performance.now() - tEnd) });
        continue;
      }
      const t0 = performance.now();
      const audio = getTts(voice.id).generate({ text: sentence, sid: 0, speed: voice.speed });
      const ttsMs = Math.round(performance.now() - t0);
      if (myTurn !== turn) return;
      send({ type: "audio", index: i, sampleRate: audio.sampleRate, ttsMs, sinceEndMs: Math.round(performance.now() - tEnd) });
      ws.send(Buffer.from(audio.samples.buffer, audio.samples.byteOffset, audio.samples.byteLength));
      await new Promise((r) => setImmediate(r)); // let a barge-in "start" message through between sentences
    }
  }

  ws.on("message", async (data, isBinary) => {
    if (isBinary) return chunks.push(new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
    const msg = JSON.parse(data.toString());
    if (msg.type === "voice") {
      voice = { engine: msg.engine === "system" ? "system" : "piper", id: msg.id ?? voice.id, speed: Number(msg.speed) || 1.0 };
      if (voice.engine === "piper") {
        try { getTts(voice.id); } catch (e) { return send({ type: "error", message: e.message }); }
      }
      return send({ type: "voice-ok", voice });
    }
    if (msg.type === "preview") {
      turn++;
      return speak("Hi, this is the voice you picked. I will read answers and summaries to you like this.", turn, performance.now());
    }
    if (msg.type === "start") {
      turn++;
      chunks = [];
      sampleRate = msg.sampleRate;
      return;
    }
    if (msg.type !== "stop") return;

    const myTurn = turn;
    const tEnd = performance.now();
    const total = chunks.reduce((n, c) => n + c.length, 0);
    const samples = new Float32Array(total);
    let off = 0;
    for (const c of chunks) samples.set(c, off), (off += c.length);
    const audioMs = Math.round((total / sampleRate) * 1000);
    if (audioMs < 300) return send({ type: "transcript", raw: "", text: "", audioMs, sttMs: 0, fixes: [] });

    const stream = recognizer.createStream();
    stream.acceptWaveform({ samples, sampleRate });
    recognizer.decode(stream);
    const raw = recognizer.getResult(stream).text.trim();
    const sttMs = Math.round(performance.now() - tEnd);
    const { text, fixes } = correct(raw, GLOSSARY);
    send({ type: "transcript", raw, text, fixes, audioMs, sttMs, rssMb: mb() });

    // Echo reply (no LLM in the spike), spoken sentence by sentence so the first audio leaves early.
    const reply = text ? `I heard: ${/[.!?]$/.test(text) ? text : `${text}.`} That took ${sttMs} milliseconds to understand.` : "I didn't catch that.";
    await speak(reply, myTurn, tEnd);
  });
});

http.listen(PORT, "127.0.0.1", () => console.log(`open http://localhost:${PORT}  (hold SPACE or the button to talk)`));
