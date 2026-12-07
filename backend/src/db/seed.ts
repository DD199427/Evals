import type Database from "better-sqlite3";
import type { ApplicationStatus, Segment, TransactionChannel } from "../types/domain.js";

// Deterministic PRNG (mulberry32) so every seed run produces the same dataset.
function mulberry32(seed: number) {
  let a = seed;
  return function random(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(rand() * arr.length)] as T;
}

function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const BRANCHES = [
  { name: "Riverside Branch", city: "Portland", region: "West" },
  { name: "Lakeview Branch", city: "Chicago", region: "Midwest" },
  { name: "Harborfront Branch", city: "Boston", region: "Northeast" },
  { name: "Summit Branch", city: "Denver", region: "Mountain" },
  { name: "Bayside Branch", city: "San Francisco", region: "West" },
  { name: "Meridian Branch", city: "Austin", region: "South" },
  { name: "Northgate Branch", city: "Seattle", region: "West" },
  { name: "Capitol Branch", city: "Atlanta", region: "South" },
] as const;

// Deliberately skewed rejection rates per branch index so intent 2 (highest
// rejection rate) produces a meaningful, non-tied ranking.
const BRANCH_REJECTION_RATE = [0.1, 0.15, 0.35, 0.12, 0.08, 0.3, 0.18, 0.22];

const FIRST_NAMES = [
  "James", "Mary", "Robert", "Patricia", "John", "Jennifer", "Michael", "Linda",
  "William", "Elizabeth", "David", "Barbara", "Richard", "Susan", "Joseph", "Jessica",
  "Thomas", "Sarah", "Charles", "Karen", "Priya", "Wei", "Fatima", "Carlos",
  "Amara", "Yuki", "Diego", "Nadia", "Hiro", "Elena",
];
const LAST_NAMES = [
  "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
  "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson",
  "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Patel", "Chen", "Khan", "Silva",
];
const COMPANY_WORDS = [
  "Summit", "Harbor", "Pioneer", "Lumen", "Granite", "Cascade", "Vantage", "Clearwater",
  "Ironwood", "Meridian", "Beacon", "Northfield",
];
const COMPANY_SUFFIX = ["Logistics", "Trading Co.", "Partners", "Industries", "Supply Co.", "Holdings"];

function personName(): string {
  return `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
}

function companyName(): string {
  return `${pick(COMPANY_WORDS)} ${pick(COMPANY_SUFFIX)}`;
}

function monthsAgo(n: number, dayOfMonth: number): Date {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - n);
  d.setUTCDate(Math.min(dayOfMonth, 28));
  return d;
}

export function seedDatabase(database: Database.Database): void {
  database.exec(`
    DELETE FROM transactions;
    DELETE FROM onboarding_applications;
    DELETE FROM customers;
    DELETE FROM branches;
  `);

  const insertBranch = database.prepare(
    "INSERT INTO branches (id, name, city, region) VALUES (?, ?, ?, ?)",
  );
  BRANCHES.forEach((b, i) => {
    insertBranch.run(i + 1, b.name, b.city, b.region);
  });

  const insertCustomer = database.prepare(
    "INSERT INTO customers (id, name, segment, branch_id, created_at) VALUES (?, ?, ?, ?, ?)",
  );
  const customerCount = 80;
  const customers: { id: number; segment: Segment }[] = [];
  for (let i = 1; i <= customerCount; i++) {
    const segment: Segment = rand() < 0.6 ? "retail" : "SME";
    const name = segment === "retail" ? personName() : companyName();
    const branchId = randInt(1, BRANCHES.length);
    const createdAt = isoDate(monthsAgo(randInt(1, 23), randInt(1, 28)));
    insertCustomer.run(i, name, segment, branchId, createdAt);
    customers.push({ id: i, segment });
  }

  const insertApplication = database.prepare(
    `INSERT INTO onboarding_applications
      (customer_name, segment, branch_id, status, submitted_at, decided_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const monthsBack = 12;
  const totalApplications = 600;
  // Upward trend: later months (smaller "monthsAgoIndex") get proportionally more volume.
  const monthWeights = Array.from({ length: monthsBack }, (_, i) => 1 + (monthsBack - i) * 0.15);
  const weightSum = monthWeights.reduce((a, b) => a + b, 0);

  for (let m = 0; m < monthsBack; m++) {
    const monthsAgoIndex = monthsBack - 1 - m;
    const countForMonth = Math.round((monthWeights[m]! / weightSum) * totalApplications);
    // SME share grows over time: earlier months mostly retail, recent months more SME.
    const smeShare = 0.2 + (m / monthsBack) * 0.3;

    for (let a = 0; a < countForMonth; a++) {
      const branchId = randInt(1, BRANCHES.length);
      const rejectionRate = BRANCH_REJECTION_RATE[branchId - 1]!;
      const segment: Segment = rand() < smeShare ? "SME" : "retail";
      const name = segment === "retail" ? personName() : companyName();

      const submitted = monthsAgo(monthsAgoIndex, randInt(1, 28));
      const roll = rand();
      let status: ApplicationStatus;
      if (roll < rejectionRate) {
        status = "rejected";
      } else if (roll < rejectionRate + 0.1) {
        status = "pending";
      } else {
        status = "approved";
      }
      const decided =
        status === "pending"
          ? null
          : isoDate(new Date(submitted.getTime() + randInt(1, 10) * 86400000));

      insertApplication.run(
        name,
        segment,
        branchId,
        status,
        isoDate(submitted),
        decided,
      );
    }
  }

  const insertTransaction = database.prepare(
    "INSERT INTO transactions (customer_id, amount, transacted_at, channel) VALUES (?, ?, ?, ?)",
  );
  const channels: TransactionChannel[] = ["branch", "online", "atm", "mobile"];
  const transactionCount = 500;
  for (let i = 0; i < transactionCount; i++) {
    const customer = pick(customers);
    // Skewed amounts: SME customers trend toward larger, more varied transactions.
    const base = customer.segment === "SME" ? randInt(2000, 50000) : randInt(20, 4000);
    const amount = Math.round(base * (0.5 + rand())) / 1;
    const transactedAt = isoDate(monthsAgo(randInt(0, 11), randInt(1, 28)));
    insertTransaction.run(customer.id, amount, transactedAt, pick(channels));
  }
}
