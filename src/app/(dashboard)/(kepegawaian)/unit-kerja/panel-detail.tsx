"use client";

import Link from "next/link";
import { AlertTriangle, Building2, ExternalLink, User } from "lucide-react";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import type {
  PohonNode,
  PohonUnitKerjaResult,
} from "@/core/use-cases/unit-kerja/PohonUnitKerja";

/** Panel detail node terpilih pada halaman Unit Kerja (daftar maupun bagan). */
export type UnitTanpaData = PohonUnitKerjaResult["unitTanpaData"][number];

export type Terpilih = { node: PohonNode } | { unit: UnitTanpaData };

/**
 * Sebab seorang pegawai belum terpetakan. Ditulis dari sudut pandang apa yang
 * harus dikerjakan operator, dan jujur soal apa yang sebenarnya belum ada:
 * baris penugasannya, bukan jabatannya.
 */
const KETERANGAN_ALASAN: Record<string, string> = {
  ADA_KURSI_KOSONG:
    "Ada formasi yang cocok di satker ini dan masih kosong — tinggal dibuatkan penugasannya lewat Peta Jabatan.",
  TANPA_KURSI_KOSONG:
    "Formasi yang cocok di satker ini sudah terisi semua, atau belum ada sama sekali. Butuh formasi baru, bukan penempatan.",
  JABATAN_TIDAK_DIKENAL:
    "Teks jabatan pegawai ini belum tertaut ke katalog jabatan — biasanya karena isinya keterangan umum seperti \"Staf\". Jabatan sebenarnya perlu ditetapkan lebih dulu.",
};

const KETERANGAN_LUAR_FORMASI: Record<string, string> = {
  "Belum terpetakan":
    "Pegawai aktif yang belum punya baris penugasan ke formasi mana pun di satker ini. Jabatannya bisa saja sudah tercatat — yang belum ada adalah penugasannya.",
  Konflik:
    "Penugasan pegawai ini bertabrakan dengan formasi satker lain; sumber konflik tercantum di Peta Jabatan.",
  "Tugas belajar":
    "Pegawai sedang tugas belajar sehingga tidak ditempatkan pada formasi.",
  "Status tidak lengkap":
    "Data kepegawaian belum lengkap sehingga belum bisa dipetakan.",
};

export function PilihBaris({
  aktif,
  children,
  onClick,
}: {
  aktif: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={`w-full rounded-md px-2.5 py-2 text-left text-sm transition-colors duration-fast ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary ${
        aktif
          ? "bg-brand-primary/10 text-content-primary"
          : "text-content-secondary hover:bg-muted/60 hover:text-content-primary"
      }`}
    >
      {children}
    </button>
  );
}

