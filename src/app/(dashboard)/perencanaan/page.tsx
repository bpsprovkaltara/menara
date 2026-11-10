/**
 * Direction contract — halaman ringkasan modul Perencanaan ABK.
 *
 * THESIS      Halaman ini rantai rekonsiliasi dari kepala pegawai aktif ke
 *             kursi formasi yang terisi; tiap kebocorannya antrean kerja yang
 *             bisa diklik. Menolak susunan default kategori: tumpukan kartu KPI
 *             + tabel paginasi yang menyajikan angka tanpa arah.
 * OWN-WORLD   Dunia visual Menara tidak berubah (DESIGN.md): kanvas off-white
 *             hangat, kartu putih border halus + shadow-elevation-1, IBM Plex
 *             Sans, Fraunces hanya di InsightBand. Warna gap disatukan lewat
 *             SelisihBadge: kekurangan --chart-4, kelebihan --chart-3.
 * STORY       Operator membaca satu persen pemenuhan dan satu kalimat yang
 *             menyebut arah beserta satker terberatnya, mengklik chip kebocoran
 *             dan mendarat di Peta Jabatan terfilter — lalu, di kartu tepat di
 *             bawahnya, drill dari baris satker mana pun ke breakdown per
 *             jabatan di Peta Jabatan.
 * FIRST VIEW  PageHeader + chips tahun (kondisi per tanggal acuan), lalu
 *             InsightBand: persen pemenuhan, kalimat takeaway dari
 *             `ringkasHeadlineAbk` (arah + satker dengan gap terbesar), chip
 *             komposisi non-nol (terpetakan / kurang) yang disambung — di
 *             baris yang sama, sesudah pemisah tipis — chip kebocoran non-nol
 *             yang bisa diklik (tugas belajar, status belum lengkap, belum
 *             terpetakan, konflik).
 *             Kebocoran tidak dipasang di kolom `aside` karena dua chip di
 *             tepi kanan menyisakan lubang selebar setengah kartu. Di bawahnya
 *             satu kartu tabel tanpa judul: baris satker dengan agregat gap,
 *             tautan drill ke Peta Jabatan untuk breakdown per jabatan. Tanpa
 *             chart, tanpa tabel validasi terpisah.
 *             Multi-tahun di /perencanaan/proyeksi.
 * FORM        InsightBand di atas, satu kartu tabel di bawah — pola yang sama
 *             dipakai modul lain. Komposisi kebutuhan dan kebocoran rantai
 *             rekonsiliasi berbagi satu deret chip; tabel selisih per satker
 *             flat, tanpa judul kartu karena breakdown per jabatan sudah
 *             dipindah ke Peta Jabatan.
 * FINISH      unreviewed and undocumented is unfinished; this build ends with
 *             the finish review, the verdict, and DESIGN.md
 */

import { Plus } from "lucide-react";
import { resolveRekapSelisihUseCase } from "@/application/composition/abk";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { FilterChips } from "@/presentation/components/patterns/filter-chips";
import { InsightBand } from "@/presentation/components/app/insight-band";
import { WorkbookImportDialog } from "@/presentation/components/import/workbook-import-dialog";
import { KebocoranChips } from "./rantai-rekonsiliasi";
import {
  hitungRantaiRekonsiliasi,
  ringkasHeadlineAbk,
  ringkasKomposisiFormasi,
  ringkasKonsolidasiSatker,
} from "./abk-presenters";
import { TabelKonsolidasiSatker } from "./tabel-konsolidasi-satker";
import { hitungPemenuhan } from "@/shared/utils/pemenuhan";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { AppLinkButton, renderNavLink } from "@/presentation/lib/ds-link";

