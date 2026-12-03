import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/server";
import { getOrCreateWorkspace } from "@/lib/auth/workspace";
import { db } from "@/lib/db";
import { calls } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/ai/retrieval";
import {
  formatDuration,
  formatTimestamp,
  toCallDetail,
} from "@/lib/analytics/serialize";

export default async function CallDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }
  if (!isValidUuid(id)) {
    redirect("/calls");
  }

  const workspace = await getOrCreateWorkspace(
    session.user.id,
    session.user.name,
  );

  const [row] = await db
    .select()
    .from(calls)
    .where(and(eq(calls.id, id), eq(calls.workspaceId, workspace.id)))
    .limit(1);

  if (!row) {
    redirect("/calls");
  }
  const call = toCallDetail(row);

  return (
    <main className="flex flex-1 flex-col items-center px-6 py-8">
      <div className="flex w-full max-w-3xl flex-col gap-6">
        <div>
          <Link href="/calls" className="text-sm text-muted-foreground hover:underline">
            ← All calls
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            {call.summary ?? `Call ${call.id.slice(0, 8)}`}
          </h1>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">Status</p>
            <p className="mt-1 font-medium">{call.status}</p>
          </div>
          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">Started</p>
            <p className="mt-1 font-medium">{formatTimestamp(call.startedAt)}</p>
          </div>
          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">Duration</p>
            <p className="mt-1 font-medium">{formatDuration(call.durationMs)}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Transcript</h2>
          {call.transcript.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No transcript was recorded for this call.
            </p>
          ) : (
            <div className="flex max-h-[32rem] flex-col gap-4 overflow-y-auto rounded-xl border border-border bg-background p-4 sm:p-6">
              {call.transcript.map((turn, index) => {
                const isCaller = turn.role === "user";
                return (
                  <div
                    key={index}
                    className={`flex flex-col ${
                      isCaller ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="mb-1 px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      {isCaller ? "Caller" : "Agent"}
                    </span>
                    <div
                      className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        isCaller
                          ? "rounded-br-md bg-primary text-primary-foreground"
                          : "rounded-bl-md bg-muted text-foreground"
                      }`}
                    >
                      {turn.content}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
