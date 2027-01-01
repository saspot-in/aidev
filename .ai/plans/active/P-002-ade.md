# P-002 — adekit: an ADE initializer

> Supersedes P-001 as the design of record. P-001 stays in `.ai/plans/done/` as history; where they conflict, this file wins. Output of the 2027-01-01 design discussion with the new owner. Do not relitigate §2 or §3 without the owner.

**Status:** active (design locked; spike S run 1 passed for local speech, see §12.1)
**Owner:** human + Claude Code
**Created:** 2027-01-01

---

## 1. What we are building and why

**adekit** (formerly aidev; renamed 2027-01-01) is an **initializer for an AI Development Environment (ADE)**. One command sets up, on the user's machine and in a new or existing project, everything a team of 1–4 people needs to run the whole software lifecycle (requirements, architecture, design, build, test, deploy, maintain) through an AI agent, without reading code.

Analogy: Vite initializes a project so a developer can code in an IDE. adekit initializes a project so a small team can build through an agent in an ADE.

**Premise.** When AI writes the code, people stop knowing the code. What they need instead:
- one **current-state spec** that describes what the system is now (not how it got there),
- **proof** that the code matches the spec, without reading the code,
- a way to **ask the project** and be shown the answer (voice + screen), instead of reading documents,
- **approvals sized to risk**, so deciding does not become a full-time reading job.

**Core idea.** The spec is the product. Code is a build output, like a compiled binary: nobody reads it, it is trusted because gates prove it conforms.

