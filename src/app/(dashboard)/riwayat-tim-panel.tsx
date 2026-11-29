import { Suspense } from "react";
import { resolveBacaRiwayatTimPegawaiUseCase } from "@/application/composition/riwayat-tim";
import type { PenampilRiwayatTim } from "@/core/use-cases/tim-sync/BacaRiwayatTimPegawai";
import { isErr } from "@/shared-kernel/result";
import { RiwayatTimView, type RiwayatTimTampilan } from "@/presentation/components/app/riwayat-tim-view";

interface Props {
  penampil: PenampilRiwayatTim;
  pegawaiId: string;
  unitKerjaId: string | null;
}

/** Panel riwayat tim: hak lihat dan catatan diputuskan di server; klien hanya menerima baris yang lolos. */
export function RiwayatTimPanel(props: Props) {
  return (
    <Suspense fallback={<RiwayatTimView keadaan="memuat" />}>
      <PanelData {...props} />
    </Suspense>
  );
}

export async function PanelData(props: Props) {
  let tampilan: RiwayatTimTampilan;
  try {
    const hasil = await resolveBacaRiwayatTimPegawaiUseCase().execute(props);
    tampilan = isErr(hasil) ? { keadaan: "galat" } : { keadaan: "ok", ...hasil.value };
  } catch {
    // Tanpa pesan teknis ke klien; halaman profil tetap tampil.
    tampilan = { keadaan: "galat" };
  }
  return <RiwayatTimView {...tampilan} />;
}
