import { create } from "zustand";
import { api, getStoredAuth, setStoredAuth } from "../lib/api";
import { disconnectSocket } from "../lib/socket";
import type { AuthTokens, PublicUser } from "../types";

interface AuthState {
  user: PublicUser | null;
  tokens: AuthTokens | null;
  ready: boolean;
  error: string | null;
  hydrate: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    role?: "admin" | "member";
  }) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  tokens: null,
  ready: false,
  error: null,
  hydrate: () => {
    const stored = getStoredAuth();
    set({
      user: stored?.user ?? null,
      tokens: stored?.tokens ?? null,
      ready: true
    });
  },
  login: async (email, password) => {
    set({ error: null });
    const { user, tokens } = await api.login(email, password);
    setStoredAuth({ user, tokens });
    set({ user, tokens });
  },
  register: async (input) => {
    set({ error: null });
    const { user, tokens } = await api.register(input);
    setStoredAuth({ user, tokens });
    set({ user, tokens });
  },
  logout: () => {
    setStoredAuth(null);
    disconnectSocket();
    set({ user: null, tokens: null });
  }
}));