export default async function PerencanaanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole(HR_READ_ROLES);
  const sp = await searchParams;
  const tahunParam = Array.isArray(sp.tahun) ? sp.tahun[0] : sp.tahun;
  const requestedYear =
    tahunParam && /^\d{4}$/.test(tahunParam) ? Number(tahunParam) : undefined;

  const rekap = unwrap(
    await resolveRekapSelisihUseCase().execute({ tahun: requestedYear }),
  );

  const tahun = rekap.tahunDipilih;
  const { total } = rekap;

  const persenTerpenuhi =
    hitungPemenuhan({
      kebutuhan: total.kebutuhan,
      tersedia: total.pegawaiTersedia,
      terpetakan: total.terpetakanFormasi,
      belumTerpetakan: total.belumTerpetakan,
      konflik: total.konflik,
    })?.persen ?? 0;
  const rantai = hitungRantaiRekonsiliasi(total);
  const komposisi = ringkasKomposisiFormasi(total);
  const headline = ringkasHeadlineAbk(rekap.baris, tahun);
  const adaKebocoran = rantai.luruh.some((l) => l.nilai > 0);
  const konsolidasi = ringkasKonsolidasiSatker(rekap.baris);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Perencanaan Kebutuhan (ABK)"
          description="Kebutuhan vs ketersediaan pegawai per satuan kerja, berbasis Analisis Beban Kerja (Kepka 182 Tahun 2024)."
          action={
            <div className="flex flex-wrap items-center gap-2">
            <AppLinkButton href="/perencanaan/pemetaan-nama" variant="outline">Pemetaan Nama ABK</AppLinkButton>
            <WorkbookImportDialog
              kind="ABK"
              title="Import ABK"
              description="Upload workbook ABK Kepka 182 untuk preview perubahan formasi, kebutuhan, dan penugasan sebelum diterapkan."
              previewEndpoint="/api/v1/import/abk/preview"
              applyEndpoint="/api/v1/import/abk/apply"
            />
            </div>
          }
        />

        {rekap.tahunTersedia.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <FilterChips
              renderLink={renderNavLink}
              label="Tahun kebutuhan"
              showLabel
              items={rekap.tahunTersedia.map((t) => ({
                href: `/perencanaan?tahun=${t}`,
                label: String(t),
                active: t === tahun,
              }))}
            />
            <span className="text-xs text-content-tertiary">
              Kondisi pegawai per {rekap.tanggalAcuan}
            </span>
          </div>
        )}
      </div>

      {rekap.tahunTersedia.length === 0 || rekap.baris.length === 0 ? (
        <SectionCard>
          <EmptyState
            illustration="empty"
            title={rekap.tahunTersedia.length === 0 ? "ABK belum diimpor" : "Belum ada kebutuhan ABK untuk tahun ini"}
            description="Unggah workbook melalui Import ABK, tinjau preview, lalu terapkan. Data yang belum diimpor bukan berarti kebutuhan pegawai nol."
            compact
          />
          <div className="flex flex-wrap justify-center gap-2 pb-2">
            <AppLinkButton
              size="sm"
              href="/perencanaan/peta-jabatan"
              iconLeft={<Plus className="h-4 w-4" />}
            >
              Kelola Formasi di Peta Jabatan
            </AppLinkButton>
          </div>
        </SectionCard>
      ) : (
        <>
          <InsightBand
            kicker={`PEMENUHAN FORMASI — TAHUN ${tahun}`}
            value={persenTerpenuhi}
            valueSuffix="% terpenuhi"
            headline={headline.teks}
            // Segmen `belum` dan `konflik` sengaja tidak jadi chip statis:
            // angkanya persis sama dengan chip kebocoran yang bisa diklik di
            // deret yang sama, jadi menampilkan keduanya berarti dua chip
            // berlabel dan berangka identik bersebelahan.
            chips={komposisi.segmen
              .filter(
                (s) =>
                  s.jumlah > 0 && (s.kode === "terpetakan" || s.kode === "kurang"),
              )
              .map((s) => ({ label: s.label, value: s.jumlah }))}
            chipsExtra={
              adaKebocoran ? (
                <KebocoranChips luruh={rantai.luruh} tahun={tahun} />
              ) : undefined
            }
          />

          <TabelKonsolidasiSatker rows={konsolidasi} tahun={tahun} />
        </>
      )}
    </div>
  );
}
