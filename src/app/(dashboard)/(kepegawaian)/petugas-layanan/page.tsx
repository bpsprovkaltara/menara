import { requirePageRole } from "@/shared/lib/authz";
import { WRITE_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  resolveDaftarPetugasLayananUseCase,
  resolveOpsiPetugasLayananUseCase,
} from "@/application/composition/petugas-layanan";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Petugas Layanan"
        description="Pegawai yang melayani tiket kepegawaian tiap satker. Hanya yang berlaku hari ini yang dapat membaca tiket satkernya."
      />

      <SectionCard title="Tetapkan petugas">
        <TetapkanPetugasForm satker={opsi.satker} pegawai={opsi.pegawai} />
      </SectionCard>

      {opsi.satker.map((s) => {
        const baris = rows.filter((r) => r.satkerId === s.id);
        return (
          <SectionCard key={s.id} title={s.nama} noPadding>
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Pegawai</TableHead>
                  <TableHead>Mulai</TableHead>
                  <TableHead>Selesai</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Ditetapkan</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {baris.length === 0 ? (
                  <TableEmpty
                    colSpan={6}
                    title="Belum ada petugas layanan."
                    description="Tiket satker ini belum dapat dibuat sampai ada petugas yang berlaku."
                  />
                ) : (
                  baris.map((r) => {
                    const st = status(r.tanggalMulai, r.tanggalSelesai);
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.pegawaiNama}</TableCell>
                        <TableCell>{tglId.format(r.tanggalMulai)}</TableCell>
                        <TableCell>{r.tanggalSelesai ? tglId.format(r.tanggalSelesai) : "—"}</TableCell>
                        <TableCell>{st}</TableCell>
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
                  })
                )}
              </TableBody>
            </Table>
          </SectionCard>
        );
      })}
    </div>
  );
}
