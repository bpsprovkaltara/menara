import { notFound } from "next/navigation";
import { MessagesSquare, Paperclip } from "lucide-react";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveGetTiketUseCase } from "@/application/composition/layanan";
import { NotFoundError } from "@/core/errors/domain-error";
import { isErr } from "@/shared-kernel/result";
import { DetailHero } from "@/presentation/components/app/detail-hero";
import { AppLinkButton } from "@/presentation/lib/ds-link";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import {
  TEKS_GERBANG_KOSONG,
  TEKS_TIKET_DITUTUP,
  fmtUkuran,
  fmtWaktuWita,
  kodePendek,
  labelJenisTiket,
  labelMenunggu,
  statusTiketLabel,
  statusTiketVariant,
} from "@/shared/constants/layanan";
import { AksiStatus } from "./aksi-status";
import { BalasForm } from "./balas-form";
import { BukaPermintaan } from "./buka-permintaan";
import { TandaiDibaca } from "./tandai-dibaca";

type Params = { params: Promise<{ id: string }> };

export default async function DetailTiketPage({ params }: Params) {
  const session = await requirePageRole(Object.values(AppRole));
  const { id } = await params;
  const hasil = await resolveGetTiketUseCase().execute({ userId: session.user.id, tiketId: id });
  if (isErr(hasil) && hasil.error instanceof NotFoundError) notFound();
  const { tiket, utas, peranSaya, bolehMembalas, transisi, gerbangKosong, bolehBukaPermintaan, tautan } =
    unwrap(hasil);
  const tertaut = [
    ...(tautan.asal ? [{ ...tautan.asal, peran: "Konsultasi asal" }] : []),
    ...tautan.turunan.map((t) => ({ ...t, peran: "Permintaan dari konsultasi ini" })),
  ];
  const terbuka = tiket.status === "TERBUKA";

  return (
    <div className="space-y-6">
      {/* Judul baru masuk breadcrumb setelah otorisasi lolos. */}
      <SetBreadcrumbLabel label={tiket.judul} />
      <TandaiDibaca tiketId={tiket.id} />

      <DetailHero
        title={tiket.judul}
        subtitle={`${kodePendek(tiket.id)} · ${labelJenisTiket(tiket)}${tiket.jalur === "PROVINSI" ? " · dikirim ke provinsi" : ""}`}
        icon={<MessagesSquare className="h-6 w-6" aria-hidden />}
        actions={
          terbuka && transisi.length > 0 ? <AksiStatus tiketId={tiket.id} transisi={transisi} /> : undefined
        }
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

      {tertaut.length > 0 && (
        <SectionCard title="Tiket tertaut">
          <ul className="space-y-2">
            {tertaut.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted-foreground">{t.peran}:</span>
                <AppLinkButton href={`/layanan/${t.id}`} variant="link" className="h-auto p-0">
                  {kodePendek(t.id)} {t.judul}
                </AppLinkButton>
                <StatusBadge variant={statusTiketVariant(t.status)}>{statusTiketLabel(t.status)}</StatusBadge>
              </li>
            ))}
          </ul>
        </SectionCard>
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
                {/* Catatan status (R2: di mana perubahan dilakukan / ke siapa diteruskan). */}
                {e.isi !== null && (
                  <p className="mx-auto mt-1 max-w-prose whitespace-pre-wrap break-words text-sm text-foreground">
                    {e.isi}
                  </p>
                )}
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
          {bolehBukaPermintaan && <BukaPermintaan tiketId={tiket.id} judulAsal={tiket.judul} />}
          {bolehMembalas && <BalasForm tiketId={tiket.id} />}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{TEKS_TIKET_DITUTUP}</p>
      )}
    </div>
  );
}
