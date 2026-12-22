"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, LogOut } from "lucide-react";
import { BackupPanel } from "@/components/backup-panel";
import { InstallButton } from "@/components/install-button";
import { SettingsPanel } from "@/components/settings-panel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { auth, type AuthUser } from "@/lib/auth";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    void auth.getUser().then(setUser);
  }, []);

  const logout = async () => {
    if (!window.confirm("Выйти из аккаунта? Данные на устройстве сохранятся.")) {
      return;
    }
    await auth.signOut();
    router.replace("/");
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-md overflow-x-hidden px-4 pb-40 pt-6">
      <h1 className="mb-6 text-2xl font-bold">Профиль</h1>

      <Card className="mb-4 flex items-center gap-4 p-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground">
          {user?.full_name.charAt(0).toUpperCase() ?? "?"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{user?.full_name}</p>
          <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
        </div>
      </Card>

      <InstallButton />

      <Link
        href="/cabinet/categories"
        className="mb-3 flex items-center justify-between rounded-lg border p-4 text-base font-medium active:bg-muted"
      >
        Категории
        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </Link>

      <Link
        href="/cabinet/recurring"
        className="mb-3 flex items-center justify-between rounded-lg border p-4 text-base font-medium active:bg-muted"
      >
        Повторяющиеся операции
        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </Link>

      {user && <SettingsPanel userId={user.id} />}

      <BackupPanel />

      <Button
        variant="outline"
        className="h-12 w-full text-base"
        onClick={() => void logout()}
      >
        <LogOut className="h-5 w-5" /> Выйти
      </Button>
    </main>
  );
}