import { requirePageSession } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";
import { getCompanySettings } from "@/services/settings.service";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requirePageSession();
  let companyName = "Mentorship Finance";
  try {
    const settings = await getCompanySettings();
    companyName = settings.companyName;
  } catch {
    // Fallback if database is not yet initialized
  }

  return (
    <AppShell user={session} companyName={companyName}>
      {children}
    </AppShell>
  );
}
