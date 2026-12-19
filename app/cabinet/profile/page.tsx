"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { auth, type AuthUser } from "@/lib/auth";
import { InstallButton } from "@/components/install-button";
import { BackupPanel } from "@/components/backup-panel";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    void auth.getUser().then(setUser);
  }, []);

  const logout = async () => {
    await auth.signOut();
    router.replace("/");
  };

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-28 pt-6">
      <h1 className="mb-6 text-2xl font-bold">Профиль</h1>

      <Card className="mb-6 flex items-center gap-4 p-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground">
          {user?.full_name.charAt(0).toUpperCase() ?? "?"}
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold">{user?.full_name}</p>
          <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
        </div>
      </Card>
      <InstallButton />
      <Link
        href="/cabinet/categories"
        className="mb-3 block rounded-lg border p-4 text-base font-medium"
      >
        Категории
      </Link>
      <Button
        variant="outline"
        className="h-12 w-full text-base"
        onClick={() => void logout()}
      >
        <BackupPanel />
        <LogOut className="h-5 w-5" /> Выйти
      </Button>
    </main>
  );
}