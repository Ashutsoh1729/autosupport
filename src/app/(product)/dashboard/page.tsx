import type { DashboardStats } from "@/lib/analytics/types";

export default function DashboardPage() {
  // Filled from the calls API in M5; the typed contract is established here.
  const stats: DashboardStats = {
    totalCalls: 0,
    avgDurationMs: null,
    recentCalls: [],
  };

  return (
    <main className="flex flex-1 flex-col items-center px-6 py-8">
      <div className="flex w-full max-w-2xl flex-col gap-6">
        <div className="text-center">
          <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Call activity across your workspace
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">Total calls</p>
            <p className="mt-1 text-2xl font-semibold">{stats.totalCalls}</p>
          </div>
          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">Average duration</p>
            <p className="mt-1 text-2xl font-semibold">
              {stats.avgDurationMs === null
                ? "—"
                : `${Math.round(stats.avgDurationMs / 1000)}s`}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-medium">Recent calls</h2>
          {stats.recentCalls.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No calls yet — they will appear here once your agents start
              handling calls.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {stats.recentCalls.map((call) => (
                <li
                  key={call.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3"
                >
                  <span className="truncate font-medium">
                    {call.summary ?? call.id}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {call.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
