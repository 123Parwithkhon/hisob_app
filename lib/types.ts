export type TxType = "income" | "expense";
export type TxStatus = "planned" | "actual";
/** regular: обычный доход/расход; остальные не попадают в отчёты */
export type TxKind = "regular" | "goal" | "debt" | "adjustment";
export type WalletKind = "card" | "envelope" | "savings" | "deposit" | "cash";

export interface Wallet {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  balance: number;
  created_at: string;
  kind?: WalletKind;
  last4?: string | null;
  note?: string | null;
  archived?: boolean;
  exclude_from_total?: boolean;
  /** Баланс до первой операции */
  opening_balance?: number;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  type: TxType;
  icon: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  wallet_id: string;
  category_id: string | null;
  amount: number;
  type: TxType;
  status: TxStatus;
  planned_date: string | null;
  actual_date: string | null;
  title: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
  /** Из какого расписания создана операция */
  recurring_id?: string;
  kind?: TxKind;
  /** id взноса в цель или платежа по долгу */
  link_id?: string;
}

export type Frequency = "weekly" | "monthly" | "yearly";

export interface Recurring {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  type: TxType;
  wallet_id: string;
  category_id: string | null;
  frequency: Frequency;
  /** Первая дата: задаёт день недели, число месяца или дату в году */
  start_date: string;
  /** По какую дату плановые операции уже созданы */
  generated_until: string | null;
  is_active: boolean;
  created_at: string;
}

export type DebtType = "i_owe" | "owed_to_me";
export type DebtStatus = "active" | "partial" | "paid";
export type InterestPeriod = "month" | "year";

export interface Debt {
  id: string;
  user_id: string;
  counterparty_name: string;
  type: DebtType;
  principal_amount: number;
  interest_rate: number;
  interest_period: InterestPeriod;
  start_date: string;
  due_date: string | null;
  status: DebtStatus;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface DebtPayment {
  id: string;
  user_id: string;
  debt_id: string;
  amount: number;
  payment_date: string;
  note: string | null;
  created_at: string;
}

export type BudgetPeriod = "monthly" | "weekly";

export interface Budget {
  id: string;
  user_id: string;
  category_id: string;
  limit_amount: number;
  period: BudgetPeriod;
  is_active: boolean;
  created_at: string;
}

export type GoalStatus = "active" | "completed" | "paused";

export interface Goal {
  id: string;
  user_id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  linked_wallet_id: string | null;
  target_date: string | null;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface SavingRule {
  id: string;
  user_id: string;
  goal_id: string;
  percent: number;
  is_active: boolean;
  created_at: string;
}

export interface GoalContribution {
  id: string;
  user_id: string;
  goal_id: string;
  amount: number;
  contribution_date: string;
  note: string | null;
  created_at: string;
}

export interface Transfer {
  id: string;
  user_id: string;
  from_wallet_id: string;
  to_wallet_id: string;
  amount: number;
  transfer_date: string;
  note: string | null;
  created_at: string;
}