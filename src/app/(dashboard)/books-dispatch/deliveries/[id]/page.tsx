import { notFound } from "next/navigation";
import { getDeliveryById } from "@/services/book-dispatch.service";
import { getCompanySettings } from "@/services/settings.service";
import {
  DeliveryDetailClient,
  type DeliveryDetailData,
} from "@/components/books-dispatch/delivery-detail-client";

export const dynamic = "force-dynamic";

export default async function DeliveryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const [delivery, settings] = await Promise.all([
      getDeliveryById(id),
      getCompanySettings(),
    ]);
    return (
      <DeliveryDetailClient
        initialDelivery={
          JSON.parse(JSON.stringify(delivery)) as DeliveryDetailData
        }
        companyName={settings.companyName || "Mentorship Finance"}
        tagline={settings.tagline || "Book Inventory & Auto Courier Dispatch"}
      />
    );
  } catch {
    notFound();
  }
}
