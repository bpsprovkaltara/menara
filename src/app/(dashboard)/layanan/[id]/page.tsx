import { notFound } from "next/navigation";
import { MessagesSquare, Paperclip } from "lucide-react";
import { Alert, AlertDescription, SectionCard, StatusBadge } from "@bpsprovkaltara/design-system";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveGetTiketUseCase } from "@/application/composition/layanan";
import { NotFoundError } from "@/core/errors/domain-error";
import { isErr } from "@/shared-kernel/result";
import { DetailHero } from "@/presentation/components/ui/detail-hero";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import {
  LACI_LABEL,
  TEKS_GERBANG_KOSONG,
  TEKS_TIKET_DITUTUP,
  fmtUkuran,
  fmtWaktuWita,
  kodePendek,
  labelMenunggu,
  statusTiketLabel,
  statusTiketVariant,
} from "@/shared/constants/layanan";
import { AksiStatus } from "./aksi-status";
import { BalasForm } from "./balas-form";
import { TandaiDibaca } from "./tandai-dibaca";

type Params = { params: Promise<{ id: string }> };

export default async function DetailTiketPage({ params }: Params) {
  const session = await requirePageRole(Object.values(AppRole));
  const { id } = await params;
  const hasil = await resolveGetTiketUseCase().execute({ userId: session.user.id, tiketId: id });
  if (isErr(hasil) && hasil.error instanceof NotFoundError) notFound();
  const { tiket, utas, peranSaya, bolehMembalas, transisi, gerbangKosong } = unwrap(hasil);
  const terbuka = tiket.status === "TERBUKA";

  return (
    <div className="space-y-6">
      {/* Judul baru masuk breadcrumb setelah otorisasi lolos. */}
      <SetBreadcrumbLabel label={tiket.judul} />
      <TandaiDibaca tiketId={tiket.id} />

      <DetailHero
        title={tiket.judul}
        subtitle={`${kodePendek(tiket.id)} · ${LACI_LABEL[tiket.laci]}${tiket.jalur === "PROVINSI" ? " · dikirim ke provinsi" : ""}`}
        icon={<MessagesSquare className="h-6 w-6" aria-hidden />}
        badges={
          <>
            <StatusBadge variant={statusTiketVariant(tiket.status)}>
              {statusTiketLabel(tiket.status)}
            </StatusBadge>
            <StatusBadge variant="outline">{labelMenunggu(tiket, peranSaya)}</StatusBadge>
          </>
        }
      />

      {gerbangKosong && terbuka && (
        <Alert variant="warning">
          <AlertDescription>{TEKS_GERBANG_KOSONG}</AlertDescription>
        </Alert>
      )}

      <SectionCard title="Percakapan">
        <ol className="space-y-4">
          {utas.map((e) =>
            e.jenis === "PERUBAHAN_STATUS" ? (
              <li
                key={e.id}
                id={`entri-${e.id}`}
                tabIndex={-1}
                className="text-center text-xs text-muted-foreground"
              >
                {e.pengirim.nama} menandai tiket {statusTiketLabel(e.statusBaru ?? tiket.status).toLowerCase()}{" "}
                · <time dateTime={e.createdAt.toISOString()}>{fmtWaktuWita(e.createdAt)}</time>
              </li>
            ) : (
              <li
                key={e.id}
                id={`entri-${e.id}`}
                tabIndex={-1}
                className="rounded-lg border border-border p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{e.pengirim.nama}</span>
                  <time dateTime={e.createdAt.toISOString()}>{fmtWaktuWita(e.createdAt)}</time>
                </div>
                {e.isi !== null && (
                  <p className="whitespace-pre-wrap break-words text-sm">{e.isi}</p>
                )}
                {e.lampiran.length > 0 && (
                  <ul className="mt-2 space-y-1" aria-label="Lampiran">
                    {e.lampiran.map((l) => (
                      <li key={l.id} className="flex items-center gap-2 text-sm">
                        <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        {/* Unduhan API biasa: bukan navigasi in-app, jadi tidak lewat ds-link. */}
                        <a
                          href={`/api/v1/layanan/tiket/${tiket.id}/lampiran/${l.id}`}
                          download={l.namaTampil}
                          className="min-w-0 truncate font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {l.namaTampil}
                        </a>
                        <span className="shrink-0 text-xs text-muted-foreground">{fmtUkuran(l.ukuran)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ),
          )}
        </ol>
      </SectionCard>

      {terbuka ? (
        <>
          {transisi.length > 0 && <AksiStatus tiketId={tiket.id} transisi={transisi} />}
          {bolehMembalas && <BalasForm tiketId={tiket.id} />}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{TEKS_TIKET_DITUTUP}</p>
      )}
    </div>
  );
}
