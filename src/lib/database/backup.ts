import { loadLocalEnv } from "./env-loader";

loadLocalEnv();

import { getDataSource } from "./data-source";
import { runScheduledDatabaseBackup } from "@/services/backup.service";

async function runCliBackup() {
  const force = !process.argv.includes("--scheduled");
  console.log(
    force
      ? "Running manual Mentorship Finance database backup..."
      : "Checking scheduled 10:00 PM BDT database backup..."
  );

  const result = await runScheduledDatabaseBackup({ force });
  console.log(JSON.stringify(result, null, 2));

  const ds = await getDataSource();
  if (ds.isInitialized) {
    await ds.destroy();
  }
}

runCliBackup().catch((error) => {
  console.error("Database backup failed:", error);
  process.exit(1);
});
