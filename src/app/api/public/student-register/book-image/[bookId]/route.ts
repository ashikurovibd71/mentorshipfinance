import { NextResponse } from "next/server";
import { verifyStudentInviteToken } from "@/lib/auth/invite";
import { UnauthorizedError } from "@/lib/auth/session";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type { Attachment, Book } from "@/entities";
import { handleApiError, NotFoundError } from "@/services/errors";

export async function GET(
  request: Request,
  context: { params: Promise<{ bookId: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token") || "";
    const invite = await verifyStudentInviteToken(token);
    if (!invite) {
      throw new UnauthorizedError("Invalid or expired registration link.");
    }

    const { bookId } = await context.params;
    const ds = await getDataSource();
    const book = await ds.getRepository<Book>(TABLES.Book).findOne({
      where: { id: bookId, isActive: true },
    });
    if (!book) {
      throw new NotFoundError("Book not found");
    }

    if (book.imageUrl?.startsWith("http")) {
      return NextResponse.redirect(book.imageUrl);
    }

    const attachment = await ds.getRepository<Attachment>(TABLES.Attachment).findOne({
      where: { entityType: "book", entityId: book.id },
      order: { createdAt: "DESC" },
    });

    if (!attachment) {
      throw new NotFoundError("Book picture not found");
    }

    if (attachment.url) {
      return NextResponse.redirect(attachment.url);
    }

    if (!attachment.contentBase64) {
      throw new NotFoundError("Book picture content unavailable");
    }

    const buffer = Buffer.from(attachment.contentBase64, "base64");
    const safeName = attachment.fileName.replace(/["\r\n]/g, "_");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
