import { redirect } from "next/navigation";
import { auth } from "@/infrastructure/auth";
import { AppRole } from "@/generated/prisma/enums";
import {
  resolveRingkasanStatistikSDMUseCase,
  resolveAgendaKepegawaianUseCase,
  resolveAktivitasTerakhirUseCase,
} from "@/application/composition/dashboard";
import { resolveRekapSelisihUseCase } from "@/application/composition/abk";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveUnitScopeForSession } from "@/shared/lib/authz";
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

export default async function DashboardPage() {
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.role === AppRole.PEGAWAI) redirect("/saya");

  // KEPALA: subtree unit yang dipimpin ([] = scope kosong sah). Non-KEPALA:
  // null → tanpa pembatasan.
  const scope = await resolveUnitScopeForSession(session);
  const scopedUnitIds = scope === null ? undefined : scope;

  const [stats, agenda, aktivitas, rekap] = await Promise.all([
    resolveRingkasanStatistikSDMUseCase()
      .execute({ unitKerjaIds: scopedUnitIds })
      .then(unwrap),
    resolveAgendaKepegawaianUseCase()
      .execute({ unitKerjaIds: scopedUnitIds })
      .then(unwrap),
    session.user.role === AppRole.KEPALA
      ? Promise.resolve([])
      : resolveAktivitasTerakhirUseCase().execute().then(unwrap),
    resolveRekapSelisihUseCase()
      .execute({ satkerIds: scopedUnitIds })
      .then(unwrap),
  ]);

  // Bentuk serializable untuk client: tile "Pemenuhan jabatan" di hero (lihat
  // dashboard-hero.tsx). rekap.total dan rekap.baris sudah difilter ke
  // tahunDipilih oleh RekapSelisih — tidak dijumlah ulang di sini.
  const pemenuhanTotal = {
    kebutuhan: rekap.total.kebutuhan,
    tersedia: rekap.total.pegawaiTersedia,
    terpetakan: rekap.total.terpetakanFormasi,
    belumTerpetakan: rekap.total.belumTerpetakan,
    konflik: rekap.total.konflik,
  };
  const pemenuhanPerSatker = Object.fromEntries(
    rekap.baris.map((b) => [
      b.satkerId,
      {
        kebutuhan: b.kebutuhan,
        tersedia: b.pegawaiTersedia,
        terpetakan: b.terpetakanFormasi,
        belumTerpetakan: b.belumTerpetakan,
        konflik: b.konflik,
      },
    ]),
  );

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
        pemenuhanTotal={pemenuhanTotal}
        pemenuhanPerSatker={pemenuhanPerSatker}
        tahunAbk={rekap.tahunDipilih}
        showQuickActions={session.user.role !== AppRole.KEPALA}
      />

      {/* "Apa yang akan datang?" */}
      <AgendaSection agenda={agenda} />

      {/* "Apa yang baru terjadi?" — Aksi Cepat kini di hero (dashboard-hero.tsx) */}
      {session.user.role !== AppRole.KEPALA && (
        <ActivityTimeline items={aktivitas} />
      )}
    </div>
  );
}
