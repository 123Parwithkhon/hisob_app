import {
  Banknote,
  Briefcase,
  CreditCard,
  GraduationCap,
  Landmark,
  PiggyBank,
  Wallet as WalletIcon,
  type LucideIcon,
} from "lucide-react";

export const WALLET_ICONS: Record<string, LucideIcon> = {
  wallet: WalletIcon,
  banknote: Banknote,
  graduation: GraduationCap,
  piggy: PiggyBank,
  card: CreditCard,
  bank: Landmark,
  work: Briefcase,
};

export const WALLET_COLORS: string[] = [
  "#16a34a",
  "#2563eb",
  "#9333ea",
  "#dc2626",
  "#ea580c",
  "#0891b2",
  "#475569",
];