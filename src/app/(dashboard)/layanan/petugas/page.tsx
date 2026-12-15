import { requirePageRole } from "@/shared/lib/authz";
import { WRITE_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  resolveDaftarPetugasLayananUseCase,
  resolveOpsiPetugasLayananUseCase,
} from "@/application/composition/petugas-layanan";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { TetapkanPetugasForm } from "./tetapkan-petugas-form";
import { AkhiriPetugasButton } from "./akhiri-petugas-button";

const tglId = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });
const waktuId = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export default async function PetugasLayananPage() {
  await requirePageRole(WRITE_ROLES);

  const [rows, opsi] = await Promise.all([
    resolveDaftarPetugasLayananUseCase().execute().then(unwrap),
    resolveOpsiPetugasLayananUseCase().execute().then(unwrap),
  ]);
  // Hari ini menurut kalender WITA (server bisa berjalan di UTC).
  const hariIni = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Makassar" }).format(new Date());

  const status = (mulai: Date, selesai: Date | null) =>
    ymd(mulai) > hariIni ? "Terjadwal" : selesai && ymd(selesai) <= hariIni ? "Berakhir" : "Berlaku";
  const varianStatus = { Berlaku: "approved", Terjadwal: "revised", Berakhir: "draft" } as const;

  return (
    <div className="space-y-4">
      {/* Tab "Petugas Layanan" yang aktif sudah menamai halaman. */}
      <h1 className="sr-only">Petugas Layanan</h1>
      <SectionCard
        title="Petugas per satker"
        description="Hanya petugas yang berlaku hari ini yang dapat membaca tiket satkernya."
        action={<TetapkanPetugasForm satker={opsi.satker} pegawai={opsi.pegawai} />}
        noPadding
      >
        <div className="overflow-x-auto">
          <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Satker</TableHead>
                <TableHead>Pegawai</TableHead>
                <TableHead>Masa tugas</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Ditetapkan</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {opsi.satker.flatMap((s) => {
                const baris = rows.filter((r) => r.satkerId === s.id);
                if (baris.length === 0) {
                  return [
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.nama}</TableCell>
                      <TableCell colSpan={5} className="text-muted-foreground">
                        <StatusBadge variant="pending" className="mr-2">Belum ada petugas</StatusBadge>
                        Tiket satker ini belum dapat dibuat.
                      </TableCell>
                    </TableRow>,
                  ];
                }
                return baris.map((r, i) => {
                  const st = status(r.tanggalMulai, r.tanggalSelesai);
                  return (
                    <TableRow key={r.id}>
                      {/* Nama satker hanya di baris pertama kelompoknya. */}
                      <TableCell className="font-medium">{i === 0 ? s.nama : null}</TableCell>
                      <TableCell>{r.pegawaiNama}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {r.tanggalSelesai
                          ? `${tglId.format(r.tanggalMulai)} – ${tglId.format(r.tanggalSelesai)}`
                          : `Sejak ${tglId.format(r.tanggalMulai)}`}
                      </TableCell>
                      <TableCell>
                        <StatusBadge variant={varianStatus[st]}>{st}</StatusBadge>
                      </TableCell>
                      <TableCell>
                        {r.ditetapkanOlehNama ?? "—"}
                        <span className="block text-xs text-muted-foreground">{waktuId.format(r.ditetapkanPada)}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        {r.tanggalSelesai === null ? (
                          <AkhiriPetugasButton id={r.id} nama={r.pegawaiNama} mulai={ymd(r.tanggalMulai)} />
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                });
              })}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
    </div>
  );
}
