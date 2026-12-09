import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { verifyStudentInviteToken } from "@/lib/auth/invite";
import { listPublicActiveBooksForRegistration } from "@/services/book-dispatch.service";
import { getCompanySettings } from "@/services/settings.service";
import { Card, CardContent } from "@/components/ui/card";
import { StudentRegisterForm } from "@/components/books-dispatch/student-register-form";

export const dynamic = "force-dynamic";

export default async function StudentRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const invite = token ? await verifyStudentInviteToken(token) : null;

  let companyName = "Mentorship Finance";
  let tagline = "EdTech Accounting & Financial Management";
  try {
    const settings = await getCompanySettings();
    companyName = settings.companyName || companyName;
    tagline = settings.tagline || tagline;
  } catch {
    // fallback if settings not loaded
  }

  const books =
    invite && token
      ? await listPublicActiveBooksForRegistration(token)
      : [];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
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
                This student book registration link is missing, invalid, or has expired. Please ask{" "}
                <strong>{companyName}</strong> to share a new registration link.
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
          <StudentRegisterForm
            token={token}
            books={books}
            defaultBookId={invite.defaultBookId ?? null}
            companyName={companyName}
            tagline={tagline}
          />
        )}
      </div>
    </main>
  );
}
