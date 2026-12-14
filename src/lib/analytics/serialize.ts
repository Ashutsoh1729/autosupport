import type { calls } from "@/lib/db/schema";
import type { CallDetail, CallListItem, CallMetrics } from "./types";

type CallRow = typeof calls.$inferSelect;

/** Converts a DB row into the wire contract used by the dashboard and UI. */
export function toCallListItem(call: CallRow): CallListItem {
  return {
    id: call.id,
    agentId: call.agentId,
    status: call.status,
    startedAt: call.startedAt.toISOString(),
    durationMs: call.durationMs,
    summary: call.summary,
  };
}

export function formatDuration(durationMs: number | null): string {
  if (durationMs === null) return "—";
  const seconds = Math.max(0, Math.round(durationMs / 1000));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes > 0
    ? `${minutes}m ${remainder.toString().padStart(2, "0")}s`
    : `${remainder}s`;
}

export function formatLatency(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

const EMPTY_METRICS: CallMetrics = { turns: [], call: null };

/** Tolerates rows written before metrics capture existed. */
function toCallMetrics(value: CallRow["metricsJson"]): CallMetrics {
  if (!value || typeof value !== "object") return EMPTY_METRICS;
  const raw = value as Partial<CallMetrics>;
  return {
    turns: Array.isArray(raw.turns) ? raw.turns : [],
    call: raw.call ?? null,
  };
}

export function toCallDetail(call: CallRow): CallDetail {
  return {
    ...toCallListItem(call),
    workspaceId: call.workspaceId,
    endedAt: call.endedAt?.toISOString() ?? null,
    transcript: Array.isArray(call.transcriptJson) ? call.transcriptJson : [],
    metrics: toCallMetrics(call.metricsJson),
  };
}
