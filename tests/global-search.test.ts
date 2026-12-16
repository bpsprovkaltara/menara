import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  ENTITY_LIMIT,
  buildEntityRequestUrl,
  filterNavTargets,
  shouldSearchEntities,
  toSearchTargets,
} from "../src/presentation/components/layout/global-search-config";
import type { NavItem } from "../src/presentation/components/layout/nav-config";

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", group: "ringkasan" },
  { href: "/pegawai", label: "Pegawai", icon: "pegawai", group: "kepegawaian" },
  { href: "/kenaikan-pangkat", label: "Kenaikan Pangkat", icon: "pak", group: "proses" },
];

describe("global search — target navigasi", () => {
  it("mengembalikan seluruh nav saat query kosong atau hanya spasi", () => {
    assert.equal(filterNavTargets(navItems, "").length, 3);
    assert.equal(filterNavTargets(navItems, "   ").length, 3);
  });

  it("mencocokkan sebagian label tanpa peduli huruf besar/kecil", () => {
    const hits = filterNavTargets(navItems, "PANG");

    assert.deepEqual(
      hits.map((t) => t.href),
      ["/kenaikan-pangkat"],
    );
    assert.equal(hits[0]?.label, "Kenaikan Pangkat");
  });

  it("mengembalikan daftar kosong bila tidak ada yang cocok", () => {
    assert.deepEqual(filterNavTargets(navItems, "zzz"), []);
  });

  it("meratakan anak navigasi bertingkat dan mencocokkan label anak maupun induknya", () => {
    const nested: NavItem[] = [
      {
        href: "/perencanaan",
        label: "Perencanaan",
        icon: "perencanaan",
        group: "proses",
        children: [
          { href: "/perencanaan", label: "Ringkasan" },
          { href: "/perencanaan/peta-jabatan", label: "Peta Jabatan" },
        ],
      },
    ];

    assert.deepEqual(filterNavTargets(nested, "peta"), [
      {
        id: "/perencanaan/peta-jabatan",
        href: "/perencanaan/peta-jabatan",
        label: "Peta Jabatan",
        hint: "Perencanaan",
      },
    ]);
    assert.equal(filterNavTargets(nested, "perencanaan").length, 2);
  });
});

describe("global search — gerbang role", () => {
  it("hanya role HR yang boleh memicu pencarian entitas", () => {
    assert.equal(shouldSearchEntities("SUPER_ADMIN"), true);
    assert.equal(shouldSearchEntities("ADMIN"), true);
    assert.equal(shouldSearchEntities("KEPALA"), false);
    assert.equal(shouldSearchEntities("PEGAWAI"), false);
    assert.equal(shouldSearchEntities(""), false);
  });
});

describe("global search — URL request entitas", () => {
  it("meng-encode query dan membatasi jumlah hasil", () => {
    assert.equal(
      buildEntityRequestUrl("/api/v1/pegawai", "budi & ani"),
      `/api/v1/pegawai?search=budi%20%26%20ani&limit=${ENTITY_LIMIT}`,
    );
  });
});

describe("global search — pemetaan hasil entitas", () => {
  it("menautkan pegawai ke halaman detail tanpa membocorkan NIP", () => {
    const targets = toSearchTargets("pegawai", [
      {
        id: "11111111-1111-1111-1111-111111111111",
        namaLengkap: "Budi Santoso",
        jabatan: "Statistisi Ahli Muda",
        nip: "198001012005011001",
      },
    ]);

    assert.equal(targets.length, 1);
    assert.equal(targets[0]?.href, "/pegawai/11111111-1111-1111-1111-111111111111");
    assert.equal(targets[0]?.label, "Budi Santoso");
    assert.equal(targets[0]?.hint, "Statistisi Ahli Muda");
    assert.ok(!JSON.stringify(targets).includes("198001012005011001"));
  });

  it("menautkan unit kerja ke anchor baris pada tabel penuh", () => {
    const targets = toSearchTargets("unit-kerja", [
      { id: "abc", name: "BPS Kabupaten Bulungan", code: "6501" },
    ]);

    assert.equal(targets[0]?.href, "/unit-kerja#unit-abc");
    assert.equal(targets[0]?.label, "BPS Kabupaten Bulungan");
    assert.equal(targets[0]?.hint, "6501");
  });

  it("menautkan formasi ke halaman detail (daftar dilebur ke Peta Jabatan)", () => {
    const targets = toSearchTargets("formasi", [
      { id: "f1", namaJabatan: "Pranata Komputer Ahli Pertama" },
    ]);

    assert.equal(targets[0]?.href, "/perencanaan/formasi/f1");
  });

  it("mengabaikan baris yang bentuknya tidak sesuai", () => {
    assert.deepEqual(toSearchTargets("pegawai", [null, {}, { id: 5 }]), []);
  });
});
