import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { chunks, knowledgeBases, knowledgeSources } from "@/lib/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { SourceTypeIcon } from "@/components/source-forms";
import { SourceFilePreviewButton } from "@/components/source-file-preview";
import { formatTimestamp } from "@/lib/analytics/serialize";

export default async function SourceDetailPage({
  params,
}: {
  params: Promise<{ projectId: string; kbId: string; sourceId: string }>;
}) {
  const { projectId, kbId, sourceId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const [kb] = await db
    .select()
    .from(knowledgeBases)
    .where(eq(knowledgeBases.id, kbId))
    .limit(1);

  if (!kb) {
    redirect(`/projects/${projectId}`);
  }

  const [source] = await db
    .select()
    .from(knowledgeSources)
    .where(
      and(
        eq(knowledgeSources.id, sourceId),
        eq(knowledgeSources.kbId, kbId),
      ),
    )
    .limit(1);

  if (!source) {
    redirect(`/projects/${projectId}/knowledge-bases/${kbId}`);
  }

  // File kind derived from the stored object key in R2 (e.g. ".../doc.pdf").
  const storedFilename =
    source.type === "file"
      ? (source.contentRef.split("/").pop() ?? "")
      : "";
  const fileExtension = storedFilename.split(".").pop()?.toUpperCase() ?? "";
  const fileTypeLabel =
    fileExtension === "PDF"
      ? "PDF document"
      : fileExtension === "TXT"
        ? "Text file"
        : fileExtension === "MD" || fileExtension === "MARKDOWN"
          ? "Markdown file"
          : fileExtension
            ? `${fileExtension} file`
            : "File";

  const chunkRows = await db
    .select({ id: chunks.id, index: chunks.index, content: chunks.content })
    .from(chunks)
    .where(eq(chunks.sourceId, sourceId))
    .orderBy(asc(chunks.index));

  const statusStyles: Record<string, string> = {
    queued: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    processing:
      "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200",
    ready: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200",
    failed: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200",
  };

  return (
    <main className="flex flex-1 flex-col items-center px-6 py-8">
      <div className="flex w-full max-w-2xl flex-col gap-6">
        <Link
          href={`/projects/${projectId}/knowledge-bases/${kbId}`}
          className="text-sm text-zinc-500 hover:text-zinc-700 hover:underline dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          ← {kb.name}
        </Link>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <SourceTypeIcon
                type={source.type}
                className="h-6 w-6 shrink-0"
              />
              <h1 className="truncate text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                {source.name}
              </h1>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${statusStyles[source.status] ?? ""}`}
            >
              {source.status}
            </span>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {source.type} · Added {formatTimestamp(source.createdAt.toISOString())}
          </p>
          {source.status === "failed" && source.error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm break-words text-red-600 dark:bg-red-950 dark:text-red-400">
              {source.error}
            </p>
          )}
        </div>

        {source.type === "file" && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex min-w-0 items-center gap-3">
              <SourceTypeIcon type="file" className="h-8 w-8 shrink-0" />
              <div className="min-w-0">
                <p className="truncate font-medium text-zinc-900 dark:text-zinc-50">
                  {source.name}
                </p>
                <p className="truncate text-sm text-zinc-500 dark:text-zinc-400">
                  {fileTypeLabel}
                  {storedFilename ? ` · ${storedFilename}` : ""}
                </p>
              </div>
            </div>
            <SourceFilePreviewButton sourceId={source.id} name={source.name} />
          </div>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium text-zinc-900 dark:text-zinc-50">
            Chunks ({chunkRows.length})
          </h2>
          {chunkRows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              No chunks yet
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {chunkRows.map((chunk) => (
                <li
                  key={chunk.id}
                  className="rounded-lg border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <details>
                    <summary className="cursor-pointer text-sm text-zinc-600 dark:text-zinc-400">
                      #{chunk.index} · {chunk.content.length} chars
                    </summary>
                    <pre className="mt-2 text-sm whitespace-pre-wrap break-words text-zinc-800 dark:text-zinc-200">
                      {chunk.content}
                    </pre>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
