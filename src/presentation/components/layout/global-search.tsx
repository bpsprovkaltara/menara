"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@bpsprovkaltara/design-system";
import {
  ENTITY_SOURCES,
  MIN_QUERY_LENGTH,
  buildEntityRequestUrl,
  filterNavTargets,
  shouldSearchEntities,
  toSearchTargets,
  type SearchTarget,
} from "./global-search-config";
import type { NavItem } from "./nav-config";

const DEBOUNCE_MS = 300;

type ResultGroup = { group: string; targets: SearchTarget[] };

export function GlobalSearch({ navItems, role }: { navItems: NavItem[]; role: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Hasil disimpan bersama query asalnya supaya reset saat mengetik cukup
  // diturunkan (derived), bukan lewat setState di dalam effect.
  const [result, setResult] = useState<{ query: string; groups: ResultGroup[] } | null>(null);

  const canSearchEntities = shouldSearchEntities(role);
  const navTargets = useMemo(() => filterNavTargets(navItems, query), [navItems, query]);

  const trimmedQuery = query.trim();
  // Panel hanya muncul setelah user mengetik — fokus saja tidak cukup.
  const showPanel = open && trimmedQuery.length > 0;
  const shouldFetch =
    showPanel && canSearchEntities && trimmedQuery.length >= MIN_QUERY_LENGTH;
  const entityGroups =
    shouldFetch && result?.query === trimmedQuery ? result.groups : [];
  const loading = shouldFetch && result?.query !== trimmedQuery;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    // KEPALA/PEGAWAI tidak pernah memicu request: ketiga endpoint HR-only.
    if (!shouldFetch) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      const settled = await Promise.allSettled(
        ENTITY_SOURCES.map(async (source) => {
          const response = await fetch(
            buildEntityRequestUrl(source.endpoint, trimmedQuery),
            { signal: controller.signal },
          );
          if (!response.ok) throw new Error(`HTTP ${response.status}`);

          const body: unknown = await response.json();
          const rows =
            typeof body === "object" && body !== null && Array.isArray((body as { data?: unknown }).data)
              ? ((body as { data: unknown[] }).data)
              : [];

          return { group: source.group, targets: toSearchTargets(source.kind, rows) };
        }),
      );

      if (controller.signal.aborted) return;

      // Satu endpoint gagal tidak mematikan grup lain.
      setResult({
        query: trimmedQuery,
        groups: settled
          .filter((settledResult) => settledResult.status === "fulfilled")
          .map((settledResult) => settledResult.value)
          .filter((group) => group.targets.length > 0),
      });
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [shouldFetch, trimmedQuery]);

  function close() {
    setOpen(false);
    inputRef.current?.blur();
  }

  function handleSelect(href: string) {
    setQuery("");
    close();
    router.push(href);
  }

  const hasResults = navTargets.length > 0 || entityGroups.length > 0;

  return (
    <Command
      shouldFilter={false}
      label="Pencarian global"
      // h-auto + overflow-visible membatalkan default DS (h-full, overflow-hidden)
      // yang dipakai untuk mode dialog; di sini panel saran harus keluar kotak.
      className="relative h-auto w-full max-w-sm overflow-visible rounded-lg border border-border-subtle bg-surface-sunken focus-within:ring-2 focus-within:ring-ring [&_[data-slot=command-input-wrapper]]:border-b-0"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <CommandInput
        ref={inputRef}
        value={query}
        onValueChange={(value) => {
          setQuery(value);
          setOpen(value.trim().length > 0);
        }}
        // Fokus ulang hanya membuka kembali panel bila teksnya masih ada.
        onFocus={() => setOpen(trimmedQuery.length > 0)}
        onBlur={() => setOpen(false)}
        placeholder="Cari halaman, pegawai…"
        aria-keyshortcuts="Meta+K Control+K"
        // Underline fokus bawaan DS (inset shadow 2px) dibuang; state fokus
        // ditandai ring pada container agar kotaknya terbaca utuh.
        className="h-9 focus-visible:shadow-none"
      />

      {showPanel && (
        <div
          // Cegah blur input saat item diklik — tanpa ini panel keluar dari DOM
          // sebelum onSelect sempat jalan.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute top-full left-0 z-50 mt-2 w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-border-subtle bg-popover shadow-elevation-3"
        >
          <CommandList className="max-h-[min(60vh,320px)]">
            {!hasResults && (
              <CommandEmpty>{loading ? "Mencari…" : "Tidak ada hasil."}</CommandEmpty>
            )}

            {navTargets.length > 0 && (
              <CommandGroup heading="Halaman">
                {navTargets.map((target) => (
                  <CommandItem
                    key={target.id}
                    value={target.id}
                    onSelect={() => handleSelect(target.href)}
                  >
                    {target.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {entityGroups.map((group) => (
              <CommandGroup key={group.group} heading={group.group}>
                {group.targets.map((target) => (
                  <CommandItem
                    key={target.id}
                    value={target.id}
                    onSelect={() => handleSelect(target.href)}
                  >
                    <span className="truncate">{target.label}</span>
                    {target.hint && (
                      <span className="ml-auto shrink-0 truncate pl-3 text-xs text-content-tertiary">
                        {target.hint}
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </div>
      )}
    </Command>
  );
}
