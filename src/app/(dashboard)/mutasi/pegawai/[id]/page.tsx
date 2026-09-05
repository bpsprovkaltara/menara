import { notFound } from "next/navigation";
import { resolveGetProfilPegawaiDetailUseCase } from "@/application/composition/mutasi";
import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { ProfilPengembanganForm } from "./profil-form";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { canWrite } from "@/shared/lib/roles";
import { HitungMutasiDialog, HitungTugasBelajarDialog } from "./score-forms";
import {
  DeletePenilaianMutasiButton,
  DeletePenilaianTbButton,
} from "./score-actions";
import { DetailHero } from "@/presentation/components/ui/detail-hero";
import { resolveHeroTheme } from "@/presentation/components/ui/detail-hero-theme";
import { SectionCard } from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import {
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { TablePagination } from "@bpsprovkaltara/design-system";

const PAGE_SIZE = 10;

export default async function MutasiPegawaiDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
  ]);
  const writable = canWrite(session.user.role);
  const { id } = await params;
  const sp = await searchParams;
  const mutasiPage = parsePageParam(sp.mutasiPage);
  const tbPage = parsePageParam(sp.tbPage);

  const data = unwrap(
    await resolveGetProfilPegawaiDetailUseCase().execute({
      pegawaiId: id,
      mutasiSkip: getPageSkip(mutasiPage, PAGE_SIZE),
      mutasiTake: PAGE_SIZE,
      tbSkip: getPageSkip(tbPage, PAGE_SIZE),
      tbTake: PAGE_SIZE,
    })
  );
  const { pegawai, mutasi, tugasBelajar, options } = data;
  const mutasiList = mutasi.rows;
  const totalMutasi = mutasi.total;
  const tbList = tugasBelajar.rows;
  const totalTb = tugasBelajar.total;

  if (!pegawai) notFound();
  const pageHref = (pageParam: string, target: number) =>
    buildPageHref(
      `/mutasi/pegawai/${pegawai.id}`,
      {
        mutasiPage: String(mutasiPage),
        tbPage: String(tbPage),
      },
      pageParam,
      target
    );

  const profil = pegawai.profil;

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={pegawai.namaLengkap} />
      <DetailHero
        title={pegawai.namaLengkap}
        subtitle={pegawai.unitKerjaNama}
        theme={resolveHeroTheme(
          pegawai.jabatan,
          pegawai.jenisJabatan,
          pegawai.jenjangNama
        )}
        badges={
          pegawai.jenjangNama ? (
            <StatusBadge variant="secondary">
              {pegawai.jenjangNama}
            </StatusBadge>
          ) : undefined
        }
      />

      <SectionCard
        title="Profil Pengembangan"
        description="Masukan untuk skoring Mutasi dan Tugas Belajar. Penyimpanan ulang menimpa nilai sebelumnya."
      >
          <ProfilPengembanganForm
            pegawaiId={pegawai.id}
            readOnly={!writable}
            defaults={{
              statusPasangan: profil?.statusPasangan ?? null,
              statusOrangTua: profil?.statusOrangTua ?? null,
              pengalamanKetuaTim: profil?.pengalamanKetuaTim ?? false,
              pengelolaAnggaran: profil?.pengelolaAnggaran ?? false,
              agenPerubahan: profil?.agenPerubahan ?? null,
              statusIst: profil?.statusIst ?? null,
              statusTbIb: profil?.statusTbIb ?? null,
            }}
            options={{
              ...options,
            }}
          />
      </SectionCard>

      <SectionCard
        title="Penilaian Mutasi"
        action={writable && <HitungMutasiDialog pegawaiId={pegawai.id} />}
        noPadding
      >
          <div className="overflow-x-auto">
          <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Periode</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead className="text-right">Total Poin</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {totalMutasi === 0 && (
                  <TableEmpty
                    colSpan={4}
                    title="Belum ada penilaian mutasi"
                    action={writable && <HitungMutasiDialog pegawaiId={pegawai.id} />}
                  />
                )}
                {mutasiList.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.periode}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {p.keterangan ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <StatusBadge variant="secondary">
                        {p.totalPoin}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="text-right">
                      {writable && <DeletePenilaianMutasiButton id={p.id} />}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
          </Table>
          </div>
          <TablePagination
            hideWhenSinglePage
            page={mutasiPage}
            total={totalMutasi}
            pageSize={PAGE_SIZE}
            hrefForPage={(target) => pageHref("mutasiPage", target)}
            className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
          />
      </SectionCard>

      <SectionCard
        title="Penilaian Tugas Belajar"
        action={writable && <HitungTugasBelajarDialog pegawaiId={pegawai.id} />}
        noPadding
      >
          <div className="overflow-x-auto">
          <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Periode</TableHead>
                  <TableHead>Jenjang Tujuan</TableHead>
                  <TableHead className="text-right">Total Poin</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {totalTb === 0 && (
                  <TableEmpty
                    colSpan={4}
                    title="Belum ada penilaian tugas belajar"
                    action={writable && <HitungTugasBelajarDialog pegawaiId={pegawai.id} />}
                  />
                )}
                {tbList.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.periode}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {p.keterangan ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <StatusBadge variant="secondary">
                        {p.totalPoin}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="text-right">
                      {writable && <DeletePenilaianTbButton id={p.id} />}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
          </Table>
          </div>
          <TablePagination
            hideWhenSinglePage
            page={tbPage}
            total={totalTb}
            pageSize={PAGE_SIZE}
            hrefForPage={(target) => pageHref("tbPage", target)}
            className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
          />
      </SectionCard>
    </div>
  );
}
