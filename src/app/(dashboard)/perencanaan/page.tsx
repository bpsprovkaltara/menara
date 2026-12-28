/**
 * Direction contract — halaman ringkasan modul Perencanaan ABK (menu
 * "Kondisi Formasi", langkah pertama dari tiga menu Perencanaan).
 *
 * THESIS      Halaman ini rantai rekonsiliasi dari kepala pegawai aktif ke
 *             kursi formasi yang terisi; tiap kebocorannya antrean kerja yang
 *             bisa diklik. Menolak susunan default kategori: tumpukan kartu KPI
 *             + tabel paginasi yang menyajikan angka tanpa arah.
 * OWN-WORLD   Dunia visual Menara tidak berubah (DESIGN.md): kanvas off-white
 *             hangat, kartu putih border halus + shadow-elevation-1, IBM Plex
 *             Sans (angka InsightBand juga Sans). Warna gap disatukan lewat
 *             SelisihBadge: kekurangan --chart-4, kelebihan --chart-3.
 * STORY       Operator membaca satu persen pemenuhan dan satu kalimat yang
 *             menyebut arah beserta satker terberatnya, mengklik chip kebocoran
 *             dan mendarat di Peta Jabatan terfilter — lalu, di kartu tepat di
 *             bawahnya, drill dari baris satker mana pun ke breakdown per
 *             jabatan di Peta Jabatan.
 * FIRST VIEW  h1 sr-only + ListToolbar rapat satu baris (chips tahun, kondisi per
 *             tanggal acuan di ringkasan, tautan Referensi ABK; Pemetaan
 *             Nama dan Import ABK tinggal di empty state ABK belum diimpor dan
 *             di Sistem › Referensi ABK), lalu
 *             InsightBand: persen pemenuhan, kalimat takeaway dari
 *             `ringkasHeadlineAbk` (arah + satker dengan gap terbesar), chip
 *             kebocoran non-nol yang bisa diklik (tugas belajar, status belum
 *             lengkap, belum terpetakan, konflik), dan di kolom `aside`
 *             batang tersegmen `KomposisiKursi` (terisi formasi, belum
 *             terpetakan, konflik, kursi kosong berarsir) yang menggantikan
 *             chip komposisi. Di sebelahnya (layar lebar) satu PanelGrafik
 *             bertab: air terjun alur pegawai aktif → mengisi formasi dengan
 *             garis kebutuhan, dan batang divergen selisih per satker. Lalu satu kartu tabel
 *             tanpa judul: baris satker dengan agregat gap, tautan drill ke
 *             Peta Jabatan untuk breakdown per jabatan.
 *             Multi-tahun di /perencanaan/proyeksi.
 * FORM        InsightBand + PanelGrafik dalam satu baris, satu kartu tabel di bawah.
 *             Tabel selisih per satker flat, tanpa judul kartu karena
 *             breakdown per jabatan sudah dipindah ke Peta Jabatan.
 * FINISH      unreviewed and undocumented is unfinished; this build ends with
 *             the finish review, the verdict, and DESIGN.md
 */

import { Plus } from "lucide-react";
import { resolveRekapSelisihUseCase } from "@/application/composition/abk";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { FilterChips } from "@/presentation/components/patterns/filter-chips";
import { InsightBand } from "@/presentation/components/app/insight-band";
import { PanelGrafik } from "@/presentation/components/app/panel-grafik";
import { KebocoranChips, KomposisiKursi } from "./rantai-rekonsiliasi";
import { AlurPegawaiChart, SelisihSatkerChart } from "./grafik-perencanaan";
import { labelSingkatSatker } from "@/shared/utils/satker";
import {
  hitungRantaiRekonsiliasi,
  ringkasHeadlineAbk,
  ringkasKomposisiFormasi,
  ringkasKonsolidasiSatker,
  blokKursiKebutuhan,
  langkahAlurPegawai,
  selisihPerSatker,
} from "./abk-presenters";
import { TabelKonsolidasiSatker } from "./tabel-konsolidasi-satker";
import { ImportAbkDialog } from "./referensi-abk-header";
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
  const blokKursi = blokKursiKebutuhan(komposisi);
  const langkahAlur = langkahAlurPegawai(rantai);
  const selisihSatker = selisihPerSatker(rekap.baris, labelSingkatSatker);

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Kondisi Formasi — Perencanaan Kebutuhan (ABK)</h1>
      <ListToolbar
        rapat
        chips={
          rekap.tahunTersedia.length > 0 ? (
            <FilterChips
              renderLink={renderNavLink}
              label="Tahun kebutuhan"
              showLabel
              className="flex-nowrap"
              items={rekap.tahunTersedia.map((t) => ({
                href: `/perencanaan?tahun=${t}`,
                label: String(t),
                active: t === tahun,
              }))}
            />
          ) : undefined
        }
        summary={
          rekap.tahunTersedia.length > 0
            ? `Kondisi pegawai per ${rekap.tanggalAcuan}`
            : undefined
        }
        actions={
          <AppLinkButton href="/perencanaan/jabatan" variant="outline">
            Referensi ABK
          </AppLinkButton>
        }
      />

      {rekap.tahunTersedia.length === 0 || rekap.baris.length === 0 ? (
        <SectionCard>
          <EmptyState
            illustration="empty"
            title={rekap.tahunTersedia.length === 0 ? "ABK belum diimpor" : "Belum ada kebutuhan ABK untuk tahun ini"}
            description="Unggah workbook melalui Import ABK, tinjau preview, lalu terapkan. Data yang belum diimpor bukan berarti kebutuhan pegawai nol."
            compact
          />
          <div className="flex flex-wrap justify-center gap-2 pb-2">
            {/* Persiapan awal: pemetaan nama lalu import, langsung dari sini. */}
            <AppLinkButton size="sm" variant="outline" href="/perencanaan/pemetaan-nama">
              Pemetaan Nama ABK
            </AppLinkButton>
            <ImportAbkDialog />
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
          {/* Kartu pembuka dan panel grafik bertab berdampingan, supaya
              tabel satker langsung terlihat. */}
          <div className="grid gap-4 lg:grid-cols-12">
            <InsightBand
              className="lg:col-span-5"
              kicker={`Pemenuhan formasi · ${tahun}`}
              value={persenTerpenuhi}
              valueSuffix="% terpenuhi"
              headline={headline.teks}
              // Komposisi kursi pindah ke batang tersegmen di `aside`; deret chip
              // tinggal kebocoran yang bisa diklik ke Peta Jabatan.
              chipsExtra={
                adaKebocoran ? (
                  <KebocoranChips luruh={rantai.luruh} tahun={tahun} pemisah={false} />
                ) : undefined
              }
              aside={<KomposisiKursi blok={blokKursi} kebutuhan={total.kebutuhan} />}
            />
            <PanelGrafik
              className="lg:col-span-7"
              judul="Analisis formasi"
              tab={[
                {
                  id: "alur",
                  label: "Alur pegawai",
                  keterangan: "Dari pegawai aktif sampai kursi formasi yang terisi.",
                  isi: <AlurPegawaiChart langkah={langkahAlur} kebutuhan={total.kebutuhan} />,
                },
                {
                  id: "satker",
                  label: "Selisih per satker",
                  keterangan: "Kebutuhan dikurangi pegawai tersedia.",
                  isi: <SelisihSatkerChart data={selisihSatker} />,
                },
              ]}
            />
          </div>

          <TabelKonsolidasiSatker rows={konsolidasi} tahun={tahun} />
        </>
      )}
    </div>
  );
}
