
import { create } from "zustand";

type AuthState = {
  token: string | null;
  ready: boolean;
  setToken: (token: string) => void;
  setReady: (ready: boolean) => void;
  logout: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  ready: false,

  setToken: (token) => set({ token, ready: true }),

  setReady: (ready) => set({ ready }),

  logout: () => set({ token: null, ready: true }),
}));
