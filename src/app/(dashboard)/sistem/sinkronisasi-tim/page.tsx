import { requirePageRole } from "@/shared/lib/authz";
import { WRITE_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveBacaStatusSinkronTimUseCase } from "@/application/composition/kinara-tim-sync";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { SinkronkanButton } from "./sinkronkan-button";

const waktuId = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Makassar" });
const STATUS_TEKS = { IDLE: "Belum pernah berjalan", RUNNING: "Sedang berjalan", SUCCESS: "Berhasil", FAILED: "Gagal" } as const;

export default async function SinkronisasiTimPage() {
  await requirePageRole(WRITE_ROLES);
  const s = unwrap(await resolveBacaStatusSinkronTimUseCase().execute());
  const waktu = (d: Date | null) => (d ? `${waktuId.format(d)} WITA` : "Belum ada");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sinkronisasi Tim dari Kinara"
        description="Keanggotaan tim kerja dikelola di Kinara. Menara hanya menyimpan salinan baca untuk riwayat tim pegawai."
      />

      {!s.dikonfigurasi ? (
        <Alert variant="warning">
          <AlertDescription>
            Sinkronisasi belum dikonfigurasi. Isi KINARA_BASE_URL dan KINARA_SYNC_API_KEY di environment aplikasi.
          </AlertDescription>
        </Alert>
      ) : null}

      <SectionCard title="Status">
        <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          <div><dt className="text-sm text-muted-foreground">Status terakhir</dt><dd className="font-medium">{STATUS_TEKS[s.status]}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Berhasil terakhir</dt><dd className="font-medium">{waktu(s.lastSuccessAt)}</dd></div>
          <div>
            <dt className="text-sm text-muted-foreground">Gagal terakhir</dt>
            <dd className="font-medium">
              {waktu(s.lastFailureAt)}
              {s.lastFailureMessage ? <span className="block text-sm font-normal text-muted-foreground">{s.lastFailureMessage}</span> : null}
            </dd>
          </div>
          <div><dt className="text-sm text-muted-foreground">Jumlah keanggotaan tersalin</dt><dd className="font-medium">{s.totalBaris}</dd></div>
          <div>
            <dt className="text-sm text-muted-foreground">Belum cocok dengan pegawai</dt>
            <dd className="font-medium">{s.belumCocok}</dd>
          </div>
          {s.summary ? (
            <div>
              <dt className="text-sm text-muted-foreground">Ringkasan terakhir</dt>
              <dd className="font-medium">{s.summary.halaman} halaman, {s.summary.baris} baris, {s.summary.dihapus} dihapus</dd>
            </div>
          ) : null}
        </dl>
      </SectionCard>

      <SectionCard title="Sinkronisasi manual">
        <SinkronkanButton disabled={!s.dikonfigurasi} />
      </SectionCard>
    </div>
  );
}
