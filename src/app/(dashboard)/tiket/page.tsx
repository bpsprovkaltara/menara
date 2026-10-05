import { Clock3, MessageCircleQuestion, TicketCheck } from "lucide-react";
import { AppRole, StatusTiket } from "@/generated/prisma/enums";
import { requirePageRole } from "@/shared/lib/authz";
import { resolveListTiketUseCase } from "@/application/composition/tiket";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  PageHeader,
  DataTableCard,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  StatusBadge,
} from "@bpsprovkaltara/design-system";
import { RowDetail, AppLinkButton, AppTablePagination } from "@/presentation/lib/ds-link";
import {
  KATEGORI_TIKET_LABELS,
  JENIS_PENGAJUAN_LABELS,
  STATUS_TIKET_LABELS,
  STATUS_TIKET_VARIANT,
} from "@/shared/constants/tiket";

const TIKET_ROLES = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
  AppRole.PEGAWAI,
];

const PAGE_SIZE = 20;
const STATUS_TABS: Array<{ value?: StatusTiket; label: string }> = [
  { label: "Semua" },
  { value: "MENUNGGU", label: "Menunggu" },
  { value: "DIPROSES", label: "Diproses" },
  { value: "SELESAI", label: "Selesai" },
];

const CATEGORY_ACCENT: Record<string, string> = {
  TANYA_JAWAB: "border-l-sky-500",
  PENGAJUAN_NOMOR_SURAT: "border-l-amber-500",
  SAPA_SDM: "border-l-violet-500",
};

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function relativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const seconds = Math.max(0, Math.floor(diffMs / 1000));
  if (seconds < 60) return "baru saja";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} bulan lalu`;
  return `${Math.floor(months / 12)} tahun lalu`;
}

function isStaleWaiting(createdAt: Date, status: StatusTiket): boolean {
  return status === "MENUNGGU" && Date.now() - createdAt.getTime() > 24 * 60 * 60 * 1000;
}

export default async function TiketPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string }>;
}) {
  const session = await requirePageRole(TIKET_ROLES);
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const status = STATUS_TABS.find((tab) => tab.value === sp.status)?.value;

  const useCase = resolveListTiketUseCase();
  const { data: daftarTiket, total } = unwrap(
    await useCase.execute({
      actor: { userId: session.user.id, role: session.user.role },
      page,
      limit: PAGE_SIZE,
      status,
    })
  );

  const untukPegawai =
    session.user.role === "PEGAWAI" || session.user.role === "KEPALA";

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    params.set("page", String(target));
    if (status) params.set("status", status);
    return `/tiket?${params.toString()}`;
  };

  const tabHref = (target?: StatusTiket) => {
    const params = new URLSearchParams();
    if (target) params.set("status", target);
    params.set("page", "1");
    return `/tiket?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tiket"
        description={
          untukPegawai
            ? "Ajukan pertanyaan, permintaan nomor surat, atau sesi konsultasi SAPA SDM — dan pantau statusnya di sini."
            : "Daftar tiket yang diajukan pegawai. Tiket SAPA SDM hanya tampil bagi ADMIN yang berwenang."
        }
        action={
          untukPegawai ? (
            <AppLinkButton href="/tiket/buat">Buat Tiket</AppLinkButton>
          ) : undefined
        }
      />

      <div className="flex flex-wrap gap-2" aria-label="Filter status tiket">
        {STATUS_TABS.map((tab) => {
          const active = tab.value === status || (!tab.value && !status);
          return (
            <a
              key={tab.label}
              href={tabHref(tab.value)}
              aria-current={active ? "page" : undefined}
              className={[
                "inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              ].join(" ")}
            >
              {tab.label}
            </a>
          );
        })}
      </div>

      <DataTableCard
        footer={
          <AppTablePagination
            hideWhenSinglePage
            page={page}
            total={total}
            pageSize={PAGE_SIZE}
            hrefForPage={pageHref}
          />
        }
      >
        <Table>
          <TableHeader className="bg-stone-100/80">
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Pengirim</TableHead>
              <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Kode</TableHead>
              <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Kategori</TableHead>
              <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Judul</TableHead>
              <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Status</TableHead>
              <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Dibuat</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {daftarTiket.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <div className="flex min-h-48 flex-col items-center justify-center gap-3 py-8 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
                      {status === "SELESAI" ? (
                        <TicketCheck className="h-7 w-7 text-muted-foreground" />
                      ) : status === "MENUNGGU" ? (
                        <Clock3 className="h-7 w-7 text-muted-foreground" />
                      ) : (
                        <MessageCircleQuestion className="h-7 w-7 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">Belum ada tiket di sini</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {untukPegawai
                          ? "Tiket yang kamu buat akan muncul di daftar ini."
                          : "Belum ada tiket yang sesuai filter. Saat ada yang masuk, daftar ini akan terisi otomatis."}
                      </p>
                    </div>
                    {untukPegawai ? (
                      <AppLinkButton href="/tiket/buat">Buat Tiket</AppLinkButton>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              daftarTiket.map((t) => {
                const stale = isStaleWaiting(t.createdAt, t.status);
                return (
                  <TableRow
                    key={t.id}
                    className={`border-l-4 ${CATEGORY_ACCENT[t.kategori] ?? "border-l-transparent"} ${stale ? "bg-destructive/5" : ""}`}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold"
                          title={t.pembuatNama}
                        >
                          {getInitials(t.pembuatNama)}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-medium">{t.pembuatNama}</div>
                          <div className="text-xs text-muted-foreground">Pengirim</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{t.kode}</TableCell>
                    <TableCell>
                      {KATEGORI_TIKET_LABELS[t.kategori]}
                      {t.jenisPengajuan ? (
                        <span className="block text-xs text-muted-foreground">
                          {JENIS_PENGAJUAN_LABELS[t.jenisPengajuan]}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <RowDetail href={`/tiket/${t.id}`} label={t.judul} />
                      {stale ? (
                        <span className="mt-1 block text-xs font-medium text-destructive">
                          Menunggu lebih dari 24 jam
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <StatusBadge variant={STATUS_TIKET_VARIANT[t.status]}>
                        {STATUS_TIKET_LABELS[t.status]}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      <div>{relativeTime(t.createdAt)}</div>
                      <div>
                        {t.createdAt.toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
