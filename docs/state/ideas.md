# Ideas

## Pipeline: Hybrid retrieval + reranker

Add keyword search and a reranker to the ingestion + retrieval pipeline as a future improvement.

### Current state

- **Ingestion** (`src/lib/infra/inngest.ts` `chunkSource`): extract → chunk (~500 chars, 100 overlap) → embed (Gemini `gemini-embedding-001`, 768 dims) → store **only** the vector embedding in the pgvector `chunks` table (HNSW cosine index). No keyword/text index.
- **Retrieval** (`src/lib/ai/retrieval.ts` `retrieveChunks`): embed query → pgvector cosine similarity top-K (default 5, clamp 1–10), scoped to `kbId`. Purely semantic; no BM25/keyword, no reranker.

### Desired (future)

1. **Hybrid retrieval**: index the same chunks for keyword search (BM25 or Postgres full-text) alongside the vector embeddings, and query both at retrieval time.
2. **Merge + dedup**: vector and keyword results overlap (same chunks indexed twice), so dedup candidates by chunk id before ranking.
3. **Reranker**: re-rank the merged candidate set (not the whole corpus) with a cross-encoder before passing the top chunks to the LLM for the grounded answer.

### Notes

- Candidates retrieved first (larger top-K, e.g. 20–50), rerank, then trim to the final top-K fed to the LLM.
- Reranker adds a model dependency + latency; worth it mainly as the KB grows beyond a few hundred chunks.

## Analytics: Per-call stage latency

Tracked as GitHub issue #31 — per-turn STT/retrieval/LLM-TTFT/TTS/end-to-end timings stored with the call and shown on `/calls/[id]`. System-wide percentiles/alerts are separate (→ `notes/observability.md`).

## Observability (engineering)

Not in M5 or any planned milestone. Platform health for us: logs, errors, latency, uptime, alerts. Spec only notes "monitor minutes/tokens" (free-tier limits).

## Profile & settings

Not in M5 or any planned milestone. Profile (name/email/password) + settings (workspace name, later members/preferences). Revisit after analytics lands.
