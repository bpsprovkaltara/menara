"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname } from "next/navigation";

// ponytail: setter map sederhana — bukan sistem config, tidak ada reducer/action
type OverrideMap = Record<string, string>;

type BreadcrumbLabelContextValue = {
  overrides: OverrideMap;
  set: (pathname: string, label: string) => void;
  unset: (pathname: string) => void;
};

const BreadcrumbLabelContext = createContext<BreadcrumbLabelContextValue>({
  overrides: {},
  set: () => {},
  unset: () => {},
});

export function BreadcrumbLabelProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [overrides, setOverrides] = useState<OverrideMap>({});

  const set = useCallback((pathname: string, label: string) => {
    setOverrides((prev) => ({ ...prev, [pathname]: label }));
  }, []);

  const unset = useCallback((pathname: string) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[pathname];
      return next;
    });
  }, []);

  return (
    <BreadcrumbLabelContext.Provider value={{ overrides, set, unset }}>
      {children}
    </BreadcrumbLabelContext.Provider>
  );
}

/**
 * Hook opt-in untuk halaman detail agar leaf breadcrumb menampilkan nama dinamis.
 * Panggil sekali di komponen client co-located dengan halaman server.
 *
 * @example
 * // set-breadcrumb-label.tsx (co-located, "use client")
 * export function SetBreadcrumbLabel({ label }: { label: string }) {
 *   useBreadcrumbLabel(label);
 *   return null;
 * }
 */
export function useBreadcrumbLabel(label: string) {
  const pathname = usePathname();
  const { set, unset } = useContext(BreadcrumbLabelContext);

  useEffect(() => {
    set(pathname, label);
    return () => unset(pathname);
  }, [pathname, label, set, unset]);
}

export function useBreadcrumbOverrides(): OverrideMap {
  return useContext(BreadcrumbLabelContext).overrides;
}
