import { newId } from "@/lib/data/store";
import { DEMO_ID, isDemo, setDemo } from "@/lib/demo-flag";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
}

export interface AuthService {
  getUser(): Promise<AuthUser | null>;
  signUp(email: string, password: string, fullName: string): Promise<AuthUser>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
}

interface StoredUser extends AuthUser {
  salt: string;
  password_hash: string;
}

const USERS_KEY = "hisob:users";
const SESSION_KEY = "hisob:session";

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredUser[]) : [];
  } catch {
    return [];
  }
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Запасной вариант, если сайт открыт по http с телефона (нет crypto.subtle)
  let h = 5381;
  data.forEach((byte) => {
    h = ((h << 5) + h + byte) | 0;
  });
  return `weak-${h}`;
}

const publicUser = (u: StoredUser): AuthUser => ({
  id: u.id,
  email: u.email,
  full_name: u.full_name,
});

export const localAuth: AuthService = {
  async getUser() {
    if (isDemo()) return { id: DEMO_ID, email: "demo@hisob", full_name: "Демо" };
    const id = localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    const user = readUsers().find((u) => u.id === id);
    return user ? publicUser(user) : null;
  },

  async signUp(email, password, fullName) {
    const mail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(mail)) throw new Error("Введите корректный email");
    if (password.length < 6) throw new Error("Пароль не короче 6 символов");
    if (!fullName.trim()) throw new Error("Введите имя");

    const users = readUsers();
    if (users.some((u) => u.email === mail)) {
      throw new Error("Этот email уже зарегистрирован");
    }

    const salt = newId();
    const user: StoredUser = {
      id: newId(),
      email: mail,
      full_name: fullName.trim(),
      salt,
      password_hash: await hashPassword(password, salt),
    };
    localStorage.setItem(USERS_KEY, JSON.stringify([...users, user]));
    setDemo(false);
    localStorage.setItem(SESSION_KEY, user.id);
    return publicUser(user);
  },

  async signIn(email, password) {
    const mail = email.trim().toLowerCase();
    const user = readUsers().find((u) => u.email === mail);
    const hash = user ? await hashPassword(password, user.salt) : "";
    if (!user || hash !== user.password_hash) {
      throw new Error("Неверный email или пароль");
    }
    setDemo(false);
    localStorage.setItem(SESSION_KEY, user.id);
    return publicUser(user);
  },

  async signOut() {
    // выход из демо не должен завершать настоящий сеанс
    if (isDemo()) return setDemo(false);
    localStorage.removeItem(SESSION_KEY);
    await caches.delete("hisob-digest").catch(() => false);
    localStorage.removeItem("hisob-ui:notify");
  },
};

export const auth: AuthService = localAuth;