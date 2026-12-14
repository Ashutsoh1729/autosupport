import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { calls } from "@/lib/db/schema";
import { requireWorkspaceAccess } from "@/lib/auth/tenancy";
import { isValidUuid } from "@/lib/ai/retrieval";
import { toCallDetail } from "@/lib/analytics/serialize";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const access = await requireWorkspaceAccess(request);
  if ("response" in access) return access.response;

  const [call] = await db
    .select()
    .from(calls)
    .where(and(eq(calls.id, id), eq(calls.workspaceId, access.workspaceId)))
    .limit(1);

  if (!call) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  return NextResponse.json(toCallDetail(call));
}
