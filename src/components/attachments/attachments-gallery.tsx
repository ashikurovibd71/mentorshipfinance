"use client";

import * as React from "react";
import { ExternalLink, Paperclip, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

export interface AttachmentItem {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  storageProvider?: string;
  url?: string | null;
}

export function AttachmentsGallery({
  attachments,
  onDeleted,
  emptyText = "No files attached.",
}: {
  attachments: AttachmentItem[];
  onDeleted?: (id: string) => void;
  emptyText?: string;
}) {
  const [removingId, setRemovingId] = React.useState<string | null>(null);

  async function handleRemove(id: string) {
    setRemovingId(id);
    try {
      const res = await fetch(`/api/attachments/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error || "Failed to remove attachment");
        return;
      }
      toast.success("Attachment removed");
      onDeleted?.(id);
    } finally {
      setRemovingId(null);
    }
  }

  if (attachments.length === 0) {
    return <p className="text-xs text-slate-500">{emptyText}</p>;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {attachments.map((att) => {
        const href = att.url || `/api/attachments/${att.id}`;
        const isImage = att.mimeType.startsWith("image/");
        return (
          <div
            key={att.id}
            className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col gap-2"
          >
            {isImage ? (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-lg border border-slate-200 bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={href}
                  alt={att.fileName}
                  className="h-40 w-full object-contain bg-slate-50"
                />
              </a>
            ) : null}

            <div className="flex items-center justify-between gap-2">
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 min-w-0 text-xs font-medium text-brand-700 hover:underline"
              >
                <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{att.fileName}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>

              <div className="flex items-center gap-1.5 shrink-0">
                {att.storageProvider === "imgbb" ? (
                  <Badge variant="teal">ImgBB</Badge>
                ) : null}
                <span className="text-[11px] text-slate-400">
                  {Math.max(1, Math.round(att.fileSize / 1024))} KB
                </span>
                {onDeleted ? (
                  <button
                    type="button"
                    disabled={removingId === att.id}
                    aria-label={`Delete attachment ${att.fileName}`}
                    onClick={() => void handleRemove(att.id)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
