import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/session";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type { Attachment } from "@/entities";
import { deleteAttachmentById } from "@/services/attachment.service";
import { handleApiError, NotFoundError } from "@/services/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiSession();
    const { id } = await context.params;
    const ds = await getDataSource();
    const attachment = await ds
      .getRepository<Attachment>(TABLES.Attachment)
      .findOne({ where: { id } });

    if (!attachment) {
      throw new NotFoundError("Attachment not found");
    }

    if (attachment.url) {
      return NextResponse.redirect(attachment.url);
    }

    if (!attachment.contentBase64) {
      throw new NotFoundError("Attachment content is unavailable");
    }

    const buffer = Buffer.from(attachment.contentBase64, "base64");
    const safeName = attachment.fileName.replace(/["\r\n]/g, "_");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Content-Length": String(buffer.length),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireApiSession();
    const { id } = await context.params;
    const result = await deleteAttachmentById(id, session);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
