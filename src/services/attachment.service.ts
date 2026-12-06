import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type { Attachment, AttachmentStorageProvider } from "@/entities";
import type { SessionPayload } from "@/lib/auth/session";
import { uploadImageToImgbb } from "@/lib/storage/imgbb";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
} from "@/lib/validations/schemas";
import { BadRequestError, NotFoundError } from "./errors";
import { recordAuditLog } from "./audit.service";

export interface AttachmentUploadInput {
  fileName: string;
  mimeType: string;
  fileSize: number;
  contentBase64: string;
}

export interface PreparedAttachment {
  fileName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: AttachmentStorageProvider;
  url: string | null;
  deleteUrl: string | null;
  contentBase64: string | null;
}

export function validateAttachmentUpload(att?: AttachmentUploadInput | null) {
  if (!att) return;
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(att.mimeType)) {
    throw new BadRequestError(
      "Unsupported attachment type. Upload PDF, PNG, JPG, or WEBP."
    );
  }
  if (att.fileSize > MAX_ATTACHMENT_BYTES) {
    throw new BadRequestError("Attachment exceeds maximum size of 5 MB.");
  }
}

/**
 * Resolves attachment storage before opening a DB transaction:
 * - Images (PNG/JPG/WEBP) are uploaded to ImgBB when IMGBB_API_KEY is configured.
 * - PDFs (and images when no ImgBB key is present) are persisted in PostgreSQL.
 */
export async function prepareAttachmentRecord(
  att?: AttachmentUploadInput | null
): Promise<PreparedAttachment | null> {
  if (!att) return null;
  validateAttachmentUpload(att);

  const isImage = att.mimeType.startsWith("image/");
  const hasImgbbKey = Boolean(process.env.IMGBB_API_KEY?.trim());

  if (isImage && hasImgbbKey) {
    const uploaded = await uploadImageToImgbb({
      fileName: att.fileName,
      contentBase64: att.contentBase64,
    });
    return {
      fileName: att.fileName,
      mimeType: att.mimeType,
      fileSize: att.fileSize,
      storageProvider: "imgbb",
      url: uploaded.displayUrl || uploaded.url,
      deleteUrl: uploaded.deleteUrl,
      contentBase64: null,
    };
  }

  return {
    fileName: att.fileName,
    mimeType: att.mimeType,
    fileSize: att.fileSize,
    storageProvider: "database",
    url: null,
    deleteUrl: null,
    contentBase64: att.contentBase64,
  };
}

export async function deleteAttachmentById(id: string, actor: SessionPayload) {
  const ds = await getDataSource();
  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Attachment>(TABLES.Attachment);
    const existing = await repo.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Attachment not found");
    }
    await repo.remove(existing);
    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "Attachment",
      entityId: id,
      summary: `Removed attachment "${existing.fileName}"`,
    });
    return { success: true };
  });
}
