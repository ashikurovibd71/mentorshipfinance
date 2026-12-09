import { notFound } from "next/navigation";
import { getStudentById } from "@/services/book-dispatch.service";
import { StudentDetailClient } from "@/components/books-dispatch/student-detail-client";
import type {
  BookRow,
  DeliveryRow,
  StudentRow,
} from "@/components/books-dispatch/types";

export const dynamic = "force-dynamic";

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const data = await getStudentById(id);
    return (
      <StudentDetailClient
        student={JSON.parse(JSON.stringify(data.student)) as StudentRow}
        book={data.book ? (JSON.parse(JSON.stringify(data.book)) as BookRow) : null}
        deliveries={JSON.parse(JSON.stringify(data.deliveries)) as DeliveryRow[]}
      />
    );
  } catch {
    notFound();
  }
}
