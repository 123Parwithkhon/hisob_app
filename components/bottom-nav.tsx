"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartColumn,
  HandCoins,
  History,
  Home,
  Menu,
  Repeat,
  Settings,
  Tags,
  Split,
  Target,
  TrendingUp,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { BudgetAlerts } from "@/components/budget-alerts";
import { Logo } from "@/components/logo";
import { budgetAlertsEnabled, setBudgetAlerts } from "@/lib/budget-alerts";

type Item = { href: string; label: string; icon: LucideIcon };

const NAV: Item[] = [
  { href: "/cabinet", label: "Главная", icon: Home },
  { href: "/cabinet/history", label: "История", icon: History },
  { href: "/cabinet/wallets", label: "Счета", icon: Wallet },
  { href: "/cabinet/budgets", label: "Бюджеты", icon: TrendingUp },
];

const MENU: Item[] = [
  { href: "/cabinet/salary", label: "Smart Salary", icon: Split },
  { href: "/cabinet/currency", label: "Валюты", icon: Wallet },
  { href: "/cabinet/calendar", label: "Календарь", icon: Repeat },
  { href: "/cabinet/balance", label: "История баланса", icon: ChartColumn },
  { href: "/cabinet/forecast", label: "Прогноз", icon: TrendingUp },
  { href: "/cabinet/achievements", label: "Достижения", icon: Target },
  { href: "/cabinet/challenges", label: "Задания", icon: Target },
  { href: "/cabinet/debts", label: "Долги", icon: HandCoins },
  { href: "/cabinet/goals", label: "Цели", icon: Target },
  { href: "/cabinet/reports", label: "Отчёты", icon: ChartColumn },
  { href: "/cabinet/recurring", label: "Регулярные платежи", icon: Repeat },
  { href: "/cabinet/categories", label: "Категории", icon: Tags },
    { href: "/cabinet/category-stats", label: "Статистика категорий", icon: ChartColumn },
  { href: "/cabinet/profile", label: "Настройки и профиль", icon: Settings },
];

const tab = (active: boolean) =>
  `flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${
    active ? "font-semibold text-primary" : "text-muted-foreground"
  }`;

export function BottomNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState(true);
  const inMenu = MENU.some((m) => pathname.startsWith(m.href));

  // меню закрывается при переходе на другую страницу и по Esc
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    setAlerts(budgetAlertsEnabled());
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <BudgetAlerts />

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex max-w-md">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={tab(href === "/cabinet" ? pathname === href : pathname.startsWith(href))}
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate">{label}</span>
            </Link>
          ))}
          <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={tab(inMenu)}>
            <Menu className="h-5 w-5" />
            <span>Меню</span>
          </button>
        </div>
      </nav>

      {open && (
        <div className="fixed inset-0 z-50">
          <button type="button" aria-label="Закрыть меню" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/40" />
          <aside role="dialog" aria-label="Меню" className="absolute inset-y-0 right-0 flex w-72 max-w-[85%] flex-col overflow-y-auto border-l bg-background p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between pl-3">
              <p className="text-xl"><Logo /></p>
              <button type="button" aria-label="Закрыть" onClick={() => setOpen(false)} className="p-3">
                <X className="h-5 w-5" />
              </button>
            </div>
            {MENU.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex min-h-12 items-center gap-3 rounded-lg px-3 font-medium active:bg-muted ${
                  pathname.startsWith(href) ? "bg-muted" : ""
                }`}
              >
                <Icon className="h-5 w-5 text-primary" />
                {label}
              </Link>
            ))}
            <label className="mt-3 flex min-h-12 items-center justify-between gap-3 border-t px-3 pt-3 text-sm">
              Уведомления о бюджетах
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={alerts}
                onChange={(e) => {
                  setBudgetAlerts(e.target.checked);
                  setAlerts(e.target.checked);
                }}
              />
            </label>
          </aside>
        </div>
      )}
    </>
  );
}