import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { calls } from "@/lib/db/schema";
import { requireWorkspaceAccess } from "@/lib/auth/tenancy";
import { toCallListItem } from "@/lib/analytics/serialize";

export async function GET(request: Request) {
  const access = await requireWorkspaceAccess(request);
  if ("response" in access) return access.response;

  const rows = await db
    .select()
    .from(calls)
    .where(eq(calls.workspaceId, access.workspaceId))
    .orderBy(desc(calls.startedAt))
    .limit(50);

  return NextResponse.json(rows.map(toCallListItem));
}
