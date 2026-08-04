import { requirePageRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole, JenisRencana, StatusPegawai } from "@/generated/prisma/client";
import { prisma } from "@/infrastructure/database/prisma/client";
import { resolveListRencanaPenugasanUseCase } from "@/application/composition/rencana-penugasan";
import { resolveSaranPromosiUseCase } from "@/application/composition/abk";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { JENIS_RENCANA_LABELS } from "@/shared/constants";
import {
  Card,
  EmptyState,
  LinkButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@bpsprovkaltara/design-system";
import { BackLink } from "@/components/ui/back-link";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { RencanaFilterBar } from "./rencana-filter-bar";
import { RencanaFormDrawer, type RencanaFormOptions } from "./rencana-form-drawer";
import { RencanaRowActions } from "./rencana-row-actions";
import { SaranPromosiPanel } from "./saran-promosi-panel";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function pickEnum<T extends Record<string, string>>(
  e: T,
  value: string | undefined
): T[keyof T] | undefined {
  return value && Object.values(e).includes(value)
    ? (value as T[keyof T])
    : undefined;
}

export default async function RencanaPenugasanPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
    AppRole.KEPALA,
  ]);
  const canWrite =
    session.user.role === AppRole.SUPER_ADMIN || session.user.role === AppRole.ADMIN;
  const scope = await resolveUnitScopeForSession(session);

  const sp = await searchParams;
  const tahunFilter = pickStr(sp.tahun);
  const tahun = tahunFilter && /^\d{4}$/.test(tahunFilter) ? Number(tahunFilter) : undefined;
  const satkerIdFilter = pickStr(sp.satkerId);
  const jenis = pickEnum(JenisRencana, pickStr(sp.jenis));
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);

  // Scope KEPALA kosong ([]) — hasil kosong eksplisit, jangan render tabel
  // kosong senyap.
  if (scope !== null && scope.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <BackLink href="/perencanaan" label="Perencanaan" />
        </div>
        <PageHeader
          titleClassName="font-display"
          title="Rencana Penugasan"
          description="Rencana promosi, mutasi, pengadaan, dan keluar untuk perencanaan formasi."
        />
        <Card className="p-6">
          <EmptyState
            illustration="empty"
            title="Anda belum ditetapkan sebagai kepala unit kerja mana pun"
            description="Hubungi Super Admin untuk menetapkan Anda sebagai kepala satuan kerja di halaman Unit Kerja."
            compact
          />
        </Card>
      </div>
    );
  }

  // Gabungkan scope KEPALA dengan filter satker admin. Bila keduanya ada dan
  // tidak beririsan, hasil harus kosong eksplisit — bukan tanpa batas.
  const satkerIds =
    scope !== null
      ? satkerIdFilter
        ? scope.includes(satkerIdFilter)
          ? [satkerIdFilter]
          : []
        : scope
      : satkerIdFilter
        ? [satkerIdFilter]
        : undefined;

  const { data: rows, total } = unwrap(
    await resolveListRencanaPenugasanUseCase().execute({
      tahun,
      jenis,
      satkerIds,
      page,
      limit: PAGE_SIZE,
    })
  );

  const pegawaiIds = [...new Set(rows.map((r) => r.pegawaiId).filter((v): v is string => !!v))];
  const formasiIds = [
    ...new Set(rows.map((r) => r.formasiJabatanId).filter((v): v is string => !!v)),
  ];

  const [pegawaiRows, formasiRows, satkerUnits] = await Promise.all([
    prisma.pegawai.findMany({
      where: { id: { in: pegawaiIds } },
      select: { id: true, namaLengkap: true, nip: true },
    }),
    prisma.formasiJabatan.findMany({
      where: { id: { in: formasiIds } },
      select: { id: true, namaJabatan: true, satker: { select: { name: true } } },
    }),
    scope !== null
      ? prisma.unitKerja.findMany({
          where: { id: { in: scope }, deletedAt: null },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : prisma.unitKerja.findMany({
          where: { deletedAt: null, kodeBps: { not: null } },
          select: { id: true, name: true },
          orderBy: { kodeBps: "asc" },
        }),
  ]);

  const pegawaiById = new Map(pegawaiRows.map((p) => [p.id, p]));
  const formasiById = new Map(formasiRows.map((f) => [f.id, f]));
  const satkerOptions = satkerUnits.map((s) => ({ id: s.id, nama: s.name }));

  const tahunSekarang = new Date().getFullYear();
  // ponytail: rentang tetap untuk dropdown filter tahun, cukup untuk kebutuhan
  // perencanaan jangka pendek — tidak perlu query distinct tahun terpisah.
  const tahunOptions = [
    tahunSekarang - 1,
    tahunSekarang,
    tahunSekarang + 1,
    tahunSekarang + 2,
    tahunSekarang + 3,
  ];

  let formOptions: RencanaFormOptions | null = null;
  if (canWrite) {
    const [pegawaiAktif, formasiAktif] = await Promise.all([
      prisma.pegawai.findMany({
        where: { deletedAt: null, status: StatusPegawai.AKTIF },
        select: { id: true, namaLengkap: true, nip: true },
        orderBy: { namaLengkap: "asc" },
      }),
      prisma.formasiJabatan.findMany({
        where: { deletedAt: null },
        select: { id: true, namaJabatan: true, satker: { select: { name: true } } },
        orderBy: { namaJabatan: "asc" },
      }),
    ]);
    formOptions = {
      pegawai: pegawaiAktif.map((p) => ({ id: p.id, nama: p.namaLengkap, nip: p.nip })),
      formasi: formasiAktif.map((f) => ({
        id: f.id,
        nama: f.namaJabatan,
        satker: f.satker.name,
      })),
    };
  }

  const saran = unwrap(
    await resolveSaranPromosiUseCase().execute({
      unitKerjaIds: scope ?? undefined,
    })
  );

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (tahunFilter) params.set("tahun", tahunFilter);
    if (satkerIdFilter) params.set("satkerId", satkerIdFilter);
    if (jenis) params.set("jenis", jenis);
    params.set("page", String(target));
    return `/perencanaan/rencana?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/perencanaan" label="Perencanaan" />
      </div>
      <PageHeader
        titleClassName="font-display"
        title="Rencana Penugasan"
        description={`${total} rencana tercatat untuk perencanaan promosi, mutasi, pengadaan, dan keluar.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <LinkButton size="sm" variant="outline" href="/perencanaan/proyeksi">
              Lihat Proyeksi
            </LinkButton>
            {formOptions && <RencanaFormDrawer options={formOptions} />}
          </div>
        }
      />

      <SaranPromosiPanel saran={saran} formOptions={formOptions} />

      <RencanaFilterBar satkerOptions={satkerOptions} tahunOptions={tahunOptions} />

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Jenis</TableHead>
              <TableHead>Pegawai</TableHead>
              <TableHead>Formasi</TableHead>
              <TableHead className="text-center">Tahun</TableHead>
              <TableHead>Catatan</TableHead>
              {canWrite && <TableHead className="text-right">Aksi</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableEmpty
                colSpan={canWrite ? 6 : 5}
                title="Belum ada rencana penugasan"
                description="Tambah rencana melalui tombol di atas, atau reset filter."
              />
            )}
            {rows.map((r) => {
              const pegawai = r.pegawaiId ? pegawaiById.get(r.pegawaiId) : undefined;
              const formasi = r.formasiJabatanId ? formasiById.get(r.formasiJabatanId) : undefined;
              const sudahTerealisasi = r.realisasiPada !== null;
              const kedaluwarsa = r.tahun < tahunSekarang && !sudahTerealisasi;
              const ringkasan = `${JENIS_RENCANA_LABELS[r.jenis]} — ${
                pegawai?.namaLengkap ?? "Pegawai baru"
              }${formasi ? ` → ${formasi.namaJabatan}` : ""}`;

              return (
                <TableRow key={r.id}>
                  <TableCell className="font-medium text-foreground">
                    {JENIS_RENCANA_LABELS[r.jenis]}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {pegawai ? (
                      <>
                        {pegawai.namaLengkap}
                        <div className="text-xs text-muted-foreground">{pegawai.nip}</div>
                      </>
                    ) : (
                      <span>
                        Pegawai baru{r.jumlah > 1 ? ` (${r.jumlah})` : ""}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formasi ? (
                      <>
                        {formasi.namaJabatan}
                        <div className="text-xs text-muted-foreground">
                          {formasi.satker.name}
                        </div>
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="text-muted-foreground">{r.tahun}</span>
                    {sudahTerealisasi && (
                      <div className="mt-1 inline-block rounded bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
                        terealisasi
                      </div>
                    )}
                    {kedaluwarsa && (
                      <div className="mt-1 inline-block rounded bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
                        kedaluwarsa — belum terealisasi
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.catatan ?? "-"}
                  </TableCell>
                  {canWrite && (
                    <TableCell className="text-right">
                      <RencanaRowActions
                        id={r.id}
                        jenis={r.jenis}
                        ringkasan={ringkasan}
                        sudahTerealisasi={sudahTerealisasi}
                        defaults={{
                          tahun: r.tahun,
                          jumlah: r.jumlah,
                          tanggalEfektif: r.tanggalEfektif
                            ? r.tanggalEfektif.toISOString().slice(0, 10)
                            : "",
                          catatan: r.catatan ?? "",
                        }}
                      />
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      <TablePagination
        hideWhenSinglePage
        page={page}
        total={total}
        pageSize={PAGE_SIZE}
        hrefForPage={pageHref}
      />
    </div>
  );
}
