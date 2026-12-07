# Analytics — feature ideas

Per-call, per-agent and per-time-window product reporting. Customer-facing views and numbers that describe *conversations* (not system health). System-wide latency SLOs, alerts and logs belong in `observability.md`.

> Per-call stage latency (STT, retrieval, LLM TTFT, TTS, end-to-end) is being scoped as its own idea in `ideas.md` ("Analytics: Per-call stage latency").

## Call-level

- Call volume, duration, completed vs failed counts.
- Transcripts, deterministic summaries, caller questions.
- Cost per call — LLM tokens, STT/TTS minutes.

## Agent-level

- Per-agent comparison: avg call length, calls handled.
- Containment vs escalation rate (answered from KB vs fallback/escalation message).
- Retrieval quality signals: no-context answers, low-similarity turns.

## Trends

- Calls per day/week trend.
- Drop-off before the agent's first answer.
- Top intents / question clustering (deferred from M5).
- Hourly/daily distribution to spot peak load.

## Notes

- Latency is measured once (in the call record) and reused by both analytics and observability — analytics shows it per call, observability aggregates it.
