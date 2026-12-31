import { redirect } from "next/navigation";
import { AppRole } from "@/generated/prisma/enums";
import {
  resolveRingkasanStatistikSDMUseCase,
  resolveAgendaKepegawaianUseCase,
  resolveAktivitasTerakhirUseCase,
} from "@/application/composition/dashboard";
import { resolveRekapSelisihUseCase } from "@/application/composition/abk";
import { resolveRingkasanPemberitahuanLayananUseCase } from "@/application/composition/layanan";
import { hrefNotifikasi } from "@/core/use-cases/dashboard/NotifikasiRingkasan";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { cn } from "@/presentation/lib/utils";
import { requirePageSession, scopeUntukSession } from "@/shared/lib/authz";
import { labelSingkatSatker } from "@/shared/utils/satker";
import { ActivityTimeline } from "./activity-timeline";
import { AgendaSection } from "./agenda-card";
import { DashboardClient } from "./dashboard-client";
import {
  sapaanWaktu,
  susunAgenda,
  susunTindakan,
  tanggalHariIni,
  type KebutuhanSatker,
} from "./dashboard-presenters";
import { PerluTindakan } from "./perlu-tindakan";

export default async function DashboardPage() {
  const session = await requirePageSession();
  const { role } = session.user;
  if (role === AppRole.PEGAWAI) redirect("/saya");

  // KEPALA: subtree unit yang dipimpin ([] = scope kosong sah). Non-KEPALA:
  // null → tanpa pembatasan.
  const scope = await scopeUntukSession(session);
  const scopedUnitIds = scope === null ? undefined : scope;
  const isKepala = role === AppRole.KEPALA;

  const [stats, agenda, aktivitas, rekap, layanan] = await Promise.all([
    resolveRingkasanStatistikSDMUseCase()
      .execute({ unitKerjaIds: scopedUnitIds })
      .then(unwrap),
    resolveAgendaKepegawaianUseCase()
      .execute({ unitKerjaIds: scopedUnitIds })
      .then(unwrap),
    // Log audit belum bisa dibatasi per unit, jadi KEPALA tidak melihatnya.
    isKepala
      ? Promise.resolve([])
      : resolveAktivitasTerakhirUseCase().execute().then(unwrap),
    resolveRekapSelisihUseCase()
      .execute({ satkerIds: scopedUnitIds })
      .then(unwrap),
    resolveRingkasanPemberitahuanLayananUseCase()
      .execute({ userId: session.user.id })
      .then(unwrap),
  ]);

  const kini = new Date();
  const cakupan = isKepala
    ? { nama: "Semua unit Anda", singkat: "Semua unit Anda" }
    : { nama: "Seluruh Kalimantan Utara", singkat: "Seluruh Kaltara" };

  const jenisSatker = new Map(stats.satkerList.map((s) => [s.id, s.jenisSatker]));
  const kebutuhan: KebutuhanSatker[] = rekap.baris.map((b) => ({
    satkerId: b.satkerId,
    nama: labelSingkatSatker(b.satkerNama),
    provinsi: jenisSatker.get(b.satkerId) === "PROVINSI",
    kebutuhan: b.kebutuhan,
    tersedia: b.pegawaiTersedia,
    terpetakan: b.terpetakanFormasi,
    belumTerpetakan: b.belumTerpetakan,
    konflik: b.konflik,
  }));

  const href = hrefNotifikasi(role);
  const hrefKebutuhan = isKepala ? "/kepala/abk" : "/perencanaan";
  const tindakan = susunTindakan({
    agenda,
    antreanLayanan: layanan.items.find((i) => i.key === "layanan-antrean")?.count ?? 0,
    kebutuhan,
    href: {
      usulan: href.usulanMenunggu,
      kpLayak: href.kpLayak,
      pensiun: href.pensiunDekat,
      belumDipetakan: "/perencanaan/antrean",
      konflik: hrefKebutuhan,
    },
  });

  return (
    <div className="tanpa-prosa space-y-5">
      <DashboardClient
        sapaan={sapaanWaktu(kini)}
        namaUser={session.user.name ?? "Pengguna"}
        tanggal={tanggalHariIni(kini)}
        cakupan={cakupan}
        satkerList={stats.satkerList}
        totalAgregat={stats.totalAgregat}
        perSatker={stats.perSatker}
        kebutuhan={kebutuhan}
        tahunAbk={rekap.tahunDipilih}
        hrefKebutuhan={hrefKebutuhan}
        tindakan={<PerluTindakan items={tindakan} cakupan={cakupan.singkat} />}
      />

      <div
        className={cn(
          "grid gap-5",
          !isKepala &&
            "xl:grid-cols-[minmax(0,1fr)_336px] min-[106.25rem]:grid-cols-[minmax(0,1fr)_400px]",
        )}
      >
        <AgendaSection bulan={susunAgenda(agenda, kini)} cakupan={cakupan.singkat} />
        {!isKepala && (
          <ActivityTimeline items={aktivitas} kini={kini} cakupan={cakupan.singkat} />
        )}
      </div>
    </div>
  );
}
