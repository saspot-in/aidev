// Glossary correction after STT (P-002 §8.3). Offline Moonshine/Whisper have no hotword biasing,
// so project terms are restored by fuzzy-matching 1–3 word windows of the transcript against the
// spec glossary. Conservative threshold; the LLM still sees the raw transcript too.
const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function similarity(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[a.length][b.length] / Math.max(a.length, b.length);
}

// Rules learned in the spike: a span is only compared with a term of the same word count, or with a
// one-word term when the STT split it ("Razer Pay" → Razorpay); a span already containing the term is
// left alone (no eating neighbours); 0.8 threshold leaves near-homophones of common words
// ("posters" / Postgres) to the LLM, which has the context.
export function correct(text, glossary, threshold = 0.8) {
  const words = text.split(/\s+/).filter(Boolean);
  const out = [];
  const fixes = [];
  for (let i = 0; i < words.length; ) {
    let best = null;
    for (let n = 3; n >= 1 && !best; n--) {
      if (i + n > words.length) continue;
      const span = words.slice(i, i + n);
      const trail = span.at(-1).match(/[^A-Za-z0-9]+$/)?.[0] ?? "";
      const k = key(span.join(""));
      if (k.length < 4) continue;
      for (const term of glossary) {
        const tk = key(term);
        const termWords = term.split(/\s+/).length;
        if (termWords !== n && termWords !== 1) continue;
        if (k === tk || (n > 1 && k.includes(tk))) continue; // already right, or would eat a neighbour
        const s = similarity(k, tk);
        if (s >= threshold && (!best || s > best.s)) best = { n, term: term + trail, s, from: span.join(" ") };
      }
    }
    if (best) {
      out.push(best.term);
      fixes.push({ from: best.from, to: best.term, score: +best.s.toFixed(2) });
      i += best.n;
    } else out.push(words[i++]);
  }
  return { text: out.join(" "), fixes };
}
