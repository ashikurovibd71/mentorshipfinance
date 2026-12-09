import { isCourierConfigured } from "@/lib/courier/providers";
import type { CourierEarningsSummary } from "@/lib/books/earnings";
import { listAccounts } from "@/services/account.service";
import {
  getBookDispatchSummaryReport,
  getCourierEarningsSummary,
  listBooks,
  listDeliveries,
  listRecentScans,
  listStudents,
} from "@/services/book-dispatch.service";
import { getCompanySettings, listCategories } from "@/services/settings.service";
import { BooksDispatchManager } from "@/components/books-dispatch/books-dispatch-manager";
import type {
  SimpleAccountOption,
  SimpleCategoryOption,
} from "@/components/books-dispatch/courier-earnings-card";
import type { BookDispatchReportPayload } from "@/components/books-dispatch/dispatch-reports-panel";
import type {
  BookRow,
  BookScanLogRow,
  DeliveryRow,
  StudentRow,
} from "@/components/books-dispatch/types";

export const dynamic = "force-dynamic";

export default async function BooksDispatchPage() {
  const [
    books,
    scans,
    students,
    deliveries,
    settings,
    dailyReport,
    earnings,
    accounts,
    incomeCategories,
  ] = await Promise.all([
    listBooks(),
    listRecentScans(50),
    listStudents(),
    listDeliveries(),
    getCompanySettings(),
    getBookDispatchSummaryReport({ period: "daily" }),
    getCourierEarningsSummary(),
    listAccounts(),
    listCategories("income"),
  ]);

  const activeProvider = settings.activeCourierProvider || "steadfast";
  const courierConfigured = isCourierConfigured(
    activeProvider,
    settings.courierConfigs
  );

  return (
    <BooksDispatchManager
      initialBooks={JSON.parse(JSON.stringify(books)) as BookRow[]}
      initialScans={JSON.parse(JSON.stringify(scans)) as BookScanLogRow[]}
      initialStudents={JSON.parse(JSON.stringify(students)) as StudentRow[]}
      initialDeliveries={JSON.parse(JSON.stringify(deliveries)) as DeliveryRow[]}
      initialReport={
        JSON.parse(JSON.stringify(dailyReport)) as BookDispatchReportPayload
      }
      initialEarnings={
        JSON.parse(JSON.stringify(earnings)) as CourierEarningsSummary
      }
      accounts={JSON.parse(JSON.stringify(accounts)) as SimpleAccountOption[]}
      incomeCategories={
        JSON.parse(JSON.stringify(incomeCategories)) as SimpleCategoryOption[]
      }
      companyName={settings.companyName || "Mentorship Finance"}
      tagline={settings.tagline || "EdTech Accounting & Financial Management"}
      activeCourierProvider={activeProvider}
      autoDispatchOnScan={settings.autoDispatchOnScan ?? true}
      courierConfigured={courierConfigured}
    />
  );
}