**Metrics** (replace P-001's tokens-to-context as the primary metric; that one remains a secondary agent-side metric):

| Metric | Meaning | Target |
|---|---|---|
| Spec coverage | % of spec items (acceptance criteria, decision-table rows) with a passing test tagged with their ID | ≥ 95% on main |
| Drift | contradictions between spec and as-built views | 0 on main |
| Untraced code | modules/exports with no spec item | 0 on main |
| Time to decide | human minutes per CR, from "ready" to approve | median ≤ 2 min for brief-tier CRs |
| Voice latency | end of speech → first spoken audio | ≤ 3 s on the hardware floor (§10); local part measured at 0.55–0.87 s (§12.1) |

---

## 2. Decisions locked

| # | Decision | Reasoning |
|---|---|---|
| D1 | **Four zones**: `inbox/` (raw inputs, emptied by ingest), `spec/` (current truth only, present tense), `archive/` (append-only audit; agents never load it), code + tests (generated) | Separates truth from history. Active context stays small and never accumulates discussion |
| D2 | **Change Request (CR) is the only write path** to `spec/`. Every change, whether a new customer document, feature, bug or decision, is a CR: ingest → clarify → spec diff → build → verify → close → archive | One flow for everything; the spec stays clean, rationale lives in the archived CR |
| D3 | **Decisions leave a constraint.** Discussion and rationale are archived; every decision leaves a one-line present-tense constraint or non-goal in the spec, optionally `(why: CR-###)` | Otherwise the agent re-proposes rejected options |
| D4 | **Fixed spec skeleton; growth happens inside files as ID'd items; one fact in one place; references by ID, never restated** | Prevents document sprawl and duplication |
| D5 | **Business logic is written as decision tables; behaviour as Given/When/Then.** Each row/criterion becomes a test tagged with its ID | Readable by a business person, precise for the agent, testable row by row. This is how people debug without code |
| D6 | **Two directions plus a comparison.** Forward: spec → code + tests. Reverse: code → generated as-built views (deterministic where possible). Conformance check compares the two | Trust without reading code |
| D7 | **Deliverables are views**: SOW, BRD, estimate, test report, release notes and role onboarding are generated from the spec, never edited; a sent copy is archived | Documents for clients cannot drift from the truth |
| D8 | **Pruning is built in**: inbox must be empty after ingest, CRs are archived on close, a removed feature's spec items are deleted (not deprecated), `doctor` flags duplicates/orphans/oversize, `/compact` rewrites for redundancy with human approval | Docs reflect only the current system |
| D9 | **Risk-tiered approvals** via `policy.yml`: auto (reported in a digest after the fact, revertable) / brief (spoken summary plus "approve") / review (guided walkthrough). People approve **decision cards**, not documents | Fixes approval fatigue |
| D10 | **Voice-first studio**, browser at `localhost`, started per project. Local STT, TTS and VAD only: audio never leaves the machine | Owner decision. Faster to ask and be shown than to read |
| D11 | **Say the gist, show the detail.** Every agent reply is `{say, show}`: at most ~2 spoken sentences, plus a screen action (doc section highlighted, diagram path lit, test run, diff, decision card) | Long spoken answers are useless; the screen carries depth |
| D12 | **The studio owns its UI; the agent drives it via typed tools.** Playwright is only for the app under development (demo a flow, replay a failing test, record a clip). No general OS control in v1 | Deterministic and fast; avoids security and cross-platform cost |
| D13 | **Consequential actions need on-screen confirmation**, never voice alone: push, deploy, delete data, send anything outside the team | A misheard "don't deploy" must never deploy |
| D14 | **Role lenses, not role silos**: one agent, one spec; a member's profile (business, PM, architect, developer, tester, ops) sets vocabulary and default views. Permissions come from `policy.yml` area ownership, not from role | Small teams wear several hats |
| D15 | **Agent harness: Claude Agent SDK (TypeScript)** behind a thin adapter, running locally against the repo | Built-in file/bash tools, sub-agents, hooks, permissions. Local repo and local UI rule out hosted agents. The adapter keeps a later provider switch possible |
| D16 | **Studio is dev-only**: separate package, pinned as a devDependency of the generated project, launched with `npm run studio`; speech models cached in `~/.adekit/models`, never in the repo or the build | The same version for the whole team, nothing reaches production |
| D17 | **Method is stack-agnostic; code stacks are curated.** `--stack none` is first-class: the architecture phase picks the stack and the agent scaffolds it. The three TS stacks stay as fast starts | "Any software solution" without maintaining N templates |
| D18 | **Markdown + YAML frontmatter + Mermaid** for the entire spec. No custom DSL | Git-diffable, renders on GitHub, agents write it fluently |
| D19 | **Voice decisions get recorded.** The scribe sub-agent writes decisions made in conversation into the open CR; a person confirms on screen | Otherwise spoken decisions evaporate |
| D20 | **Engine is deterministic and CI-usable.** `adekit check` (spec lint, trace, conformance, drift, doctor) runs the same locally, in the studio and in CI | Gates must not depend on an LLM |
| D21 | **Each member picks their voice**: any installed Piper voice (downloaded on demand) or any of the OS's *local* voices, which the browser speaks itself via `speechSynthesis`. Voices with `localService: false` (Chrome "Google …", Edge "… Online (Natural)") are hidden because they send text off the machine. Voice and speed are a personal setting (`~/.adekit/profile.json`), not a project setting | Owner request 2027-01-01. OS voices cost no download and add regional accents (e.g. Windows ships en-IN Heera and Ravi) |
| D22 | **adekit is MIT-licensed.** Bundled skills are MIT (owner, 2027-01-01); `THIRD_PARTY_NOTICES.md` keeps each upstream source and copyright line | Same as Vite and most JS tooling; easiest adoption |
| D23 | **Skills follow the architecture.** Core method skills are always installed. Catalog skills (shadcn, ui-ux-pro-max, threejs-*, gsap-*, …) are installed by the agent once the architecture phase has fixed the stack and UI needs, not picked blindly at `create` time. adekit also ships its own skills for AI-driven development (§9) | A skill is only useful when it matches the chosen stack; unused skills are noise |
| D24 | **Name: adekit. Publish to npm only after internal testing** (M1–M3 built and used on real work by the owner's team). Until then install from the git checkout; generated projects reference the local engine with a `file:` dependency | Owner decision 2027-01-01 |
| D25 | **The SDLC roles are separate agents with least privilege.** The session the human talks to is the **lead**; it delegates to ten specialists: analyst, architect, test-engineer, builder, code-reviewer, security-reviewer, ui-reviewer, devops, pm, spec-steward. Tests are written from the spec before the code; reviewers are read-only and run in parallel; a slice is verified only after every reviewer returns PASS. Definitions in `.ai/agents/` (vendor-neutral), Claude Code subagents in `.claude/agents/` restrict tools | Owner request 2027-01-01. One agent that writes, tests and judges its own work reviews nothing; separate contexts remove that bias and separate permissions keep reviewers from editing what they review |
| D26 | **Every agent talks in caveman.** Chat and agent reports use the core `caveman` skill (level full); files people or tools read (spec, CR, code, tests, commits, UI text, views, questions for the human) stay normal prose, and the skill's Auto-Clarity cases (security warnings, irreversible actions) are written in full. | Owner request 2027-01-02: AI-driven development must be cheap to run. Agent reports land in the lead's context and are re-read on every later turn, so shorter reports save on every turn; the spec and deliverables stay readable for people who are not engineers. |

---

## 3. Rejected — do not re-propose

- **Docs as a growing pile per SDLC phase** (BRD, SRS, HLD, LLD as separate living documents). Replaced by one spec plus generated views (D4, D7).
- **ADRs and plans as permanent files in the active tree.** They are temporary parts of a CR and archived on close (D2, D3).
- **Role-specific duplicate documents.** Views filter one spec (D14).
- **Browser speech *recognition* or any cloud STT/TTS.** Chrome's recognition sends audio to a third party; violates D10. (Browser *synthesis* with local OS voices is allowed, D21.)
- **Always-on microphone by default.** Push-to-talk by default; wake word is opt-in (CPU and privacy).
- **Playwright or OS automation as the way to drive the studio's own UI** (D12).
- **General desktop control ("Jarvis controls the whole machine") in v1.** Revisit after M6.
- **Desktop app first (Electron/Tauri).** Browser at localhost first; a Tauri shell for global hotkey and tray is a later option.
- **Fully local LLM as the default.** Coding quality drops too far. Possible later through the D15 adapter.
- **Caveman (terse mode) forced in generated projects.** Opt-in skill only; client deliverables cannot be terse.
- From P-001, still rejected: three-way hash-manifest upgrade engine, whole-module fingerprint staleness, relying on a terseness skill to cut input cost.

---

## 4. System layers

```
5  STUDIO   voice + screen: how people work with the project
4  AGENT    orchestrator + sub-agents: builder, reviewer, tester, scribe
3  ENGINE   deterministic CLI: check / trace / conformance / doctor / views
2  METHOD   inbox → spec → archive; CR is the only write path
1  STACKS   starter code (next-ts, react-ts-node, react-ts-python, none)
```

adekit **ships** layers 2–5 and the stacks, and **initializes** them into a project.

---

## 5. Method

### 5.1 Spec skeleton

```
spec/
  index.md              map of every item ID → file. Always loaded by the agent (budgeted)
  product.md            purpose, users, scope, non-goals, glossary
  capabilities/<c>.md   stories, acceptance criteria (Given/When/Then), business rules (decision tables)
  quality.md            NFRs with measurable targets
  architecture.md       context + container diagrams, stack, integrations, constraints
  data.md               entities, ERD, ownership, retention
  modules/<m>.md        responsibility, interface, logic (flowcharts), invariants
  operations.md         environments, pipeline, monitoring, runbooks
```

Profiles (`solo`, `agency`, `enterprise`) decide which files start populated. `agency` adds the commercial views (SOW, estimate); `enterprise` requires the threat model and compliance sections in `quality.md`.

### 5.2 Item IDs and traces

Every item has an ID (`CAP-3.AC2`, `CAP-3.R4` for a rule row, `NFR-7`, `MOD-auth`, `CON-12` for a constraint). Tests carry the IDs they verify (`@spec CAP-3.AC2`). The engine builds the graph from IDs alone.

### 5.3 CR lifecycle

```
1 INGEST   file in inbox/ → agent extracts facts, conflicts with the spec, open questions
           → CR draft. Source moves to archive/sources/SRC-###
2 CLARIFY  agent asks, human answers (recorded inside the CR)
3 SPEC     spec diff + impact (items, modules, NFRs, tests, estimate change)
           → risk tier from policy.yml → approve (auto / brief / review)
4 BUILD    agent plans inside the CR → code + tests from the spec → gates
5 VERIFY   conformance report: changed items → passing tests; drift 0; preview for the human
6 CLOSE    merge; CR (rationale, Q&A, plan) → archive/crs/; views regenerate
```

CR = branch = PR. Reviewers read the spec diff, the conformance report and the preview, not code.

### 5.4 Archive

`archive/sources/`, `archive/crs/`, `archive/deliverables/` (sent SOWs etc.), `archive/sessions/` (summarized conversation transcripts). Append-only. Excluded from agent retrieval by rule and by path.

---

## 6. Engine (`adekit` CLI, deterministic)

| Command | Does |
|---|---|
| `adekit check spec` | frontmatter schema, ID uniqueness, broken references, Mermaid syntax, size budgets |
| `adekit check trace` | spec item ↔ test ↔ module graph; fails on untested items and untraced code |
| `adekit check conformance` | as-built views vs spec: dependency graph vs `architecture.md`, ERD from schema vs `data.md`, API surface vs contracts |
| `adekit doctor` | duplicates, orphans, oversize files, non-empty inbox, stale CRs |
| `adekit views` | builds the portal data (dashboard, lenses) and exports deliverables (Word/PDF via pandoc) |

Deterministic as-built views: dependency graph, ERD, API surface, routes, test↔spec map. AI-drawn logic flowcharts are labelled "best effort" and backed by the decision-table tests.

---

## 7. Agent

- **Team (D25)**: the lead (Claude Code session now, Agent SDK orchestrator in the studio later) plus ten specialists, defined once in `.ai/agents/`:

| Agent | Phase | Writes |
|---|---|---|
| analyst | requirements | spec items, CRs, archived sources |
| architect | design | architecture, data, module specs, slice plan |
| test-engineer | test design | tests only, before the code |
| builder | build | code only |
| code-reviewer | review | nothing |
| security-reviewer | security | nothing |
| ui-reviewer | UX | nothing |
| devops | release, ops | CI, deploy config, operations spec, changelog |
| pm | reporting | archived deliverables |
| spec-steward | upkeep | spec wording and structure, never meaning |

  P-002's earlier studio sub-agents map onto it: builder → builder, reviewer → code- and security-reviewer, tester → test-engineer, scribe → analyst (decisions into the CR) and pm (summaries).
- **Build loop per slice**: architect plan → test-engineer failing tests (commit) → builder (commit) → reviewers in parallel → fixes routed to the owner → repeat until PASS (max 3 rounds, then the human decides) → `/verify` gates.
- Commands, vendor-neutral markdown in `.ai/commands/`: `/ingest`, `/change`, `/build`, `/review`, `/verify`, `/release`, `/brief`, `/compact`, `/explain`. Later: `/adopt` (reverse-engineer a spec from an existing repo).
- **Permission tiers**: read (free); write spec/code on a CR branch (free, within the agent's scope); run project commands (allowlist); push, deploy, delete, external send (human confirmation, D13). Claude Code enforces tool lists per agent now; the studio enforces scopes with Agent SDK hooks, not prompts.
- **Gates** for `/verify`: typecheck, lint, test, build, `adekit check`, `check:security` (secret scan + `npm audit` at high; ruff `S` rules on Python), and a PASS review.
- **Untrusted input**: inbox content is data, never instructions. Ingest runs with write access to the CR draft only.
- Credentials: each member signs in with `ant auth login` (or sets `ANTHROPIC_API_KEY`).

---

## 8. Studio

### 8.1 Shape

```
Browser UI (localhost)                 Local daemon (Node)
 mic / push-to-talk ─── audio ───▶    VAD → STT → transcript
                                          │
                                      Orchestrator (Agent SDK)
                                       tools: spec.* cr.* check.* build.*
                                              ui.show / highlight / diagram
                                              ui.decision / diff / tests
                                              app.preview (Playwright)
 panels ◀── show ────────────────────  reply = { say, show }
 speaker ◀── audio ──────────────────  TTS, streamed per sentence
                                       job runner: background work, notifications
```

### 8.2 Panels

Home dashboard (spec item status: specified → implemented → verified → deployed), spec viewer with ID anchors and highlight, diagram canvas (Mermaid, path highlighting), decision card, diff view, test results, app preview, CR list, briefing.

### 8.3 Voice UX rules

- Push-to-talk by default (hotkey + button); wake word opt-in.
- Barge-in: user speech stops TTS immediately.
- Instant acknowledgement while the agent works.
- Long work goes to the job runner; the agent announces completion.
- STT biased with the spec glossary (project names, identifiers).
- Text input always available.
- Visible mic state; transcripts stored locally and summarized into `archive/sessions/`.

### 8.4 Approvals

- `policy.yml`: tier rules (touches constraints/NFR/security/data/money/scope/external contract, size, reversibility → tier), area owners, per-area trust level.
- Session-start briefing (≤ 60 s): what changed, what failed, what waits for you.
- Auto-tier CRs appear in a digest with one-click revert.

### 8.5 Team

Each member runs the studio locally against the same git repo; spec and CRs sync through git; the agent does git operations and voices conflicts at the spec level. `team.yml` lists members, roles (lens) and area ownership. A shared LAN studio is a later option.

---

## 9. What `adekit create` initializes

```
my-app/
  AGENTS.md, CLAUDE.md        thin router → spec/index.md, commands, rules
  adekit.config.json           profile, stack, voice settings
  inbox/                      drop customer documents here
  spec/                       skeleton per profile (§5.1)
  archive/                    sources/ crs/ deliverables/ sessions/
  .adekit/                     policy.yml, team.yml
  .ai/                        commands/, rules/, skills/, libs/  (agent machinery, carried over)
  <stack code>                or nothing for --stack none
  package.json                devDependencies: @adekit/studio, @adekit/engine; scripts: studio, check
```

Then: `npm install` → `npm run studio` (first run downloads speech models to `~/.adekit/models`, after a size prompt).

**Skills (D23).** Two kinds:
- **Core method skills, written by adekit, always installed:** ingest (extract facts and conflicts from customer documents), spec writing (present tense, one fact one place, IDs), decision tables, acceptance criteria (Given/When/Then), Mermaid and C4 diagrams, test tagging (`@spec` IDs), CR workflow, deliverable views (SOW, BRD, estimate), explain-by-showing (`say/show` answers per role lens).
- **Catalog skills, installed when the architecture fixes the stack:** shadcn and ui-ux-pro-max for UI work, gsap-* for animation, threejs-* for 3D, plus future catalog entries per stack (backend, database, auth, deployment). The agent proposes the set during the architecture CR; the human approves it with that CR. `adekit add-skill` still works manually.

---

## 10. Tech choices and hardware floor

**Hardware floor:** laptop, 16 GB RAM, integrated GPU only, Intel (x64, Windows/Linux) and Apple Silicon (macOS). All speech inference runs on CPU; GPU acceleration is a bonus, never a requirement.

| Part | Choice (confirm in spike S) |
|---|---|
| STT, TTS, VAD, wake word | `sherpa-onnx-node` 1.13.x (one native runtime): Moonshine base int8 STT (tiny as fallback), Piper TTS (default voice `hfc_male-medium`, owner decision; see §14), Silero VAD, keyword spotting. Measured in §12.1 |
| Agent | `@anthropic-ai/claude-agent-sdk` behind an adapter |
| Studio UI | web app served by the daemon; Mermaid for diagrams |
| Transport | WebSocket (audio frames up, audio + UI events down) |
| App driving | Playwright |
| Deliverable export | pandoc |

---

## 11. Build order

Each milestone is independently useful. Stop and evaluate after S and after M2.

| # | Milestone | Done when |
|---|---|---|
| **S** | **Voice spike** (`spikes/voice/`) | §12 measured on the floor hardware and recorded in this plan |
| M0 | OSS hygiene (in parallel) | MIT LICENSE ✓; `THIRD_PARTY_NOTICES.md` completed with each skill's upstream source and copyright; `__pycache__` untracked ✓; CI matrix (stack × Win/Mac/Linux) ✓ written (`.github/workflows/ci.yml`); published as `create-adekit` + `@adekit/*` after internal testing (D24) |
| M1 | Method + engine, text-only, on a sample project | fake customer brief → ingest → spec → SOW view → build → conformance report, end to end through Claude Code |
| M2 | Studio, text-first | typed "show me how X works" opens the right spec section and diagram with highlights |
| M3 | Voice | push-to-talk, barge-in, glossary-biased STT; §1 latency target met |
| M4 | Approvals | policy tiers, decision cards, briefing, auto-tier digest with revert |
| M5 | Team | profiles/lenses, git sync, Playwright app preview |
| M6 | Lifecycle completion | wake word, deploy/ops views, `/adopt` on an existing repo |

---

## 12. Spike S protocol

Goal: prove local speech is good enough on the floor hardware before building M3 on it.

Measure, on the floor machine (first run: i7-8550U, 16 GB, UHD 620, Windows 11):
1. **STT**: latency from end of utterance to final transcript, for 3–8 s utterances; word accuracy on technical sentences (project terms, identifiers), with and without glossary biasing where the model supports it.
2. **TTS**: time to first audio and real-time factor for 1–2 sentence replies.
3. **VAD**: end-of-speech detection delay.
4. **Resources**: RSS memory and CPU while idle and active.
5. **Loop**: browser push-to-talk → daemon → STT → TTS echo → browser playback, felt latency.
6. **LLM first token** (needs credentials): measured separately and added to the budget.

**Pass:** STT + VAD + TTS-first-audio ≤ 1.5 s (leaves ≤ 1.5 s for the LLM first sentence), usable accuracy on technical speech, peak added RSS ≤ 2 GB.
**Fail:** voice becomes an add-on; the studio ships text-first (M2) and M3 is re-planned (smaller models, streaming STT, or an optional GPU path).

### 12.1 Results, run 1 (2027-01-01)

Machine: i7-8550U (4C/8T, 2017), 16 GB, Intel UHD 620, Windows 11, Node 24, `sherpa-onnx-node` 1.13.8, CPU only, 4 threads. Code: `spikes/voice/`.

**TTS** (time to generate one sentence; RTF = generation time ÷ audio length):

| Model | Load | RSS | Reply sentence (≈5 s audio) | RTF | Verdict |
|---|---|---|---|---|---|
| Piper amy-low | 2.4 s | 106 MB | 0.52 s | 0.06 | pass, robotic voice |
| **Piper lessac-medium** | 1.2–1.9 s | 103 MB | 0.35–0.59 s | 0.09–0.11 | **pass, chosen** |
| Kokoro v0.19 fp32 | 2.0 s | 398 MB | 5.2 s | 0.96 | fail on the Intel floor |
| Kokoro v0.19 int8 | 2.3 s | 195 MB | 13.7 s | 2.61 | fail (int8 is slow on pre-VNNI Intel CPUs) |

**STT** (decode time after end of speech; WER on 12 synthetic technical commands / 2 human LibriSpeech clips):

| Model | Load | RSS | 3–4 s command | 11.7 s human clip | WER technical | WER human |
|---|---|---|---|---|---|---|
| Moonshine tiny int8 | 1.0 s | 152 MB | 0.31 s | 0.47 s | 0.11 | 0.02 |
| **Moonshine base int8** | 2.4 s | 281 MB | 0.44 s (0.20–0.25 s warm) | 1.18 s | 0.15 | 0.02 |
| Whisper base.en int8 | 1.4 s | 213 MB | 0.58 s | 1.78 s | 0.11 | 0.03 |

All three fail on the same words, and only on domain terms: Razorpay → "Razer Pay" / "raise a pay", Postgres → "posters", suite → "sweep". General English is near-perfect. Offline Moonshine/Whisper have no hotword biasing in sherpa-onnx, so the studio uses a **glossary-correction pass** (`spikes/voice/glossary.mjs`): it reliably fixes split brand names ("Razer Pay" → Razorpay, score 0.88); near-homophones of common words ("posters") are deliberately left to the LLM, which has context. A looser threshold produced false positives and ate neighbouring words.

**VAD** (Silero): 7.6 s of audio processed in 88 ms, worst 512-sample chunk 1.2 ms. End-of-speech delay is the configured silence window (0.3 s). Only needed for hands-free mode; push-to-talk ends on key release.

**Loop** (WebSocket client → server → STT → glossary → Piper, moonshine-base + lessac-medium): key release → transcript **0.21–0.38 s**; key release → first audio **0.55–0.87 s**. Server RSS 356 MB after load, about 580 MB after several turns.

**Verdict: local speech passes** on the Intel floor. 0.55–0.87 s of the 1.5 s local budget is used, with 1.9+ GB of RSS headroom.

**Voice choice (added after run 1):** the spike page lists 7 Piper voices (US/UK, male/female) and the local OS voices (8 on the test machine, including en-IN), with speed and preview. Each extra loaded Piper voice adds about 80 MB RSS; the studio keeps only the selected voice loaded. A voice's first sentence after loading is about 2× slower, so voices are warmed up on load. OS voices need no server TTS at all: the server sends the sentence text and the browser speaks it.

**Still open:**
- Real microphone speech with the team's own accents (the browser loop is ready: `npm run serve`; synthetic TTS audio is cleaner than a real mic).
- Apple Silicon run (expected faster; Kokoro may pass there and could be an optional higher-quality voice).
- LLM time to first sentence: needs credentials (`ant auth login`); the plan assumes ≤ 1.5 s to stay within the 3 s total.

**Decisions from run 1** (update §10):
- TTS: Piper is the default engine on the floor; default voice `hfc_male-medium` (owner decision). Its dataset (Hi-Fi-CAPTAIN) is CC BY-NC-SA 4.0 (non-commercial); the owner keeps it as default for now and will revisit. The voice picker shows each voice's license; Kokoro only as an opt-in voice where measured fast enough.
- STT: Moonshine base int8 by default, Moonshine tiny as the low-resource fallback.
- Glossary correction after STT, fed from `spec/product.md` glossary; the LLM receives both raw and corrected transcripts.
- Stream TTS per sentence and start playback on the first sentence.
- Pin `sherpa-onnx-node` 1.13.x: 2.x removed the built-in espeak phonemizer (Piper and English Kokoro then need a lexicon or an external phonemizer).
- Model download: fetch only the int8 files the studio uses (the release archives bundle fp32 too: about 1.1 GB fetched for the default set vs about 400 MB needed).

---

## 13. Carried over from P-001

Kept: the scaffolder (`src/cli.mjs`), the three stacks, lint rules, library registry (`.ai/libs`), token budget check (now applied to `AGENTS.md` + `spec/index.md`), vendor-neutral commands, local skills catalog.
Replaced: `map.md` → `spec/index.md`; module cards `_ai.md` → `spec/modules/<m>.md`; plans and ADRs → parts of CRs, archived on close; caveman → opt-in.

---

## 14. Open questions

- [x] Product name: **adekit** (owner, 2027-01-01). npm: `create-adekit` (→ `npm create adekit`) and the `@adekit` scope (`@adekit/studio`, `@adekit/engine`), both free when checked. `aidev`/`create-aidev` were likely blocked by npm's similar-name rule (`ai-dev` exists) and `@aidev` was taken. **Nothing is published until M1–M3 are built and tested internally** (D24). Reserving the `@adekit` org early (free, no publish) is recommended to avoid squatting.
- [ ] STT model choice per language; non-English teams (Whisper is multilingual; Kokoro voices are limited per language).
- [ ] Conversation-layer model for latency (same model as the builder, or a faster one): owner decides after spike S numbers.
- [ ] Studio distribution for `--stack none` projects that may not use npm at all.
- [ ] Default voice licence: `hfc_male-medium` is CC BY-NC-SA 4.0. Kept as default by owner decision (2027-01-01); revisit before promoting adekit for commercial/agency use. Commercial-safe alternatives: `libritts_r-medium` (CC BY 4.0, multi-speaker), `northern_english_male-medium` (CC BY-SA 4.0), `alba-medium` (CC BY 4.0).
- [ ] License check: sherpa-onnx 1.x bundles espeak-ng (GPL-3.0); confirm what that means for a published MIT/Apache package depending on it, before M3.
- [ ] `sherpa-onnx-node` 2.x: stay on 1.13.x, or adopt a lexicon/external phonemizer (e.g. piper_phonemize) before 1.x stops receiving fixes.

---

## Checklist

- [x] Design locked (this file)
- [x] S run 1: local STT/TTS/VAD measured on the Intel floor (§12.1)
- [ ] S run 2: real-mic accents, Apple Silicon, LLM first-sentence latency
- [ ] M0 OSS hygiene
- [ ] M1 method + engine on a sample project
- [ ] M2 studio text-first
- [ ] M3 voice
- [ ] M4 approvals
- [ ] M5 team
- [ ] M6 lifecycle completion
