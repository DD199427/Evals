export type Segment = "retail" | "SME";
export type ApplicationStatus = "approved" | "rejected" | "pending";
export type TransactionChannel = "branch" | "online" | "atm" | "mobile";

export interface Branch {
  id: number;
  name: string;
  city: string;
  region: string;
}

export interface Customer {
  id: number;
  name: string;
  segment: Segment;
  branch_id: number;
  created_at: string;
}

export interface OnboardingApplication {
  id: number;
  customer_name: string;
  segment: Segment;
  branch_id: number;
  status: ApplicationStatus;
  submitted_at: string;
  decided_at: string | null;
}

export interface Transaction {
  id: number;
  customer_id: number;
  amount: number;
  transacted_at: string;
  channel: TransactionChannel;
}
