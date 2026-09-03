import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  requirePageRole,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
import { AppRole, type JenisSatker } from "@/generated/prisma/enums";
import {
  resolveListTimKerjaUseCase,
  resolveListFungsiTimUseCase,
} from "@/application/composition/tim-kerja";
import { resolveListJabatanPenugasanUseCase } from "@/application/composition/jabatan-penugasan";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  PageHeader,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { TablePagination, TableEmpty } from "@bpsprovkaltara/design-system";
import { SearchX } from "lucide-react";
import { RowDetailLink } from "@/presentation/components/ui/row-detail-link";
import { DataTableCard } from "@/presentation/components/ui/data-table-card";
import { TimFilterBar } from "./tim-filter-bar";
import { TimFormDrawer } from "./tim-form-drawer";
import { KepalaScopeEmptyState } from "@/app/(dashboard)/kepala/scope-empty-state";
import {
  JENIS_SATKER_OPTIONS,
  type TimKerjaFormOptions,
} from "./tim-form-shared";
import { JENIS_SATKER_LABELS } from "@/shared/constants";

const PAGE_SIZE = 20;
const JENIS_SATKER_VALUES = JENIS_SATKER_OPTIONS.map((o) => o.value);

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function pickJenisSatker(
  value: string | string[] | undefined,
): JenisSatker | undefined {
  const raw = pickStr(value);
  return raw && (JENIS_SATKER_VALUES as string[]).includes(raw)
    ? (raw as JenisSatker)
    : undefined;
}

export default async function TimKerjaPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const q = pickStr(sp.q);
  const unitKerjaId = pickStr(sp.unitKerjaId);
  const fungsiTimId = pickStr(sp.fungsiTimId);
  const jenisSatker = pickJenisSatker(sp.jenisSatker);
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);

  const session = await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
    AppRole.KEPALA,
  ]);
  const canWrite =
    session.user.role === AppRole.SUPER_ADMIN ||
    session.user.role === AppRole.ADMIN;

  const unitKerjaIds = await resolveUnitScopeForSession(session);

  // Scope KEPALA kosong = state sah, bukan tabel kosong senyap.
  if (unitKerjaIds && unitKerjaIds.length === 0) {
    return <KepalaScopeEmptyState />;
  }

  const { rows, total } = unwrap(
    await resolveListTimKerjaUseCase().execute({
      search: q,
      unitKerjaId,
      fungsiTimId,
      jenisSatker,
      unitKerjaIds: unitKerjaIds ?? undefined,
      page,
      take: PAGE_SIZE,
    }),
  );

  const [satker, fungsi, jabatan] = await Promise.all([
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    }),
    resolveListFungsiTimUseCase().execute({}),
    resolveListJabatanPenugasanUseCase().execute({}),
  ]);
  const fungsiList = unwrap(fungsi);
  const jabatanList = unwrap(jabatan);

  const formOptions: TimKerjaFormOptions = {
    unitKerja: satker.map((s) => ({ id: s.id, nama: s.name })),
    fungsi: fungsiList.map((f) => ({ id: f.id, kode: f.kode, nama: f.nama })),
    jabatanPenugasan: jabatanList.map((j) => ({
      id: j.id,
      kode: j.kode,
      nama: j.nama,
    })),
  };

  const jabatanNamaById = new Map(jabatanList.map((j) => [j.id, j.nama]));

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (unitKerjaId) params.set("unitKerjaId", unitKerjaId);
    if (fungsiTimId) params.set("fungsiTimId", fungsiTimId);
    if (jenisSatker) params.set("jenisSatker", jenisSatker);
    params.set("page", String(target));
    return `/tim-kerja?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Tim Kerja"
          description={`${total} tim terdaftar`}
          action={canWrite ? <TimFormDrawer options={formOptions} /> : null}
        />
        <TimFilterBar options={formOptions} selectedSatkerId={unitKerjaId ?? null} />
      </div>

      <DataTableCard
        footer={
          <TablePagination
            hideWhenSinglePage
            page={page}
            total={total}
            pageSize={PAGE_SIZE}
            hrefForPage={pageHref}
          />
        }
      >
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Nama Tim</TableHead>
              <TableHead>Fungsi</TableHead>
              <TableHead>Cakupan</TableHead>
              <TableHead>Anggota</TableHead>
              <TableHead>Slot</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableEmpty
                colSpan={6}
                icon={SearchX}
                title="Tidak ada tim yang cocok"
                description="Coba kata kunci lain atau reset filter."
              />
            )}
            {rows.map((item) => {
              const tim = item.tim;
              const fungsiNama =
                fungsiList.find((f) => f.id === tim.fungsiTimId)?.nama ?? "—";
              const slotLabel = tim.jabatanPenugasanIds
                .map((id) => jabatanNamaById.get(id) ?? id)
                .join(", ");
              return (
                <TableRow key={tim.id}>
                  <TableCell>
                    <Link
                      href={`/tim-kerja/${tim.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {tim.nama}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {fungsiNama}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {JENIS_SATKER_OPTIONS.filter((o) =>
                        tim.berlakuPadaJenisSatker.includes(o.value),
                      ).map((o) => (
                        <StatusBadge key={o.value} variant="outline">
                          {JENIS_SATKER_LABELS[o.value]}
                        </StatusBadge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="font-medium tabular-nums">
                      {item.ringkasan.anggotaTotal}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {slotLabel || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <RowDetailLink
                      href={`/tim-kerja/${tim.id}`}
                      label={`Lihat detail ${tim.nama}`}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
