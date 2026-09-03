"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  Badge,
  EmptyState,
  ScrollArea,
} from "@bpsprovkaltara/design-system";

interface NotifikasiItem {
  key: string;
  label: string;
  count: number;
  href: string;
}

/**
 * Lonceng notifikasi in-app — ringkasan DERIVED (bukan tabel notifikasi
 * tersimpan), diambil sekali saat mount. Fail-silent: 403/error jaringan →
 * tombol tetap tampil tanpa badge/item, tak pernah melempar ke UI.
 */
export function NotificationBell({ role }: { role: string }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotifikasiItem[]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (role === "PEGAWAI") return;
    let cancelled = false;
    fetch("/api/v1/notifikasi")
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { success?: boolean; data?: { items: NotifikasiItem[]; total: number } } | null) => {
        if (cancelled || !body?.success || !body.data) return;
        setItems(body.data.items);
        setTotal(body.data.total);
      })
      .catch(() => {
        // ponytail: fail-silent by design — lihat spec fitur notifikasi.
      });
    return () => {
      cancelled = true;
    };
  }, [role]);

  if (role === "PEGAWAI") return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Notifikasi"
          className="relative flex h-9 w-9 items-center justify-center rounded-full text-content-secondary transition-colors hover:bg-surface-sunken hover:text-content-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <Bell className="h-5 w-5" />
          {total > 0 && (
            <Badge
              variant="destructive"
              className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none"
            >
              {total > 99 ? "99+" : total}
            </Badge>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <ScrollArea className="max-h-80">
          {items.length === 0 ? (
            <EmptyState
              title="Tidak ada notifikasi"
              description="Semua sudah beres untuk saat ini."
              compact
            />
          ) : (
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="block px-4 py-3 text-sm text-content-primary transition-colors hover:bg-surface-sunken"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
