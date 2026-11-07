import { notFound } from "next/navigation";
import { resolveProfilKenaikanPangkatUseCase } from "@/application/composition/pak";
import { NAMA_BULAN } from "@/shared/utils/pak";
import { buildPageHref, parsePageParam } from "@/shared/utils/pagination";
import { PenetapanPakDialog } from "./penetapan-pak-form";
import { AkBulananDialog } from "./ak-bulanan-form";
import { requirePageRole } from "@/shared/lib/authz";
import { canWrite, HR_READ_ROLES } from "@/shared/lib/roles";
import { DeletePenetapanButton, DeleteAkBulananButton } from "./pak-actions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/presentation/components/ui/alert";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";

import { DetailHero } from "@/presentation/components/app/detail-hero";
import { resolveHeroTheme } from "@/presentation/components/app/detail-hero-theme";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { TableEmpty } from "@/presentation/components/ui/table-empty";

import { BarChart2 } from "lucide-react";
import {
  BuatUsulanDialog,
  EditUsulanDialog,
  UbahStatusDialog,
  DeleteUsulanButton,
} from "../../usulan/usulan-actions";
import {
  statusUsulanVariant,
  statusUsulanLabel,
  statusUsulanDescription,
  statusDokumenVariant,
  statusUjiKompetensiVariant,
} from "../../usulan/status-variants";
import { DetailTabs } from "./detail-tabs";
import { BadgeTooltip } from "@/presentation/components/ui/badge-tooltip";
import { TermAbbr } from "@/presentation/components/app/term-abbr";
import { AppTablePagination, AppLinkButton } from "@/presentation/lib/ds-link";

