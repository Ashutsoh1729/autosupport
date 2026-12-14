/** Contract shared by the analytics overview UI and the calls API. */

export type CallStatus = "in_progress" | "completed" | "failed";

export type CallTurn = {
  role: "user" | "assistant";
  content: string;
};

/** Stage timings for one assistant reply, in milliseconds. Null when unknown. */
export type CallTurnMetrics = {
  sttMs: number | null;
  retrievalMs: number | null;
  llmTtftMs: number | null;
  llmTotalMs: number | null;
  ttsMs: number | null;
  e2eMs: number | null;
};

export type CallMetrics = {
  /** One entry per assistant turn, in transcript order. */
  turns: CallTurnMetrics[];
  call: {
    avgE2eMs: number | null;
    avgLlmTtftMs: number | null;
    worstE2eMs: number | null;
  } | null;
};

export type CallListItem = {
  id: string;
  agentId: string;
  status: CallStatus;
  startedAt: string; // ISO timestamp
  durationMs: number | null;
  summary: string | null;
};

export type CallDetail = CallListItem & {
  workspaceId: string;
  endedAt: string | null;
  transcript: CallTurn[];
  metrics: CallMetrics;
};

export type DashboardStats = {
  totalCalls: number;
  avgDurationMs: number | null;
  recentCalls: CallListItem[];
};