export function PanelDetail({
  terpilih,
  satkerMeta,
  onPilih,
}: {
  terpilih: Terpilih | null;
  satkerMeta: PohonUnitKerjaResult["satkerMeta"];
  onPilih: (node: PohonNode) => void;
}) {
  if (!terpilih) {
    return (
      <p className="text-sm text-muted-foreground">
        Pilih node pada daftar untuk melihat detail.
      </p>
    );
  }

  if ("unit" in terpilih) {
    const unit = terpilih.unit;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden />
          <h3 className="text-sm font-semibold text-content-primary">
            {unit.name}
          </h3>
        </div>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Kode</dt>
            <dd className="text-content-primary">{unit.code}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Level</dt>
            <dd className="text-content-primary">{unit.level}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">
          Unit ini tidak punya pegawai aktif maupun kode BPS sehingga tidak
          muncul pada bagan organisasi.
        </p>
      </div>
    );
  }

  const node = terpilih.node;

  if (node.kind === "SATKER") {
    const unitKerjaId = node.id.slice("satker:".length);
    const meta = satkerMeta[unitKerjaId];
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden />
          <h3 className="text-sm font-semibold text-content-primary">
            {node.label}
          </h3>
        </div>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Kode satker</dt>
            <dd className="text-content-primary">{node.keterangan ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jumlah pegawai</dt>
            <dd className="text-content-primary">{node.jumlahPegawai}</dd>
          </div>
        </dl>
        <dl className="space-y-1 border-t border-border pt-3 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Kepala satker</dt>
            <dd className="text-content-primary">
              {meta?.kepalaNama ? (
                <span>{meta.kepalaNama}</span>
              ) : (
                <StatusBadge variant="outline">Belum ditetapkan</StatusBadge>
              )}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jabatan kepala</dt>
            <dd className="text-content-primary">{meta?.namaSlot ?? "—"}</dd>
          </div>
        </dl>
        {meta?.drift && (
          <p className="flex items-start gap-1.5 text-xs text-content-secondary">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />
            <span>
              Kepala tercatat bukan pengisi jabatan kepala saat ini.
            </span>
          </p>
        )}
        <div className="flex flex-col gap-1 border-t border-border pt-3 text-sm">
          <Link
            href="/perencanaan/peta-jabatan"
            className="inline-flex items-center gap-1 text-brand-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            Kelola penetapan kepala di Peta Jabatan
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
          {meta && (
            <Link
              href={`/unit-kerja/${meta.unitKerjaId}`}
              className="inline-flex items-center gap-1 text-brand-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
            >
              Buka profil unit kerja
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (node.kind === "PITA") {
    return (
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-content-primary">
          {node.label}
        </h3>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jumlah formasi</dt>
            <dd className="text-content-primary">{node.anak.length}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jumlah pegawai</dt>
            <dd className="text-content-primary">{node.jumlahPegawai}</dd>
          </div>
        </dl>
      </div>
    );
  }

  if (node.kind === "FORMASI") {
    return (
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-content-primary">
          {node.label}
        </h3>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Pengisian</dt>
            <dd className="text-content-primary">{node.keterangan}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jumlah pegawai</dt>
            <dd className="text-content-primary">{node.jumlahPegawai}</dd>
          </div>
        </dl>
        {node.anak.length > 0 && (
          <div className="space-y-1 border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground">Pengisi</p>
            <ul className="space-y-1">
              {node.anak.map((anak) => (
                <li key={anak.id}>
                  <PilihBaris
                    aktif={false}
                    onClick={() => onPilih(anak)}
                  >
                    <span className="font-medium">{anak.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {anak.keterangan}
                    </span>
                  </PilihBaris>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  if (node.kind === "PEGAWAI") {
    const pegawaiId = node.id.split(":").at(-1) ?? "";
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-muted-foreground" aria-hidden />
          <h3 className="text-sm font-semibold text-content-primary">
            {node.label}
          </h3>
        </div>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jabatan</dt>
            <dd className="text-content-primary">{node.keterangan ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">NIP</dt>
            <dd className="font-mono text-content-primary">{node.nip ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Status pemetaan</dt>
            <dd>
              {node.statusPemetaan ? (
                <StatusBadge variant="outline">
                  {node.statusPemetaan.replaceAll("_", " ").toLowerCase()}
                </StatusBadge>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>
        {node.alasanBelumTerpetakan &&
          KETERANGAN_ALASAN[node.alasanBelumTerpetakan] && (
            <p className="rounded-lg bg-surface-sunken p-3 text-sm text-content-secondary">
              {KETERANGAN_ALASAN[node.alasanBelumTerpetakan]}
            </p>
          )}
        {node.alasanBelumTerpetakan === "ADA_KURSI_KOSONG" && (
          <Link
            href="/perencanaan/peta-jabatan"
            className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            Buka Peta Jabatan untuk menempatkan
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
        <Link
          href={`/pegawai/${pegawaiId}`}
          className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
        >
          Buka detail pegawai
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-content-primary">
        {node.label}
      </h3>
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Jumlah pegawai</dt>
          <dd className="text-content-primary">{node.jumlahPegawai}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">
        {KETERANGAN_LUAR_FORMASI[node.label] ??
          "Pegawai berada di luar formasi jabatan."}
      </p>
      {node.anak.length > 0 && (
        <ul className="space-y-1 border-t border-border pt-3">
          {node.anak.map((anak) => (
            <li key={anak.id}>
              <PilihBaris aktif={false} onClick={() => onPilih(anak)}>
                <span className="font-medium">{anak.label}</span>
                <span className="block text-xs text-muted-foreground">
                  {anak.keterangan}
                </span>
              </PilihBaris>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
