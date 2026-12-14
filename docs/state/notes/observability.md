# Observability — feature ideas

System health for the platform itself: aggregated latency, failures, worker state, logs and alerts. Not customer-facing product reporting — per-call and per-agent numbers belong in `analytics.md`.

## Latency & reliability

- Aggregated stage latency: p50/p95/p99 for STT, retrieval, LLM TTFT, TTS, end-to-end turn.
- Regression detection on those percentiles (provider degradation, cold starts).
- Error rate and success rate: worker job failures, provider 5xx, timeouts, retries.

## Voice runtime

- Worker health: online/reconnecting/offline, version running.
- Jobs dispatched vs started vs crashed; per-job failure reasons.
- Queue/dispatch lag, concurrent calls in flight.
- Room join failures, participant drop-off, sessions that never greeted.
- LiveKit agent status in the dashboard.

## Ingestion & storage

- Inngest job failures and retries for source chunking/embedding.
- Sources stuck in `processing`.
- DB errors, connection pool saturation, migration drift (`calls`/`chunks` missing).
- R2 upload/download failures.

## Pipeline

- Structured logs with call/job ids; trace a call across app → worker → providers.
- Alerts: worker offline, error-rate spike, p95 latency breach, provider outage.
- Optional OpenTelemetry export.

## Notes

- Latency recorded per call (analytics) is the source data; this file owns the aggregation, dashboards and alerting on top of it.
- Parked in `docs/state/ideas.md`; not yet planned.