function fmtDate(d: Date | null): string {
  if (!d) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default async function PakPegawaiDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requirePageRole(HR_READ_ROLES);
  const writable = canWrite(session.user.role);
  const { id } = await params;
  const sp = await searchParams;
  const tahunSekarang = new Date().getFullYear();
  const rawTahun = typeof sp.tahun === "string" ? Number(sp.tahun) : NaN;
  const tahun =
    Number.isInteger(rawTahun) && rawTahun >= 2000 && rawTahun <= 2100
      ? rawTahun
      : tahunSekarang;
  const asumsiPredikatId =
    typeof sp.asumsiPredikatId === "string" ? sp.asumsiPredikatId : undefined;
  const penetapanPage = parsePageParam(sp.penetapanPage);

  const result = await resolveProfilKenaikanPangkatUseCase().execute({
    pegawaiId: id,
    tahun,
    asumsiPredikatId,
    penetapanPage,
    actorRole: session.user.role,
  });
  if (!result.ok) notFound(); // only err path is NotFoundError
  const {
    pegawai,
    penetapan,
    totalPenetapan,
    pageSize,
    akBulanan,
    riwayatAk,
    golonganOptions,
    predikatOptions,
    periodeAktif,
    proyeksi,
    usulanList,
    pilihanTahun,
    needsPak,
    needsAk,
  } = result.value;

  const pageHref = (pageParam: string, target: number) =>
    buildPageHref(
      `/kenaikan-pangkat/pegawai/${pegawai.id}`,
      { tahun: String(tahun), penetapanPage: String(penetapanPage) },
      pageParam,
      target
    );
  const proyeksiHref = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ tahun: String(tahun), ...extra });
    return `/kenaikan-pangkat/pegawai/${pegawai.id}?${p.toString()}`;
  };

  return (
    <div className="space-y-6">
      {/* Override label leaf breadcrumb dengan nama pegawai (topbar breadcrumb) */}
      <SetBreadcrumbLabel label={pegawai.namaLengkap} />

      <DetailHero
        title={pegawai.namaLengkap}
        subtitle={pegawai.unitKerja.name}
        theme={resolveHeroTheme(
          pegawai.jabatan,
          pegawai.jenisJabatan,
          pegawai.jenjangJabatan?.nama
        )}
        badges={
          <>
            {pegawai.jenjangJabatan && (
              <StatusBadge variant="secondary">
                {pegawai.jenjangJabatan.nama}
              </StatusBadge>
            )}
            {pegawai.golonganRef && (
              <StatusBadge variant="outline">
                Gol. {pegawai.golonganRef.kode}
              </StatusBadge>
            )}
          </>
        }
      />

      <DetailTabs
        ringkasan={
          <>
            {/* ── Penetapan PAK ── */}
            <SectionCard
              title={
                <>
                  Penetapan <TermAbbr term="PAK" />
                </>
              }
              action={
                writable && (
                  <PenetapanPakDialog
                    pegawaiId={pegawai.id}
                    golonganOptions={golonganOptions}
                  />
                )
              }
            >
                <Table className="table-polished">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tanggal</TableHead>
                        <TableHead>Gol. (PAK)</TableHead>
                        <TableHead className="text-right">
                          <TermAbbr term="AK" /> Kumulatif
                        </TableHead>
                        <TableHead className="text-right">Target</TableHead>
                        <TableHead>Basis</TableHead>
                        <TableHead>Sumber</TableHead>
                        <TableHead className="text-right" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {totalPenetapan === 0 && (
                        <TableEmpty
                          colSpan={7}
                          title="Belum ada penetapan PAK"
                          description="Tambahkan penetapan pertama untuk mengaktifkan proyeksi."
                          action={
                            writable && (
                              <PenetapanPakDialog
                                pegawaiId={pegawai.id}
                                golonganOptions={golonganOptions}
                              />
                            )
                          }
                        />
                      )}
                      {penetapan.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>{fmtDate(p.tanggalPak)}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {p.golongan?.kode ?? "-"}
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-muted-foreground">
                            {p.nilaiPakAwal.toFixed(3)}
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-muted-foreground">
                            {p.targetAkSnapshot?.toFixed(2) ?? "-"}
                          </TableCell>
                          <TableCell className="tabular-nums text-right font-medium">
                            {p.basisAk === "KONVERSI" ? "Konversi" : "Absolut"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {p.sumberData === "EXCEL_IMPORT"
                              ? `Excel · baris ${p.sourceRow ?? "-"}`
                              : p.bahanDinilai ?? "Manual"}
                          </TableCell>
                          <TableCell className="text-right">
                            {writable && p.sumberData !== "EXCEL_IMPORT" && (
                              <DeletePenetapanButton penetapanId={p.id} />
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                </Table>
                <AppTablePagination
                  hideWhenSinglePage
                  page={penetapanPage}
                  total={totalPenetapan}
                  pageSize={pageSize}
                  hrefForPage={(target) => pageHref("penetapanPage", target)}
                />
            </SectionCard>

            {/* ── Proyeksi Bulanan ── */}
            <SectionCard
              title={
                <>
                  Proyeksi Bulanan
                  <StatusBadge
                    variant={proyeksi.mode === "ASUMSI" ? "outline" : "approved"}
                    className="ml-2"
                  >
                    {proyeksi.mode === "ASUMSI"
                      ? `Asumsi: ${proyeksi.predikatSkp ?? "?"}`
                      : "Aktual + Proyeksi Baik"}
                  </StatusBadge>
                </>
              }
              action={
                <div className="flex items-center gap-1.5">
                  <span className="mr-1 text-xs text-muted-foreground">Tahun:</span>
                  {pilihanTahun.map((t) => (
                    <AppLinkButton
                      key={t}
                      size="xs"
                      variant={t === tahun ? "default" : "outline"}
                      href={`/kenaikan-pangkat/pegawai/${pegawai.id}?tahun=${t}`}
                    >
                      {t}
                    </AppLinkButton>
                  ))}
                </div>
              }
            >
                <div className="mb-4 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs text-muted-foreground">
                    Proyeksi cepat:
                  </span>
                  {predikatOptions.map((p) => (
                    <AppLinkButton
                      key={p.id}
                      size="xs"
                      variant={asumsiPredikatId === p.id ? "default" : "outline"}
                      href={proyeksiHref({ asumsiPredikatId: p.id })}
                    >
                      {p.nama}
                    </AppLinkButton>
                  ))}
                  <AppLinkButton
                    size="xs"
                    variant={asumsiPredikatId ? "outline" : "default"}
                    href={proyeksiHref({})}
                  >
                    Aktual + proyeksi
                  </AppLinkButton>
                </div>
                {!proyeksi.lengkap ? (
                  <Alert variant="warning">
                    <AlertTitle>Proyeksi tidak dapat dihitung.</AlertTitle>
                    <AlertDescription>
                      <ul className="ml-5 list-disc space-y-0.5 text-xs">
                        {proyeksi.keterangan.map((k, i) => (
                          <li key={i}>{k}</li>
                        ))}
                      </ul>
                      {writable && (needsPak || needsAk) && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {needsPak && (
                            <PenetapanPakDialog
                              pegawaiId={pegawai.id}
                              golonganOptions={golonganOptions}
                            />
                          )}
                          {needsAk && (
                            <AkBulananDialog
                              pegawaiId={pegawai.id}
                              tahun={tahun}
                              predikatOptions={predikatOptions}
                            />
                          )}
                        </div>
                      )}
                    </AlertDescription>
                  </Alert>
                ) : (
                  <>
                    {proyeksi.mode === "AKTUAL" && proyeksi.forecastMonths > 0 && (
                      <p className="mb-3 text-xs text-muted-foreground">
                        {proyeksi.actualMonths} bulan memakai AK aktual dan {" "}
                        {proyeksi.forecastMonths} bulan memakai proyeksi predikat Baik.
                      </p>
                    )}
                    <div className="mb-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
                      <div>
                        <p className="text-xs text-muted-foreground">PAK Awal</p>
                        <p className="tabular-nums font-medium">
                          {proyeksi.nilaiPakAwal?.toFixed(2) ?? "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {proyeksi.mode === "ASUMSI" ? "AK 1 Bulan" : "PAK Akhir"}
                        </p>
                        <p className="tabular-nums font-medium">
                          {proyeksi.mode === "ASUMSI"
                            ? (proyeksi.akSatuBulan?.toFixed(3) ?? "-")
                            : (proyeksi.pakAkhirTahun?.toFixed(2) ?? "-")}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Target AK</p>
                        <p className="tabular-nums font-medium">
                          {proyeksi.batasAtas?.toFixed(2) ?? "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Bulan Naik Pangkat
                        </p>
                        <p className="font-medium">
                          {proyeksi.eligibleAtStart
                            ? "Sudah memenuhi saat awal periode"
                            : proyeksi.bulanKenaikanPangkat
                            ? NAMA_BULAN[proyeksi.bulanKenaikanPangkat]
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Periode Usulan Terdekat
                        </p>
                        <p className="font-medium">
                          {proyeksi.periodeUsulanTerdekat
                            ? `${NAMA_BULAN[proyeksi.periodeUsulanTerdekat.bulan]} ${proyeksi.periodeUsulanTerdekat.tahun}`
                            : "—"}
                        </p>
                      </div>
                    </div>
                    <Table className="table-polished">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Bulan</TableHead>
                          <TableHead>Sumber</TableHead>
                          <TableHead className="text-right">AK Bulan</TableHead>
                          <TableHead className="text-right">Nilai PAK</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {proyeksi.proyeksi.map((b) => {
                          const naik = b.bulan === proyeksi.bulanKenaikanPangkat;
                          return (
                            <TableRow
                              key={b.bulan}
                              className={naik ? "bg-success/10" : ""}
                            >
                              <TableCell>
                                {NAMA_BULAN[b.bulan]}
                                {naik && (
                                  <StatusBadge variant="approved" className="ml-2">
                                    Naik pangkat
                                  </StatusBadge>
                                )}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {b.sumber === "AKTUAL"
                                  ? "Aktual"
                                  : b.sumber === "PROYEKSI_BAIK"
                                    ? "Proyeksi Baik"
                                    : "Asumsi"}
                              </TableCell>
                              <TableCell className="tabular-nums text-right">
                                {(b.ak ?? proyeksi.akSatuBulan)?.toFixed(4) ?? "-"}
                              </TableCell>
                              <TableCell className="tabular-nums text-right font-medium">
                                {b.nilaiPak.toFixed(3)}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </>
                )}
            </SectionCard>
          </>
        }
        capaianAk={
          <>
          <SectionCard
            title={`Capaian AK Bulanan — ${tahun}`}
            action={
              <div className="flex items-center gap-1.5">
                {pilihanTahun.map((t) => (
                  <AppLinkButton
                    key={t}
                    size="xs"
                    variant={t === tahun ? "default" : "outline"}
                    href={`/kenaikan-pangkat/pegawai/${pegawai.id}?tahun=${t}`}
                  >
                    {t}
                  </AppLinkButton>
                ))}
                {writable && (
                  <AkBulananDialog
                    pegawaiId={pegawai.id}
                    tahun={tahun}
                    predikatOptions={predikatOptions}
                  />
                )}
              </div>
            }
          >
              {akBulanan.length === 0 ? (
                <Table className="table-polished">
                  <TableBody>
                    <TableEmpty
                      colSpan={5}
                      title={`Belum ada capaian AK bulanan untuk ${tahun}`}
                      action={
                        writable && (
                          <AkBulananDialog
                            pegawaiId={pegawai.id}
                            tahun={tahun}
                            predikatOptions={predikatOptions}
                          />
                        )
                      }
                    />
                  </TableBody>
                </Table>
              ) : (
                <Table className="table-polished">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bulan</TableHead>
                      <TableHead>Sumber</TableHead>
                      <TableHead>Predikat / Manual</TableHead>
                      <TableHead className="text-right">AK Final</TableHead>
                      <TableHead className="text-right" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {akBulanan.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-medium">
                          {NAMA_BULAN[a.bulan]}
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            variant={
                              a.sumberAk === "MANUAL" ? "outline" : "secondary"
                            }
                          >
                            {a.sumberAk}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {a.akManual != null
                            ? `Manual ${a.akManual}`
                            : (a.predikatSkp?.nama ?? "-")}
                        </TableCell>
                        <TableCell className="tabular-nums text-right font-medium">
                          {a.akFinal.toFixed(3)}
                        </TableCell>
                        <TableCell className="text-right">
                          {writable && (
                            <DeleteAkBulananButton akBulananId={a.id} />
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
          </SectionCard>

            {/* A4: Riwayat Perubahan AK — audit trail untuk capaian AK bulan ini */}
            {riwayatAk.length > 0 && (
              <SectionCard title="Riwayat Perubahan AK">
                  <Table className="table-polished">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Waktu</TableHead>
                        <TableHead>Aksi</TableHead>
                        <TableHead>Entitas</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {riwayatAk.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Intl.DateTimeFormat("id-ID", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }).format(r.occurredAt)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              variant={
                                r.action === "DELETE"
                                  ? "destructive"
                                  : r.action === "CREATE"
                                    ? "approved"
                                    : "secondary"
                              }
                            >
                              {r.action}
                            </StatusBadge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {r.entityId.slice(0, 8)}…
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
              </SectionCard>
            )}
          </>
        }
        usulanSimulasi={
          <>
            {/* ── Usulan KP ── */}
            <SectionCard
              title="Usulan KP"
              action={
                writable && (
                  <BuatUsulanDialog
                    pegawaiId={pegawai.id}
                    periodeOptions={periodeAktif}
                    golonganOptions={golonganOptions}
                  />
                )
              }
              noPadding
            >
                  <div className="overflow-x-auto">
                  <Table className="table-polished">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Gol. Awal → Tujuan</TableHead>
                        <TableHead className="text-right">AK Saat Usul</TableHead>
                        <TableHead>AK</TableHead>
                        <TableHead>Dokumen</TableHead>
                        <TableHead>Uji Kompetensi</TableHead>
                        <TableHead>Status Usulan</TableHead>
                        <TableHead>Periode</TableHead>
                        <TableHead>Catatan</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {usulanList.length === 0 && (
                        <TableEmpty
                          colSpan={9}
                          title="Belum ada usulan kenaikan pangkat"
                          description='Klik "Buat Usulan" untuk memulai.'
                          action={
                            writable && (
                              <BuatUsulanDialog
                                pegawaiId={pegawai.id}
                                periodeOptions={periodeAktif}
                                golonganOptions={golonganOptions}
                              />
                            )
                          }
                        />
                      )}
                      {usulanList.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="text-muted-foreground">
                            {u.golonganAwal?.kode ?? "—"} →{" "}
                            {u.golonganTujuan?.kode ?? "—"}
                          </TableCell>
                          <TableCell className="tabular-nums text-right font-medium">
                            {u.akSaatUsul.toFixed(3)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              variant={u.statusAk ? "approved" : "pending"}
                            >
                              {u.statusAk ? "Memenuhi" : "Belum"}
                            </StatusBadge>
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              variant={statusDokumenVariant(u.statusDokumen)}
                            >
                              {u.statusDokumen === "LENGKAP" ? "Lengkap" : "Belum"}
                            </StatusBadge>
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              variant={statusUjiKompetensiVariant(
                                u.statusUjiKompetensi
                              )}
                            >
                              {u.statusUjiKompetensi === "TIDAK_PERLU"
                                ? "Tdk Perlu"
                                : u.statusUjiKompetensi === "PERLU"
                                  ? "Perlu"
                                  : "Lulus"}
                            </StatusBadge>
                          </TableCell>
                          <TableCell>
                            <BadgeTooltip
                              content={statusUsulanDescription(u.statusUsulan)}
                            >
                              <StatusBadge
                                variant={statusUsulanVariant(u.statusUsulan)}
                              >
                                {statusUsulanLabel(u.statusUsulan)}
                              </StatusBadge>
                            </BadgeTooltip>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {u.periode?.nama ?? "—"}
                          </TableCell>
                          <TableCell className="max-w-[160px] truncate text-xs text-muted-foreground">
                            {u.catatanVerifikator ?? "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {writable && (
                              <div className="flex items-center justify-end gap-3">
                                <EditUsulanDialog
                                  id={u.id}
                                  defaultValues={{
                                    periodeId: u.periodeId,
                                    golonganAwalId: u.golonganAwalId,
                                    golonganTujuanId: u.golonganTujuanId,
                                    akSaatUsul: u.akSaatUsul,
                                    statusAk: u.statusAk,
                                    statusDokumen: u.statusDokumen,
                                    statusUjiKompetensi: u.statusUjiKompetensi,
                                    catatanVerifikator: u.catatanVerifikator,
                                  }}
                                  periodeOptions={periodeAktif}
                                  golonganOptions={golonganOptions}
                                />
                                <UbahStatusDialog
                                  id={u.id}
                                  transitions={u.allowedTransitions.map((s) => ({
                                    value: s,
                                    label: statusUsulanLabel(s),
                                  }))}
                                />
                                <DeleteUsulanButton id={u.id} />
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </div>
            </SectionCard>

            {/* ── Simulasi Skenario ── */}
            <SectionCard
              title="Simulasi Skenario"
              action={
                <AppLinkButton
                  href={`/kenaikan-pangkat/pegawai/${pegawai.id}/simulasi`}
                  size="sm"
                  variant="outline"
                  iconLeft={<BarChart2 className="h-4 w-4" />}
                >
                  Buka Simulasi
                </AppLinkButton>
              }
            >
                <p className="text-sm text-muted-foreground">
                  Proyeksikan kapan pegawai naik pangkat berdasarkan berbagai
                  asumsi predikat SKP (multi-skenario, lintas tahun).
                </p>
            </SectionCard>
          </>
        }
      />
    </div>
  );
}
