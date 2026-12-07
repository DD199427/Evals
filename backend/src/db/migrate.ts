import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type Database from "better-sqlite3";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function migrate(database: Database.Database): void {
  const schemaSql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf-8");
  database.exec(schemaSql);
}

export function isSeeded(database: Database.Database): boolean {
  const row = database.prepare("SELECT COUNT(*) AS count FROM branches").get() as {
    count: number;
  };
  return row.count > 0;
}
