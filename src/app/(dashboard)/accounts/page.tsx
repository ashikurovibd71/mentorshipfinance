import { listAccounts } from "@/services/account.service";
import { getCompanySettings } from "@/services/settings.service";
import {
  AccountsManager,
  type AccountItem,
} from "@/components/accounts/accounts-manager";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const [accounts, settings] = await Promise.all([
    listAccounts(),
    getCompanySettings(),
  ]);

  return (
    <AccountsManager
      initialAccounts={JSON.parse(JSON.stringify(accounts)) as AccountItem[]}
      currencySymbol={settings.currencySymbol || "৳"}
    />
  );
}
