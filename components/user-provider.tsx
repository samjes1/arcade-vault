"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface User {
  name: string;
}

export interface ScoreEntry {
  game: string;
  score: number;
  name: string;
}

interface UserContextValue {
  user: User | null;
  login: (u: User | null) => void;
  signOut: () => void;
  saveScore: (e: ScoreEntry) => void;
}

const USER_KEY = "av_user";
const SCORES_KEY = "av_scores";

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  // null en el primer render (igual en servidor y cliente); se hidrata tras montar
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(USER_KEY) || "null") as User | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hidratación desde localStorage tras montar
      if (stored) setUser(stored);
    } catch {}
  }, []);

  const login = useCallback((u: User | null) => {
    setUser(u);
    try {
      if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
      else localStorage.removeItem(USER_KEY);
    } catch {}
  }, []);

  const signOut = useCallback(() => login(null), [login]);

  const saveScore = useCallback((entry: ScoreEntry) => {
    try {
      const all = JSON.parse(localStorage.getItem(SCORES_KEY) || "[]");
      all.push({ ...entry, at: Date.now() });
      localStorage.setItem(SCORES_KEY, JSON.stringify(all));
    } catch {}
  }, []);

  const value = useMemo(() => ({ user, login, signOut, saveScore }), [user, login, signOut, saveScore]);

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser debe usarse dentro de <UserProvider>");
  return ctx;
}
