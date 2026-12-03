/** Contract shared by the analytics overview UI and the calls API. */

export type CallStatus = "in_progress" | "completed" | "failed";

export type CallTurn = {
  role: "user" | "assistant";
  content: string;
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
};

export type DashboardStats = {
  totalCalls: number;
  avgDurationMs: number | null;
  recentCalls: CallListItem[];
};
