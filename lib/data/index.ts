import { localWalletRepo } from "./wallets";
import { localCategoryRepo } from "./categories";
import { localTransactionRepo } from "./transactions";
import { localDebtRepo } from "./debts";
import { localBudgetRepo } from "./budgets";
import { localGoalRepo } from "./goals";
import { localTransferRepo } from "./transfers";
import { localRecurringRepo } from "./recurring";
import { localSavingsRepo } from "./savings";

export const walletRepo = localWalletRepo;
export const categoryRepo = localCategoryRepo;
export const transactionRepo = localTransactionRepo;
export const debtRepo = localDebtRepo;
export const budgetRepo = localBudgetRepo;
export const goalRepo = localGoalRepo;
export const transferRepo = localTransferRepo;
export const recurringRepo = localRecurringRepo;
export const savingsRepo = localSavingsRepo;