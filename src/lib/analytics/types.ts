/** Contract shared by the analytics overview UI and the future calls API. */

export type CallStatus = "in_progress" | "completed" | "failed";

export type CallListItem = {
  id: string;
  agentId: string;
  status: CallStatus;
  startedAt: string; // ISO timestamp
  durationMs: number | null;
  summary: string | null;
};

export type DashboardStats = {
  totalCalls: number;
  avgDurationMs: number | null;
  recentCalls: CallListItem[];
};
