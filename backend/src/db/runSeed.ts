import { db } from "./connection.js";
import { migrate } from "./migrate.js";
import { seedDatabase } from "./seed.js";

migrate(db);
seedDatabase(db);

console.log("Database seeded successfully.");
db.close();
