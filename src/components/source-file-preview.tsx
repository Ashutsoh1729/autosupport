"use client";

import { useEffect, useState } from "react";
import { EyeIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type LoadState = "loading" | "ready" | "error";

export function SourceFilePreviewButton({
  sourceId,
  name,
}: {
  sourceId: string;
  name: string;
}) {
  const [state, setState] = useState<LoadState>("loading");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [isPdf, setIsPdf] = useState(false);
  const [open, setOpen] = useState(false);

  // Lazy-load the file from R2 (via the API) after mount, without blocking
  // the page layout. The button stays disabled with a spinner until ready.
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    (async () => {
      try {
        const res = await fetch(`/api/sources/${sourceId}/file`);
        if (!res.ok) throw new Error("Failed to load file");
        const blob = await res.blob();
        if (cancelled) return;
        const pdf = blob.type.includes("pdf");
        setIsPdf(pdf);
        if (blob.type.startsWith("text/")) {
          setText(await blob.text());
        } else {
          objectUrl = URL.createObjectURL(blob);
          setPreviewUrl(objectUrl);
        }
        if (!cancelled) setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sourceId]);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={state !== "ready"}
        onClick={() => setOpen(true)}
      >
        {state === "loading" ? (
          <Loader2Icon className="animate-spin" />
        ) : (
          <EyeIcon />
        )}
        {state === "error" ? "Preview unavailable" : "Preview"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="truncate">{name}</DialogTitle>
          </DialogHeader>
          {isPdf && previewUrl ? (
            <iframe
              src={previewUrl}
              title={name}
              className="h-[70vh] w-full rounded-md border border-zinc-200 dark:border-zinc-800"
            />
          ) : text !== null ? (
            <pre className="max-h-[70vh] overflow-auto rounded-md border border-zinc-200 p-4 text-sm whitespace-pre-wrap break-words dark:border-zinc-800">
              {text}
            </pre>
          ) : previewUrl ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              <a
                href={previewUrl}
                download={name}
                className="text-blue-600 hover:underline dark:text-blue-400"
              >
                Download file
              </a>
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
