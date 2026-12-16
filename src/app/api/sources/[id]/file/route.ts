import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { knowledgeSources } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getFromR2 } from "@/lib/infra/r2";
import { requireKnowledgeBaseAccess } from "@/lib/auth/tenancy";

function contentTypeFor(key: string): string {
  const lower = key.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".md") || lower.endsWith(".markdown"))
    return "text/markdown; charset=utf-8";
  if (lower.endsWith(".txt")) return "text/plain; charset=utf-8";
  return "application/octet-stream";
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const [source] = await db
    .select()
    .from(knowledgeSources)
    .where(eq(knowledgeSources.id, id))
    .limit(1);

  if (!source) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const access = await requireKnowledgeBaseAccess(request, source.kbId);
  if ("response" in access) return access.response;

  if (source.type !== "file") {
    return NextResponse.json(
      { error: "Source is not a file" },
      { status: 400 },
    );
  }

  const buffer = await getFromR2(source.contentRef);
  const filename = source.contentRef.split("/").pop() ?? source.name;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": contentTypeFor(source.contentRef),
      "Content-Disposition": `inline; filename="${encodeURIComponent(filename)}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
