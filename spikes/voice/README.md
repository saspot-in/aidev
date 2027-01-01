# Spike S: local voice loop (P-002 §12)

Measures local speech-to-text, text-to-speech and voice activity detection on the hardware floor
(16 GB laptop, integrated GPU only). No LLM yet: the browser loop echoes what it heard, so the
numbers are the local speech budget only. Results are recorded in `.ai/plans/active/P-002-ade.md` §12.

```bash
npm install
npm run models            # default set: VAD, Moonshine base, Piper hfc male (~500 MB into ~/.adekit/models)
node fetch-models.mjs bench   # plus the models bench.mjs compares (~1.5 GB total)
npm run serve             # open http://localhost:4317, hold Space, speak, release
```

Bench, one model per process so memory is clean:

```bash
node bench.mjs tts piper-lessac-medium   # writes test utterances to out/
node bench.mjs stt moonshine-base
node bench.mjs vad
```

Server env: `STT=moonshine-base|moonshine-tiny|whisper-base`, `TTS=<default Piper voice id>`, `THREADS=4`. The page has a voice picker: every installed Piper voice plus this computer's local OS voices (online browser voices are hidden). More Piper voices: `node fetch-models.mjs piper-ryan-medium piper-alba-medium ...` (list in `fetch-models.mjs`).

`sherpa-onnx-node` is pinned to 1.13.8: the 2.x line removed the built-in espeak phonemizer, so
Piper and English Kokoro need a lexicon or an external phonemizer there (open question in P-002 §14).
