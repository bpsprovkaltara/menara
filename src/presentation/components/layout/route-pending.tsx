"use client";

import {
  createContext,
  useContext,
  useMemo,
  useTransition,
  type ReactNode,
  type TransitionStartFunction,
} from "react";

type RoutePending = {
  pending: boolean;
  startTransition: TransitionStartFunction;
};

const RoutePendingContext = createContext<RoutePending | null>(null);

/**
 * Satu `useTransition` untuk navigasi URL di dalam dashboard (filter, reset).
 * Selama payload RSC belum tiba, `PageTransition` meredupkan tabel halaman
 * agar perubahan filter tidak terasa membeku.
 */
export function RoutePendingProvider({ children }: { children: ReactNode }) {
  const [pending, startTransition] = useTransition();
  const value = useMemo(() => ({ pending, startTransition }), [pending, startTransition]);
  return <RoutePendingContext.Provider value={value}>{children}</RoutePendingContext.Provider>;
}

export function useRoutePending(): boolean {
  return useContext(RoutePendingContext)?.pending ?? false;
}

const jalankanLangsung: TransitionStartFunction = (callback) => {
  void callback();
};

/** Di luar provider (mis. render uji) callback dijalankan langsung. */
export function useRouteTransition(): TransitionStartFunction {
  return useContext(RoutePendingContext)?.startTransition ?? jalankanLangsung;
}
