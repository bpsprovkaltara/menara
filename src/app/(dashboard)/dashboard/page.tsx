import Link from "next/link";
import { redirect } from "next/navigation";
import { UserPlus, Send, ClipboardList, ArrowLeftRight, type LucideIcon } from "lucide-react";
import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import { AppRole } from "@/generated/prisma/client";
import {
  resolveRingkasanStatistikSDMUseCase,
  resolveAgendaKepegawaianUseCase,
  resolveAktivitasTerakhirUseCase,
} from "@/application/composition/dashboard";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveKepalaUnitScope } from "@/shared/lib/kepala-scope";
import { SectionCard } from "@/components/ui/section-card";
import { DashboardClient } from "./dashboard-client";
import { AgendaSection } from "./agenda-card";
import { ActivityTimeline } from "./activity-timeline";

function sapaanWaktu(now: Date): string {
  const jam = now.getHours();
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  if (jam < 19) return "Selamat sore";
  return "Selamat malam";
}

// Rute Master Unit Kerja belum punya halaman (folder (dashboard)/unit-kerja
// kosong) — diganti Mutasi Pegawai, rute nyata terdekat lain untuk aksi HR.
const QUICK_ACTIONS: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Tambah Pegawai", href: "/pegawai", icon: UserPlus },
  { label: "Usulan Kenaikan Pangkat", href: "/kenaikan-pangkat/usulan", icon: Send },
  { label: "Rekap ABK", href: "/perencanaan", icon: ClipboardList },
  { label: "Mutasi Pegawai", href: "/mutasi/pegawai", icon: ArrowLeftRight },
];

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.role === AppRole.PEGAWAI) redirect("/saya");

  const scopedUnitIds =
    session.user.role === AppRole.KEPALA
      ? await resolveKepalaUnitScope(prisma, session.user.pegawaiId)
      : undefined;

  const [stats, agenda, aktivitas] = await Promise.all([
    resolveRingkasanStatistikSDMUseCase()
      .execute({ unitKerjaIds: scopedUnitIds })
      .then(unwrap),
    resolveAgendaKepegawaianUseCase()
      .execute({ unitKerjaIds: scopedUnitIds })
      .then(unwrap),
    session.user.role === AppRole.KEPALA
      ? Promise.resolve([])
      : resolveAktivitasTerakhirUseCase().execute().then(unwrap),
  ]);

  return (
    <div className="space-y-8">
      {/* "Saya melihat apa?" → "Seperti apa strukturnya?" — hero + komposisi
          berbagi state satker (lihat dashboard-client.tsx). */}
      <DashboardClient
        sapaan={sapaanWaktu(new Date())}
        namaUser={session?.user.name ?? "Pengguna"}
        satkerList={stats.satkerList}
        totalAgregat={stats.totalAgregat}
        perSatker={stats.perSatker}
      />

      {/* "Apa yang akan datang?" */}
      <AgendaSection agenda={agenda} />

      {/* "Apa yang baru terjadi?" → "Lalu saya harus apa?" */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ActivityTimeline items={aktivitas} />

        {session.user.role !== AppRole.KEPALA && (
          <SectionCard title="Aksi Cepat">
            <div className="grid grid-cols-2 gap-3">
              {QUICK_ACTIONS.map(({ label, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex flex-col items-start gap-2.5 rounded-xl border border-border-subtle bg-surface-raised p-4 transition-colors duration-200 hover:border-border-strong hover:bg-surface-sunken"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-medium text-content-primary">
                    {label}
                  </span>
                </Link>
              ))}
            </div>
          </SectionCard>
        )}
      </div>
    </div>
  );
}
