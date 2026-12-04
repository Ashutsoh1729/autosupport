# AutoSupport

A voice AI customer-support platform you can run end-to-end on your own machine: sign up, feed it knowledge, publish a text or voice agent, talk to the voice agent in the browser, then read the call transcript and analytics.

Built with Next.js 16 (App Router), Better Auth + Drizzle/Postgres with pgvector, Inngest + Gemini embeddings, LiveKit Agents + Deepgram for voice, and the Vercel AI SDK. The demo works on free tiers (Neon, LiveKit Build, Gemini, Deepgram).

## Where things live

| Path | What it does |
| --- | --- |
| `src/app/(product)/` | Dashboard, projects, call history and call detail pages (`/dashboard`, `/projects`, `/calls`) |
| `src/app/api/` | Auth, projects, knowledge bases/sources, agents, calls, RAG query and public chat endpoints |
| `src/lib/` | Auth/tenancy, DB schema, AI retrieval/models, R2 storage, Inngest job, analytics serialization |
| `src/voice-agent/worker.ts` | The LiveKit voice worker that joins a call room and runs STT → RAG → LLM → TTS |
| `drizzle/` | Generated migrations (apply with `drizzle-kit`, never by hand) |
| `docs/spec.md`, `docs/project-state.md`, `docs/plan/`, `docs/state/` | Scope, current state, feature plans and ongoing notes |
| `mprocs.yaml` | Runs the web app, Inngest dev server and voice worker together |

## Run it locally

**Prerequisites:** Node 20.11+ (22 recommended), npm, a Postgres database with pgvector (Neon free tier is easiest — migration `0004` runs `CREATE EXTENSION IF NOT EXISTS vector`, so the DB user must be allowed to create extensions), plus free API keys for Gemini, LiveKit Cloud and Deepgram. Cloudflare R2 is optional and only needed for file uploads.

```bash
npm install
cp .env.example .env          # fill in the values below
npx drizzle-kit migrate       # creates every table, including `calls`
npx mprocs                    # web :3000 + Inngest :8288 + voice worker (downloads mprocs on first run)
```

Without mprocs, run these in three separate terminals:

```bash
npm run dev
npx inngest-cli dev
npx tsx src/voice-agent/worker.ts start
```

Values to set in `.env`:

| Variable | Where it comes from | Needed for |
| --- | --- | --- |
| `DATABASE_URL` | Neon (or local Postgres) | All data; must support pgvector |
| `BETTER_AUTH_URL=http://localhost:3000`, `BETTER_AUTH_SECRET` | Secret: `openssl rand -base64 32` | Sign-in/session |
| `GEMINI_API_KEY` and `GOOGLE_API_KEY` | Google AI Studio | Embeddings + grounded answers |
| `GEMINI_EMBEDDING_MODEL`, `GEMINI_CHAT_MODEL` | Defaults are fine | `gemini-embedding-001`, `gemini-2.5-flash` |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | One LiveKit Cloud project | Voice rooms; app and worker must use the same project |
| `DEEPGRAM_API_KEY` | Deepgram | Speech-to-text / text-to-speech |
| `R2_*` | Cloudflare R2 | Only PDF/TXT/MD file sources; skip for text/URL sources |
| `INNGEST_*` | — | Not needed locally; the dev CLI handles ingestion |

Open http://localhost:3000 and sign up. The signup hook creates a workspace and a default project automatically.

## Walk through the features

1. **Knowledge base** — open a project from the sidebar, create a knowledge base, add raw text or a URL (a file works once R2 is configured). Indexing runs in Inngest; watch it at http://localhost:8288 and wait for the source to become `ready`.
2. **Agent** — in the same project, create an agent: set its name, system prompt/guardrails, voice + language, and attach the knowledge base, then publish it. Publishing requires a non-empty prompt and at least one attached KB.
3. **Text agent** — use **Test chat** on the published agent row, or copy the **Embed** snippet into a static HTML page.
4. **Voice agent** — on a published voice agent, click **Test call**, allow mic/speaker, speak, then say "end call" to finish. The worker must be running for LiveKit to dispatch the call; the live transcript appears in the dialog.
5. **Analytics** — `/calls` lists calls; `/calls/[id]` shows the transcript as a chat thread; `/dashboard` shows workspace-scoped totals and recent calls.
6. **RAG API** — `POST /api/knowledge-bases/[kbId]/query` with `{"question":"..."}` returns a grounded answer and the chunks used.

If something fails:

- **Source stuck processing** → is `npx inngest-cli dev` running? Check http://localhost:8288.
- **"agent not available" on a call** → the worker isn't connected; check its terminal output and LiveKit Cloud → Agents (worker should show online). Confirm `LIVEKIT_*` matches the app.
- **"relation ... does not exist"** → run `npx drizzle-kit migrate`; never hand-write SQL or edit `drizzle/meta/*`.
- **Code changes** → verify with `npx tsc --noEmit && npm run lint && npm run build`.

## Hand this to your AI agent

Paste this into your coding agent and let it do the setup:

```text
Read AGENTS.md, README.md, docs/spec.md and docs/project-state.md first.
Set up this repo locally: install dependencies, configure .env from .env.example,
run `npx drizzle-kit migrate`, then start the three processes in mprocs.yaml.
When it's up, guide me through testing: KB ingestion, agent publish, Test chat,
Test call, then /calls and /dashboard. Diagnose any failure from the logs and
README troubleshooting list. Never hand-write migrations or edit drizzle/meta/*.
Verify with `npx tsc --noEmit && npm run lint && npm run build`.
```

Important context for the agent: `AGENTS.md` documents Next.js 16 breaking changes, drizzle-only migrations and shadcn UI conventions. Docs workflow: active work in `docs/state/todo.md`, parked ideas in `ideas.md`, bugs in `issues.md`, shipped work in `done.md`; `whiteboard.md` is local-only. Plans are in `docs/plan/`.

## Deploy (optional)

- **Web:** Vercel (Hobby works). Set the same env vars, sync Inngest at `/api/inngest`, and run `npx drizzle-kit migrate` against the deployed `DATABASE_URL`.
- **Voice worker:** a long-running process registered with LiveKit Cloud using the same `LIVEKIT_*` keys. `render.yaml` defines a Render background worker; Render requires paid compute for workers (Hobby workspace + `0.5c-512mb` compute, ~$7/mo — the blueprint's `plan: starter` is a legacy ID). A local machine or an always-free VM is a zero-cost alternative, but it must stay online or calls will not be dispatched.
