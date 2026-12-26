import { WorkbookImportDialog } from "@/presentation/components/import/workbook-import-dialog";
import { PerencanaanTabs, TAB_REFERENSI_ABK } from "./tab-perencanaan";

/** Dialog impor ABK — dipakai di Referensi ABK dan empty state Kondisi Formasi. */
export function ImportAbkDialog() {
  return (
    <WorkbookImportDialog
      kind="ABK"
      title="Import ABK"
      description="Upload workbook ABK Kepka 182 untuk preview perubahan formasi, kebutuhan, dan penugasan sebelum diterapkan."
      previewEndpoint="/api/v1/import/abk/preview"
      applyEndpoint="/api/v1/import/abk/apply"
    />
  );
}

/**
 * Kepala halaman Sistem › Referensi ABK: tab katalog/pemetaan nama dan tombol
 * Import ABK. Halaman persiapan data ini sengaja di luar menu Perencanaan
 * supaya menu kerja harian tetap tiga.
 */
export function ReferensiAbkHeader({ pathname }: { pathname: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PerencanaanTabs
        tabs={TAB_REFERENSI_ABK}
        pathname={pathname}
        label="Referensi ABK"
      />
      <ImportAbkDialog />
    </div>
  );
}
