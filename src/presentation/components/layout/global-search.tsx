"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CommandGroup,
  CommandItem,
} from "@/presentation/components/ui/command";
import { CommandSearch } from "@/presentation/components/ui/command-search";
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
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; groups: ResultGroup[] } | null>(
    null
  );

  const canSearchEntities = shouldSearchEntities(role);
  const navTargets = useMemo(() => filterNavTargets(navItems, query), [navItems, query]);

  const trimmedQuery = query.trim();
  const showPanel = trimmedQuery.length > 0;
  const shouldFetch =
    showPanel && canSearchEntities && trimmedQuery.length >= MIN_QUERY_LENGTH;
  const entityGroups =
    shouldFetch && result?.query === trimmedQuery ? result.groups : [];
  const loading = shouldFetch && result?.query !== trimmedQuery;
  const hasResults = navTargets.length > 0 || entityGroups.length > 0;

  useEffect(() => {
    if (!shouldFetch) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      const settled = await Promise.allSettled(
        ENTITY_SOURCES.map(async (source) => {
          const response = await fetch(
            buildEntityRequestUrl(source.endpoint, trimmedQuery),
            { signal: controller.signal }
          );
          if (!response.ok) throw new Error(`HTTP ${response.status}`);

          const body: unknown = await response.json();
          const rows =
            typeof body === "object" &&
            body !== null &&
            Array.isArray((body as { data?: unknown }).data)
              ? (body as { data: unknown[] }).data
              : [];

          return { group: source.group, targets: toSearchTargets(source.kind, rows) };
        })
      );

      if (controller.signal.aborted) return;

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

  function handleSelect(href: string) {
    setQuery("");
    router.push(href);
  }

  return (
    <CommandSearch
      value={query}
      onValueChange={setQuery}
      placeholder="Cari halaman, pegawai…"
      label="Pencarian global"
      // CommandSearch DS memasang dua cincin fokus: root membulat dan pembungkus
      // input bersudut tajam, sehingga sudutnya tampak campur. Sisakan cincin root.
      className="[&_[data-slot=command-input-wrapper]]:ring-0!"
      loading={loading}
      emptyLabel={loading ? "Mencari…" : "Tidak ada hasil."}
    >
      {showPanel && hasResults ? (
        <>
          {navTargets.length > 0 ? (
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
          ) : null}

          {entityGroups.map((group) => (
            <CommandGroup key={group.group} heading={group.group}>
              {group.targets.map((target) => (
                <CommandItem
                  key={target.id}
                  value={target.id}
                  onSelect={() => handleSelect(target.href)}
                >
                  <span className="truncate">{target.label}</span>
                  {target.hint ? (
                    <span className="ml-auto shrink-0 truncate pl-3 text-xs text-content-tertiary">
                      {target.hint}
                    </span>
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </>
      ) : null}
    </CommandSearch>
  );
}
