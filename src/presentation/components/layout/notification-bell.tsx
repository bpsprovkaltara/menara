"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  NotificationPopover,
} from "@/presentation/components/ui/notification-popover";
import {
  EVENT_LONCENG_SEGARKAN,
  gabungNotifikasi,
  type RingkasanLonceng,
} from "./notification-bell-helpers";

/** Sumber gagal (403, galat jaringan, envelope tak sah) → `null`. */
async function ambil(url: string): Promise<RingkasanLonceng | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const body = (await res.json()) as { success?: boolean; data?: RingkasanLonceng };
    return body.success && body.data ? body.data : null;
  } catch {
    return null;
  }
}

/**
 * Lonceng notifikasi in-app — ringkasan DERIVED (bukan tabel notifikasi
 * tersimpan). Dua sumber: `/api/v1/notifikasi` (hanya peran dashboard) dan
 * `/api/v1/layanan/pemberitahuan` (semua peran). Diambil ulang tiap pindah
 * halaman dan setelah tiket ditandai dibaca. Fail-silent: sumber yang
 * gagal dianggap kosong, tak pernah melempar ke UI.
 */
export function NotificationBell({ role }: { role: string }) {
  const [open, setOpen] = useState(false);
  const [{ items, total }, setRingkasan] = useState<RingkasanLonceng>({ items: [], total: 0 });
  const pathname = usePathname();
  const [segar, setSegar] = useState(0);

  useEffect(() => {
    const tambah = () => setSegar((n) => n + 1);
    window.addEventListener(EVENT_LONCENG_SEGARKAN, tambah);
    return () => window.removeEventListener(EVENT_LONCENG_SEGARKAN, tambah);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      role === "PEGAWAI" ? null : ambil("/api/v1/notifikasi"),
      ambil("/api/v1/layanan/pemberitahuan"),
    ]).then(([a, b]) => {
      if (!cancelled) setRingkasan(gabungNotifikasi(a, b));
    });
    return () => {
      cancelled = true;
    };
  }, [role, pathname, segar]);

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
