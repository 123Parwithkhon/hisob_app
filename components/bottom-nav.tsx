"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  History,
  Home,
  Menu,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/cabinet", label: "Главная", icon: Home },
  { href: "/cabinet/history", label: "История", icon: History },
  { href: "/cabinet/wallets", label: "Счета", icon: Wallet },
  { href: "/cabinet/budgets", label: "Бюджеты", icon: TrendingUp },
  { href: "/cabinet/more", label: "Ещё", icon: Menu },
];

/** Разделы, при которых подсвечивается «Ещё» */
const IN_MORE = ["more", "debts", "goals", "reports", "recurring", "categories", "profile"];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex max-w-md">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/cabinet"
              ? pathname === href
              : href === "/cabinet/more"
                ? IN_MORE.some((p) => pathname.startsWith(`/cabinet/${p}`))
                : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${
                active ? "font-semibold text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}