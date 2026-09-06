"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { NotificationPopover } from "@bpsprovkaltara/design-system";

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
      .then(
        (
          body: {
            success?: boolean;
            data?: { items: NotifikasiItem[]; total: number };
          } | null
        ) => {
          if (cancelled || !body?.success || !body.data) return;
          setItems(body.data.items);
          setTotal(body.data.total);
        }
      )
      .catch(() => {
        // ponytail: fail-silent by design — lihat spec fitur notifikasi.
      });
    return () => {
      cancelled = true;
    };
  }, [role]);

  if (role === "PEGAWAI") return null;

  return (
    <NotificationPopover
      open={open}
      onOpenChange={setOpen}
      unreadCount={total}
      triggerLabel={total > 0 ? `Notifikasi, ${total} belum dibaca` : "Notifikasi"}
      empty={
        <p className="px-4 py-8 text-center text-sm text-content-tertiary">
          Tidak ada notifikasi. Semua sudah beres untuk saat ini.
        </p>
      }
    >
      {items.length > 0 ? (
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
      ) : null}
    </NotificationPopover>
  );
}
