import { notFound } from "next/navigation";
import { getBookById } from "@/services/book-dispatch.service";
import { getCompanySettings } from "@/services/settings.service";
import { BookDetailClient } from "@/components/books-dispatch/book-detail-client";
import type {
  BookRow,
  BookScanLogRow,
  DeliveryRow,
  StudentRow,
} from "@/components/books-dispatch/types";

export const dynamic = "force-dynamic";

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const [data, settings] = await Promise.all([
      getBookById(id),
      getCompanySettings(),
    ]);
    return (
      <BookDetailClient
        book={JSON.parse(JSON.stringify(data.book)) as BookRow}
        scanLogs={JSON.parse(JSON.stringify(data.scanLogs)) as BookScanLogRow[]}
        deliveries={
          JSON.parse(JSON.stringify(data.deliveries)) as Array<
            DeliveryRow & { student?: StudentRow }
          >
        }
        students={JSON.parse(JSON.stringify(data.students)) as StudentRow[]}
        companyName={settings.companyName || "Mentorship Finance"}
        tagline={settings.tagline || "EdTech Accounting & Financial Management"}
      />
    );
  } catch {
    notFound();
  }
}
