"use client";

import { useEffect, useState } from "react";
import {
  Banknote,
  Briefcase,
  CreditCard,
  GraduationCap,
  Landmark,
  PiggyBank,
  Plus,
  Wallet as WalletIcon,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { Wallet } from "@/lib/types";

const ICONS: Record<string, LucideIcon> = {
  wallet: WalletIcon,
  banknote: Banknote,
  graduation: GraduationCap,
  piggy: PiggyBank,
  card: CreditCard,
  bank: Landmark,
  work: Briefcase,
};

const formatMoney = (value: number): string =>
  `${new Intl.NumberFormat("ru-RU").format(value)} сом.`;

export default function DashboardPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    const load = async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) {
        setSignedIn(false);
        setLoading(false);
        return;
      }

      // RLS гарантирует, что вернутся только кошельки текущего пользователя
      const { data, error: dbError } = await supabase
        .from("wallets")
        .select("*")
        .order("created_at", { ascending: true });

      if (dbError) {
        setError(dbError.message);
      } else {
        setWallets(
          (data ?? []).map((w) => ({ ...w, balance: Number(w.balance) })) as Wallet[]
        );
      }
      setLoading(false);
    };

    void load();
  }, []);

  const total = wallets.reduce((sum, w) => sum + w.balance, 0);

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-28 pt-6">
      <header className="mb-6">
        <p className="text-sm text-muted-foreground">Общий баланс</p>
        <h1 className="text-3xl font-bold tracking-tight">{formatMoney(total)}</h1>
      </header>

      <h2 className="mb-3 text-lg font-semibold">Конверты</h2>

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      )}

      {!loading && !signedIn && (
        <p className="text-sm text-muted-foreground">
          Войдите в аккаунт, чтобы увидеть свои конверты (авторизацию сделаем на Шаге 2).
        </p>
      )}

      {error && <p className="text-sm text-red-500">Ошибка: {error}</p>}

      {!loading && signedIn && !error && wallets.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Пока нет ни одного конверта. Добавим создание на следующем шаге.
        </p>
      )}

      <div className="space-y-3">
        {wallets.map((wallet) => {
          const Icon = ICONS[wallet.icon] ?? WalletIcon;
          return (
            <Card
              key={wallet.id}
              className="flex items-center justify-between border-0 p-4 text-white shadow-md"
              style={{ backgroundColor: wallet.color }}
            >
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-white/20 p-2.5">
                  <Icon className="h-6 w-6" />
                </div>
                <span className="text-base font-medium">{wallet.name}</span>
              </div>
              <span className="text-lg font-bold">{formatMoney(wallet.balance)}</span>
            </Card>
          );
        })}
      </div>

      {/* FAB */}
      <Button
        size="icon"
        aria-label="Добавить транзакцию"
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        <Plus className="h-7 w-7" />
      </Button>
    </main>
  );
}