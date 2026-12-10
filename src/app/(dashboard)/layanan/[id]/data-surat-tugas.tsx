import { SectionCard } from "@/presentation/components/patterns/section-card";
import { AppLinkButton } from "@/presentation/lib/ds-link";
import { rentangTanggal, type SuratTugasRow } from "@/core/services/surat-tugas";

/** Isi permintaan surat tugas. NIP yang tidak boleh terlihat sudah dikosongkan use case. */
export function DataSuratTugas({
  tiketId,
  data,
  bolehUbah,
}: {
  tiketId: string;
  data: SuratTugasRow;
  bolehUbah: boolean;
}) {
  const rujukan =
    data.rujukanPengirim && data.rujukanTanggal
      ? `${data.rujukanPengirim} · Nomor ${data.rujukanNomor} · ${rentangTanggal(data.rujukanTanggal, data.rujukanTanggal)}`
      : "—";
  const bidang = [
    ["Kegiatan", data.kegiatan],
    ["Lokasi", data.lokasi],
    ["Tanggal", rentangTanggal(data.tanggalMulai, data.tanggalSelesai)],
    ["Untuk", data.untuk],
    ["Rujukan", rujukan],
  ];

  return (
    <SectionCard
      title="Data surat tugas"
      action={
        bolehUbah ? (
          <AppLinkButton href={`/layanan/${tiketId}/ubah`} variant="outline" size="sm">
            Ubah data
          </AppLinkButton>
        ) : undefined
      }
    >
      <dl className="grid gap-3 text-sm sm:grid-cols-[8rem_1fr]">
        {bidang.map(([label, isi]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="whitespace-pre-wrap break-words">{isi}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-4 text-sm font-medium">Yang ditugaskan ({data.penerima.length})</h3>
      <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
        {data.penerima.map((p, i) => (
          <li key={i}>
            <p className="font-medium">{p.nama}</p>
            <p className="break-words text-muted-foreground">
              {[
                p.jenis === "MITRA" ? "Mitra" : null,
                p.nomorInduk ? `${p.jenis === "MITRA" ? "SOBAT ID" : "NIP"} ${p.nomorInduk}` : null,
                p.golongan,
                p.jabatan,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}
