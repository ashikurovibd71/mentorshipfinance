import { requirePageSession } from "@/lib/auth/session";
import {
  getCompanySettings,
  listCategories,
  listRecentAuditLogs,
  listUsers,
  sanitizeSettingsForClient,
} from "@/services/settings.service";
import { SettingsManager } from "@/components/settings/settings-manager";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [session, settings, categories, users, auditLogs] = await Promise.all([
    requirePageSession(),
    getCompanySettings(),
    listCategories(),
    listUsers(),
    listRecentAuditLogs(40),
  ]);

  return (
    <SettingsManager
      initialSettings={JSON.parse(JSON.stringify(sanitizeSettingsForClient(settings)))}
      initialCategories={JSON.parse(JSON.stringify(categories))}
      initialUsers={JSON.parse(JSON.stringify(users))}
      initialAuditLogs={JSON.parse(JSON.stringify(auditLogs))}
      currentUserRole={session.role}
      currentUserId={session.userId}
    />
  );
}
