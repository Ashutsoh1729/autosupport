# Todo

Active work only. Parked ideas → `ideas.md`; shipped items → `done.md`.

- [x] **M5 Analytics** — call persistence, transcripts, call history, dashboard stats. Plan: `docs/plan/m5-analytics/archive/5.0-call-analytics.md`.
  - [x] `calls` table in `src/lib/db/schema.ts`
  - [x] Voice-worker persistence + transcript/summary
  - [x] `GET /api/calls` + `/api/calls/:id` (workspace-scoped)
  - [x] `/calls` list + detail UI
  - [x] Dashboard stats wired to real data
- [x] **M5: per-call stage latency** (#31) — capture STT/retrieval/LLM TTFT/TTS/end-to-end timings, store with the call, show on `/calls/[id]`. Plan: `docs/plan/m5-analytics/archive/5.1-stage-latency.md`.
