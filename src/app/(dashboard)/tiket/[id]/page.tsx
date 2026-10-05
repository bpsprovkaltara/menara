import { notFound } from "next/navigation";
import { AppRole } from "@/generated/prisma/enums";
import { requirePageRole } from "@/shared/lib/authz";
import { resolveGetTiketUseCase } from "@/application/composition/tiket";
import { isErr } from "@/shared-kernel/result";
import { PageHeader, Card, CardContent, StatusBadge } from "@bpsprovkaltara/design-system";
import {
  KATEGORI_TIKET_LABELS,
  JENIS_PENGAJUAN_LABELS,
  STATUS_TIKET_LABELS,
  STATUS_TIKET_VARIANT,
} from "@/shared/constants/tiket";
import { ReplyForm } from "./reply-form";
import { StatusSelect } from "./status-select";

const TIKET_ROLES = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
  AppRole.PEGAWAI,
];

export default async function TiketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePageRole(TIKET_ROLES);
  const { id } = await params;

  // GetTiket menegakkan hak akses (termasuk pembatasan SAPA_SDM). Kalau
  // gagal (tidak ditemukan ATAU tidak berwenang), tampilkan 404 — bukan
  // pesan "tidak berwenang" terpisah, supaya keberadaan tiket SAPA_SDM
  // tidak bocor ke ADMIN yang tidak berhak melihatnya.
  const result = await resolveGetTiketUseCase().execute({
    id,
    actor: { userId: session.user.id, role: session.user.role },
  });
  if (isErr(result)) notFound();
  const { tiket, pesan } = result.value;

  const isStaf = session.user.role === "ADMIN" || session.user.role === "SUPER_ADMIN";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={tiket.judul}
        description={
          tiket.jenisPengajuan
            ? `${tiket.kode} \u00b7 ${KATEGORI_TIKET_LABELS[tiket.kategori]} \u00b7 ${JENIS_PENGAJUAN_LABELS[tiket.jenisPengajuan]}`
            : `${tiket.kode} \u00b7 ${KATEGORI_TIKET_LABELS[tiket.kategori]}`
        }
        action={
          <StatusBadge variant={STATUS_TIKET_VARIANT[tiket.status]}>
            {STATUS_TIKET_LABELS[tiket.status]}
          </StatusBadge>
        }
      />

      <Card className="overflow-hidden rounded-2xl border-border-subtle shadow-elevation-1">
        <CardContent className="space-y-4 p-6">
          <div>
            <p className="text-sm font-medium text-foreground">Deskripsi awal</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
              {tiket.deskripsi}
            </p>
          </div>

          {pesan.length > 0 ? (
            <div className="space-y-3 border-t border-border-subtle pt-4">
              <p className="text-sm font-medium text-foreground">Percakapan</p>
              {pesan.map((p) => (
                <div key={p.id} className="rounded-lg bg-muted/40 p-3">
                  <p className="whitespace-pre-wrap text-sm">{p.isi}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {p.createdAt.toLocaleString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {isStaf ? <StatusSelect tiketId={tiket.id} statusSaatIni={tiket.status} /> : null}

      {tiket.status !== "SELESAI" ? (
        <ReplyForm tiketId={tiket.id} />
      ) : (
        <p className="text-xs text-muted-foreground">
          Tiket ini sudah ditandai selesai.
        </p>
      )}
    </div>
  );
}
