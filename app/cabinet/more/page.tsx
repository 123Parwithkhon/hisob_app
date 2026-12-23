import Link from "next/link";
import {
  ChartColumn,
  ChevronRight,
  HandCoins,
  Repeat,
  Settings,
  Tags,
  Target,
  type LucideIcon,
} from "lucide-react";

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/cabinet/debts", label: "Долги", icon: HandCoins },
  { href: "/cabinet/goals", label: "Цели", icon: Target },
  { href: "/cabinet/reports", label: "Отчёты", icon: ChartColumn },
  { href: "/cabinet/recurring", label: "Регулярные платежи", icon: Repeat },
  { href: "/cabinet/categories", label: "Категории", icon: Tags },
  { href: "/cabinet/profile", label: "Настройки и профиль", icon: Settings },
];

export default function MorePage() {
  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-28 pt-6">
      <h1 className="mb-4 text-2xl font-bold">Ещё</h1>
      <ul className="divide-y rounded-xl border">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex min-h-14 items-center gap-3 px-4 active:bg-muted">
              <Icon className="h-5 w-5 text-primary" />
              <span className="flex-1 font-medium">{label}</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}