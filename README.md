# AutoSupport

A self-serve voice AI customer-support platform (demo/MVP): multi-tenant workspaces, RAG knowledge bases, a multi-agent builder, a live voice runtime, an embeddable chat widget, and call history + analytics.

**Stack:** Next.js 16 (App Router), Better Auth + Drizzle/Postgres (pgvector), Inngest + Gemini embeddings, LiveKit Agents + Deepgram, Vercel AI SDK.

## Quick start (local)

**Prereqs:** Node 22+, npm, a Postgres database with `pgvector` (Neon's free tier works), and free API keys for Gemini, LiveKit Cloud, and Deepgram. Cloudflare R2 is only needed for PDF/TXT/MD file sources.

```bash
npm install
cp .env.example .env          # fill in the values below
npx drizzle-kit migrate       # creates all tables, including `calls`
npx mprocs                    # starts Next.js + Inngest dev + the voice worker
```

`mprocs.yaml` runs three processes. Without mprocs, use three terminals:

```bash
npm run dev                                  # app → http://localhost:3000
npx inngest-cli dev                          # ingestion UI → http://localhost:8288
npx tsx src/voice-agent/worker.ts start      # LiveKit voice worker (keep running)
```

Minimum env to fill in `.env`:

- `DATABASE_URL` — Postgres connection string with pgvector available.
- `BETTER_AUTH_URL=http://localhost:3000` and `BETTER_AUTH_SECRET` — e.g. `openssl rand -base64 32`.
- `GEMINI_API_KEY` / `GOOGLE_API_KEY` — embeddings + grounded answers.
- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` — same LiveKit Cloud project for the app and worker.
- `DEEPGRAM_API_KEY` — STT/TTS for the worker.
- `R2_*` — only for file uploads; text/URL sources work without it.
- Inngest keys are **not** needed locally; the dev CLI handles ingestion.

Open http://localhost:3000 and sign up — this creates your workspace and a default project.

## Try the features

1. **Knowledge base:** open your project → create a KB → add raw text or a URL (or upload a file when R2 is configured). Watch indexing at http://localhost:8288; the source becomes `ready` after chunk + embed.
2. **Agent builder:** create an agent in the project, set the system prompt/guardrails, choose voice + language, attach the KB, then **Publish**.
3. **Text agent:** use **Test chat** on the published agent row, or copy the embed snippet into any HTML page (`public/chat-widget.js`).
4. **Voice agent:** use **Test call** on a published voice agent. Allow mic/speaker, talk, then say "end call". The worker must be running for LiveKit to dispatch the call; live transcript shows in the dialog.
5. **Analytics:** `/calls` lists calls; `/calls/[id]` shows the transcript as a chat thread; `/dashboard` shows workspace-scoped totals and recent calls.
6. **RAG API:** `POST /api/knowledge-bases/[kbId]/query` with `{"question":"..."}` returns a grounded answer plus the chunks used.

## For AI coding agents

- **Read `AGENTS.md` first** — this repo uses a Next.js version with breaking changes, has drizzle-only migration rules, and shadcn UI conventions.
- **Migrations:** generate with `npx drizzle-kit generate` from `src/lib/db/schema.ts` and apply with `npx drizzle-kit migrate`. Never hand-write SQL or edit `drizzle/meta/*`.
- **Docs workflow:** active work → `docs/state/todo.md`; parked ideas → `ideas.md`; reported bugs → `issues.md`; shipped → `done.md`; `whiteboard.md` is local-only. Plans live in `docs/plan/`, current state in `docs/project-state.md`, scope in `docs/spec.md`.
- **Structure:** `/dashboard`, `/projects`, `/calls` are top-level routes sharing the `(product)` layout; APIs are under `src/app/api/`; the voice worker is `src/voice-agent/worker.ts`.
- **Verify changes:** `npx tsc --noEmit && npm run lint && npm run build`.

## Deployment

- **Web app:** Vercel (Hobby works). Set the same env vars as `.env.example`, sync Inngest at `/api/inngest`, and run `npx drizzle-kit migrate` once against the deployed `DATABASE_URL`.
- **Voice worker:** a long-running process registered with LiveKit Cloud (same `LIVEKIT_*` keys as the app). `render.yaml` defines a Render background worker; note that Render requires **paid compute** for workers (Hobby workspace + $7/mo compute), so a free alternative is a local machine or an always-free VM.
- `docs/spec.md` lists milestones and scope; archived plans are under `docs/plan/*/archive/`.
