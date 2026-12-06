import { getDashboardData } from "@/services/dashboard.service";
import { getCompanySettings } from "@/services/settings.service";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  let initialData = null;
  let currencySymbol = "৳";
  let dbError: string | null = null;

  try {
    const [dash, settings] = await Promise.all([
      getDashboardData(),
      getCompanySettings(),
    ]);
    initialData = JSON.parse(JSON.stringify(dash));
    currencySymbol = settings.currencySymbol || "৳";
  } catch (err) {
    dbError =
      err instanceof Error
        ? err.message
        : "Unable to connect to Neon PostgreSQL database.";
  }

  return (
    <DashboardClient
      initialData={initialData}
      currencySymbol={currencySymbol}
      dbError={dbError}
    />
  );
}
