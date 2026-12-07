import { db } from "./db/connection.js";
import { isSeeded, migrate } from "./db/migrate.js";
import { seedDatabase } from "./db/seed.js";
import { createApp } from "./app.js";
import { env } from "./config/env.js";

migrate(db);
if (!isSeeded(db)) {
  console.log("No data found — seeding database...");
  seedDatabase(db);
}

const app = createApp(db);

app.listen(env.port, () => {
  console.log(`Backend listening on http://localhost:${env.port}`);
});
