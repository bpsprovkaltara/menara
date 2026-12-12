import { notFound } from "next/navigation";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveGetTiketUseCase } from "@/application/composition/layanan";
import { NotFoundError } from "@/core/errors/domain-error";
import { isErr } from "@/shared-kernel/result";
import { AppLinkButton } from "@/presentation/lib/ds-link";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import {
  TEKS_GERBANG_KOSONG,
  TEKS_TIKET_DITUTUP,
  kodePendek,
  labelJenisTiket,
  STATUS_AKTIF,
  statusTiketLabel,
  statusTiketVariant,
} from "@/shared/constants/layanan";
import { StatusTiket } from "../status-tiket";
import { AksiStatus } from "./aksi-status";
import { BalasForm } from "./balas-form";
import { BukaPermintaan } from "./buka-permintaan";
import { DataSuratTugas } from "./data-surat-tugas";
import { PanelNaskah } from "./panel-naskah";
import { TahapSuratTugasTracker } from "./tahap-surat-tugas";
import { TandaiDibaca } from "./tandai-dibaca";
import { UtasTiket } from "./utas-tiket";

type Params = { params: Promise<{ id: string }> };

export default async function DetailTiketPage({ params }: Params) {
  const session = await requirePageRole(Object.values(AppRole));
  const { id } = await params;
  const hasil = await resolveGetTiketUseCase().execute({ userId: session.user.id, tiketId: id });
  if (isErr(hasil) && hasil.error instanceof NotFoundError) notFound();
  const detail = unwrap(hasil);
  const { tiket, utas, peranSaya, bolehMembalas, transisi, gerbangKosong, bolehBukaPermintaan, tautan } =
    detail;
  const tertaut = [
    ...(tautan.asal ? [{ ...tautan.asal, peran: "Konsultasi asal" }] : []),
    ...tautan.turunan.map((t) => ({ ...t, peran: "Permintaan dari konsultasi ini" })),
  ];
  const terbuka = STATUS_AKTIF.includes(tiket.status);

  return (
    <div className="space-y-6">
      {/* Judul baru masuk breadcrumb setelah otorisasi lolos. */}
      <SetBreadcrumbLabel label={tiket.judul} />
      <TandaiDibaca tiketId={tiket.id} />

      {/* Halaman kerja: judul + status ringkas, bukan hero profil. */}
      <PageHeader
        title={tiket.judul}
        titleClassName="text-balance"
        description={`${kodePendek(tiket.id)} · ${labelJenisTiket(tiket)}${tiket.jalur === "PROVINSI" ? " · dikirim ke provinsi" : ""}`}
        action={<StatusTiket tiket={tiket} peran={peranSaya} />}
      />

      {detail.suratTugas && (
        <SectionCard title="Tahap permintaan">
          <TahapSuratTugasTracker status={tiket.status} siapTtdPada={detail.suratTugas.siapTtdPada} />
        </SectionCard>
      )}

      {gerbangKosong && terbuka && (
        <Alert variant="warning">
          <AlertDescription>{TEKS_GERBANG_KOSONG}</AlertDescription>
        </Alert>
      )}

      {tertaut.length > 0 && (
        <SectionCard title="Tiket tertaut">
          <ul className="space-y-2">
            {tertaut.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted-foreground">{t.peran}:</span>
                <AppLinkButton href={`/layanan/${t.id}`} variant="link" className="h-auto p-0">
                  {kodePendek(t.id)} {t.judul}
                </AppLinkButton>
                <StatusBadge variant={statusTiketVariant(t.status)}>{statusTiketLabel(t.status)}</StatusBadge>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {detail.suratTugas && (
        <DataSuratTugas
          tiketId={tiket.id}
          data={detail.suratTugas}
          bolehUbah={detail.bolehUbahSuratTugas && peranSaya === "PEMILIK"}
        />
      )}

      {detail.suratTugas && detail.bolehSiapkanNaskah && (
        <PanelNaskah
          tiketId={tiket.id}
          nomor={detail.suratTugas.nomor}
          tanggalSurat={detail.suratTugas.tanggalSurat}
          penandatangan={detail.penandatangan}
          terkunci={detail.suratTugas.siapTtdPada !== null}
          bolehUbah={detail.bolehUbahSuratTugas}
        />
      )}

      {/* Penulis balasan menempel di ujung utas: aksi paling sering, tepat di bawah pesan terakhir. */}
      <SectionCard title="Percakapan">
        <UtasTiket tiket={tiket} utas={utas} peranSaya={peranSaya} />
        {(!terbuka || bolehMembalas) && (
          <div className="mt-6 border-t border-border-subtle pt-5">
            {terbuka ? (
              <BalasForm tiketId={tiket.id} />
            ) : (
              <p className="text-sm text-muted-foreground">{TEKS_TIKET_DITUTUP}</p>
            )}
          </div>
        )}
      </SectionCard>

      {/* Tanpa kartu: BukaPermintaan membuka SectionCard sendiri, dan kartu di dalam kartu dihindari. */}
      {terbuka && (transisi.length > 0 || bolehBukaPermintaan) && (
        <section aria-labelledby="judul-tindak-lanjut" className="space-y-3">
          <h2 id="judul-tindak-lanjut" className="text-sm font-semibold text-foreground">
            Tindak lanjut
          </h2>
          <div className="flex flex-wrap items-start gap-2">
            {transisi.length > 0 && <AksiStatus tiketId={tiket.id} transisi={transisi} />}
            {/* Satu baris dengan aksi status; saat dibuka menjadi form selebar penuh. */}
            {bolehBukaPermintaan && (
              <div className="has-[form]:basis-full">
                <BukaPermintaan tiketId={tiket.id} judulAsal={tiket.judul} />
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
