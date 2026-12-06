import type { AttachmentUploadInput } from "@/services/attachment.service";
import { BadRequestError } from "@/services/errors";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
} from "@/lib/validations/schemas";

export async function parseBodyWithOptionalAttachment(request: Request): Promise<{
  data: Record<string, unknown>;
  attachment: AttachmentUploadInput | null;
}> {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const payloadStr = formData.get("payload");
    let data: Record<string, unknown> = {};
    if (typeof payloadStr === "string" && payloadStr.trim()) {
      data = JSON.parse(payloadStr) as Record<string, unknown>;
    } else {
      for (const [key, value] of formData.entries()) {
        if (key !== "file" && typeof value === "string") {
          data[key] = value;
        }
      }
    }

    let attachment: AttachmentUploadInput | null = null;
    const file = formData.get("file");
    if (file && file instanceof File && file.size > 0) {
      if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
        throw new BadRequestError(
          "Unsupported attachment format. Please upload PDF, PNG, JPG, or WEBP."
        );
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        throw new BadRequestError("Attachment must be 5 MB or smaller.");
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      attachment = {
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        contentBase64: buffer.toString("base64"),
      };
    }

    return { data, attachment };
  }

  const data = (await request.json()) as Record<string, unknown>;
  return { data, attachment: null };
}
