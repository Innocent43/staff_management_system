import { create } from "zustand";

type PlatformAdminAuthState = {
  token: string | null;
  ready: boolean;
  setToken: (token: string) => void;
  setReady: (ready: boolean) => void;
  logout: () => void;
};

export const usePlatformAdminAuthStore =
  create<PlatformAdminAuthState>((set) => ({
    token: null,
    ready: false,

    setToken: (token) => set({ token, ready: true }),

    setReady: (ready) => set({ ready }),

    logout: () => set({ token: null, ready: true }),
  }));