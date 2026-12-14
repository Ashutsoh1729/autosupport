import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/server";
import { getOrCreateWorkspace } from "@/lib/auth/workspace";
import { db } from "@/lib/db";
import { calls } from "@/lib/db/schema";
import {
  formatDuration,
  formatTimestamp,
  toCallListItem,
} from "@/lib/analytics/serialize";

export default async function CallsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const workspace = await getOrCreateWorkspace(
    session.user.id,
    session.user.name,
  );

  const rows = await db
    .select()
    .from(calls)
    .where(eq(calls.workspaceId, workspace.id))
    .orderBy(desc(calls.startedAt))
    .limit(50);
  const recentCalls = rows.map(toCallListItem);

  return (
    <main className="flex flex-1 flex-col items-center px-6 py-8">
      <div className="flex w-full max-w-3xl flex-col gap-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Calls</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Call history for {workspace.name}
          </p>
        </div>

        {recentCalls.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No calls yet — they will appear here once your agents start handling
            calls.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {recentCalls.map((call) => (
              <li key={call.id}>
                <Link
                  href={`/calls/${call.id}`}
                  className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3 hover:bg-accent"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {call.summary ?? `Call ${call.id.slice(0, 8)}`}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatTimestamp(call.startedAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm">{call.status}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDuration(call.durationMs)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
