export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.VERCEL === "1" ||
    process.env.NODE_ENV === "test"
  ) {
    return;
  }

  const { startDailyBackupScheduler } = await import("@/lib/backup/scheduler");
  startDailyBackupScheduler();
}
