import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { verifyEmployeeInviteToken } from "@/lib/auth/invite";
import { getCompanySettings } from "@/services/settings.service";
import { Card, CardContent } from "@/components/ui/card";
import { EmployeeEnrollForm } from "@/components/ledger/employee-enroll-form";

export const dynamic = "force-dynamic";

export default async function EnrollPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const invite = token ? await verifyEmployeeInviteToken(token) : null;

  let companyName = "Mentorship Finance";
  try {
    const settings = await getCompanySettings();
    companyName = settings.companyName || companyName;
  } catch {
    // fallback if settings not loaded
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        {!invite || !token ? (
          <Card className="border-amber-200 bg-white shadow-sm">
            <CardContent className="p-8 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="text-xl font-bold text-slate-900">
                Invalid or Expired Registration Link
              </h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                This enrollment link is missing, invalid, or has expired. Please ask your
                administrator at <strong>{companyName}</strong> to generate a new
                registration link from the Ledger page.
              </p>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="text-sm font-medium text-brand-700 hover:underline"
                >
                  Admin Sign In
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <EmployeeEnrollForm
            token={token}
            roleScope={invite.roleScope}
            companyName={companyName}
          />
        )}
      </div>
    </main>
  );
}
