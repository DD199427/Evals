import type Database from "better-sqlite3";
import type { ZodSchema } from "zod";
import type { IntentId } from "../types/intents.js";
import type { AskResultPayload } from "../types/api.js";
import {
  MonthsBackParamsSchema,
  TopCustomersParamsSchema,
  type MonthsBackParams,
  type TopCustomersParams,
} from "../validation/schemas.js";
import { run as runMonthlyOnboardingBySegment } from "./monthlyOnboardingBySegment.js";
import { run as runBranchRejectionRate } from "./branchRejectionRate.js";
import { run as runRetailVsSmeVolume } from "./retailVsSmeVolume.js";
import { run as runTopFiveCustomersByTransactionValue } from "./topFiveCustomersByTransactionValue.js";

interface IntentDefinition<P> {
  id: IntentId;
  paramsSchema: ZodSchema<P>;
  run: (db: Database.Database, params: P) => AskResultPayload;
}

// Closed, compile-time-checked map: every IntentId must have an entry, and no
// id outside this union can ever be looked up here. This is the whitelist that
// stands between classifier output and SQL execution.
export const registry: { [K in IntentId]: IntentDefinition<any> } = {
  monthlyOnboardingBySegment: {
    id: "monthlyOnboardingBySegment",
    paramsSchema: MonthsBackParamsSchema,
    run: runMonthlyOnboardingBySegment,
  } satisfies IntentDefinition<MonthsBackParams>,
  branchRejectionRate: {
    id: "branchRejectionRate",
    paramsSchema: MonthsBackParamsSchema,
    run: runBranchRejectionRate,
  } satisfies IntentDefinition<MonthsBackParams>,
  retailVsSmeVolume: {
    id: "retailVsSmeVolume",
    paramsSchema: MonthsBackParamsSchema,
    run: runRetailVsSmeVolume,
  } satisfies IntentDefinition<MonthsBackParams>,
  topFiveCustomersByTransactionValue: {
    id: "topFiveCustomersByTransactionValue",
    paramsSchema: TopCustomersParamsSchema,
    run: runTopFiveCustomersByTransactionValue,
  } satisfies IntentDefinition<TopCustomersParams>,
};

export function isKnownIntent(id: string): id is IntentId {
  return Object.prototype.hasOwnProperty.call(registry, id);
}
