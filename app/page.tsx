import Link from "next/link";
import {
  Bell,
  CalendarCheck,
  HandCoins,
  Mic,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { DemoButton } from "@/components/demo-button";
const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Wallet,
    title: "Конверты",
    text: "Ойлик, стипендия, депозит: каждый источник денег отдельно и всегда на виду.",
  },
  {
    icon: CalendarCheck,
    title: "План и факт",
    text: "Запиши, что нужно оплатить, и отметь галочкой, когда оплатил.",
  },
  {
    icon: HandCoins,
    title: "Долги",
    text: "Кто кому должен, проценты и частичные платежи: ничего не забудется.",
  },
  {
    icon: Bell,
    title: "Бюджеты",
    text: "Лимит на категорию и предупреждение, пока ты не вышел за рамки.",
  },
  {
    icon: Target,
    title: "Цели",
    text: "Копи на ноутбук или поездку и смотри, когда достигнешь цели.",
  },
  {
    icon: Mic,
    title: "Голосовой ввод",
    text: "Скажи «400 еда ойлик», и трата записана.",
  },
];

export default function LandingPage() {
  return (
    <main className="mx-auto min-h-screen max-w-md px-6 pb-16">
      <header className="flex items-center justify-between py-5">
                <span className="text-xl"><Logo /></span>
        <Link href="/login" className="text-sm font-medium">
          Войти
        </Link>
                  <DemoButton />
      </header>

      <section className="pb-12 pt-10">
        <h1 className="text-4xl font-bold leading-tight tracking-tight">
          Деньги под контролем. Без заметок.
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Личный учёт финансов, который открывается на телефоне и записывает
          трату за пару касаний.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Link href="/register" className={buttonVariants({ size: "lg" })}>
            Начать бесплатно
          </Link>
          <Link
            href="/login"
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            У меня уже есть аккаунт
          </Link>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Что внутри</h2>
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex gap-4 rounded-xl border p-4">
            <div className="h-fit rounded-lg bg-primary/10 p-2.5 text-primary">
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="mt-12 rounded-2xl bg-primary p-6 text-primary-foreground">
        <h2 className="text-xl font-bold">Попробуй сегодня</h2>
        <p className="mt-2 text-sm opacity-90">
          Регистрация занимает минуту, а первый конверт уже ждёт тебя.
        </p>
        <Link
          href="/register"
          className={`${buttonVariants({ variant: "secondary", size: "lg" })} mt-4 w-full`}
        >
          Создать аккаунт
        </Link>
      </section>

      <footer className="mt-10 text-center text-xs text-muted-foreground">
        © Хисоб
      </footer>
    </main>
  );
}
