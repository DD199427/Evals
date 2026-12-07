import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import type { AddressInfo } from "node:net";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = fs.readFileSync(path.join(__dirname, "../../src/db/schema.sql"), "utf-8");

let baseUrl: string;
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;

beforeAll(() => {
  const db = new Database(":memory:");
  db.exec(schemaSql);
  const app = createApp(db);
  server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://localhost:${port}`;
});

afterAll(() => {
  server.close();
});

describe("internal routes are not mounted when EVAL_MODE is unset", () => {
  it("returns 404 for POST /api/internal/classify", async () => {
    const res = await fetch(`${baseUrl}/api/internal/classify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "test" }),
    });
    expect(res.status).toBe(404);
  });

  it("returns 404 for GET /api/internal/stats", async () => {
    const res = await fetch(`${baseUrl}/api/internal/stats`);
    expect(res.status).toBe(404);
  });
});
