"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";

interface Props {
  mode: "login" | "register";
}

export function AuthForm({ mode }: Props) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Если уже вошли, сразу в кабинет
  useEffect(() => {
    void auth.getUser().then((u) => {
      if (u) router.replace("/cabinet");
    });
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isRegister) await auth.signUp(email, password, fullName);
      else await auth.signIn(email, password);
      router.replace("/cabinet");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Что-то пошло не так");
      setBusy(false);
    }
  };

  const input = "w-full rounded-lg border bg-background px-3 py-3 text-base";

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Link href="/" className="mb-8 text-2xl font-bold text-primary">
        Хисоб
      </Link>
      <h1 className="mb-1 text-2xl font-bold">
        {isRegister ? "Создать аккаунт" : "С возвращением"}
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        {isRegister ? "Это займёт минуту" : "Войдите, чтобы продолжить"}
      </p>

      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        {isRegister && (
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ваше имя"
            autoComplete="name"
            className={input}
          />
        )}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="email"
          className={input}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Пароль (от 6 символов)"
          autoComplete={isRegister ? "new-password" : "current-password"}
          className={input}
        />

        {error && <p className="text-sm text-red-500">{error}</p>}

        <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
          {isRegister ? "Зарегистрироваться" : "Войти"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {isRegister ? (
          <>
            Уже есть аккаунт?{" "}
            <Link href="/login" className="font-medium text-primary">
              Войти
            </Link>
          </>
        ) : (
          <>
            Нет аккаунта?{" "}
            <Link href="/register" className="font-medium text-primary">
              Создать
            </Link>
          </>
        )}
      </p>
    </main>
  );
}