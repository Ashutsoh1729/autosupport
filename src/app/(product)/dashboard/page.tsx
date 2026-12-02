import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { avg, count, desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/server";
import { getOrCreateWorkspace } from "@/lib/auth/workspace";
import { db } from "@/lib/db";
import { calls } from "@/lib/db/schema";
import type { DashboardStats } from "@/lib/analytics/types";
import {
  formatDuration,
  formatTimestamp,
  toCallListItem,
} from "@/lib/analytics/serialize";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const workspace = await getOrCreateWorkspace(
    session.user.id,
    session.user.name,
  );

  const [aggregate] = await db
    .select({
      totalCalls: count(),
      avgDuration: avg(calls.durationMs),
    })
    .from(calls)
    .where(eq(calls.workspaceId, workspace.id));

  const recentRows = await db
    .select()
    .from(calls)
    .where(eq(calls.workspaceId, workspace.id))
    .orderBy(desc(calls.startedAt))
    .limit(5);

  const avgRaw = aggregate?.avgDuration;
  const stats: DashboardStats = {
    totalCalls: aggregate?.totalCalls ?? 0,
    avgDurationMs: avgRaw === null || avgRaw === undefined ? null : Number(avgRaw),
    recentCalls: recentRows.map(toCallListItem),
  };

  return (
    <main className="flex flex-1 flex-col items-center px-6 py-8">
      <div className="flex w-full max-w-2xl flex-col gap-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Call activity across {workspace.name}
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
              {formatDuration(stats.avgDurationMs)}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium">Recent calls</h2>
            <Link href="/calls" className="text-sm text-muted-foreground hover:underline">
              View all
            </Link>
          </div>
          {stats.recentCalls.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No calls yet — they will appear here once your agents start
              handling calls.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {stats.recentCalls.map((call) => (
                <li key={call.id}>
                  <Link
                    href={`/calls/${call.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 hover:bg-accent"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {call.summary ?? `Call ${call.id.slice(0, 8)}`}
                    </span>
                    <span className="shrink-0 text-right text-sm text-muted-foreground">
                      <span className="block">{formatTimestamp(call.startedAt)}</span>
                      <span className="text-xs">{formatDuration(call.durationMs)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
