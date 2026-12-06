import { loadLocalEnv } from "./env-loader";

loadLocalEnv();

import { getDataSource } from "./data-source";

async function runMigrations() {
  console.log("Connecting to PostgreSQL...");
  const ds = await getDataSource();
  console.log("Running TypeORM migrations...");
  const executed = await ds.runMigrations();
  if (executed.length === 0) {
    console.log("No pending migrations.");
  } else {
    for (const migration of executed) {
      console.log(`Executed migration: ${migration.name}`);
    }
  }
  await ds.destroy();
  console.log("Migrations complete.");
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
