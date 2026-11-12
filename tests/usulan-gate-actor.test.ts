/**
 * Unit test: validateUsulanTransitionActor — siapa boleh transisi status apa.
 * Pure function — no I/O.
 */

import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { AppRole } from "../src/generated/prisma/client";
import {
  validateUsulanTransitionActor,
  allowedTransisiUsulan,
} from "../src/shared/lib/usulan-gate";

describe("validateUsulanTransitionActor", () => {
  it("DRAFT->SIAP_VERIFIKASI: ADMIN lolos, KEPALA ditolak", () => {
    assert.equal(
      validateUsulanTransitionActor("DRAFT", "SIAP_VERIFIKASI", AppRole.ADMIN),
      null
    );
    assert.ok(
      validateUsulanTransitionActor("DRAFT", "SIAP_VERIFIKASI", AppRole.KEPALA)
    );
  });

  it("SIAP_VERIFIKASI->SIAP_USUL: KEPALA saja — ADMIN ditolak", () => {
    assert.equal(
      validateUsulanTransitionActor("SIAP_VERIFIKASI", "SIAP_USUL", AppRole.KEPALA),
      null
    );
    assert.ok(
      validateUsulanTransitionActor("SIAP_VERIFIKASI", "SIAP_USUL", AppRole.ADMIN)
    );
  });

  it("SIAP_VERIFIKASI->DITOLAK dan SIAP_USUL->DITOLAK: KEPALA", () => {
    assert.equal(
      validateUsulanTransitionActor("SIAP_VERIFIKASI", "DITOLAK", AppRole.KEPALA),
      null
    );
    assert.equal(
      validateUsulanTransitionActor("SIAP_USUL", "DITOLAK", AppRole.KEPALA),
      null
    );
    assert.ok(
      validateUsulanTransitionActor("SIAP_USUL", "DITOLAK", AppRole.ADMIN)
    );
  });

  it("SIAP_USUL->DIUSULKAN: ADMIN/SUPER_ADMIN — KEPALA ditolak", () => {
    assert.equal(
      validateUsulanTransitionActor("SIAP_USUL", "DIUSULKAN", AppRole.ADMIN),
      null
    );
    assert.ok(
      validateUsulanTransitionActor("SIAP_USUL", "DIUSULKAN", AppRole.KEPALA)
    );
  });

  it("SUPER_ADMIN lolos semua transisi", () => {
    assert.equal(
      validateUsulanTransitionActor("DRAFT", "SIAP_VERIFIKASI", AppRole.SUPER_ADMIN),
      null
    );
    assert.equal(
      validateUsulanTransitionActor("SIAP_VERIFIKASI", "SIAP_USUL", AppRole.SUPER_ADMIN),
      null
    );
    assert.equal(
      validateUsulanTransitionActor("SIAP_USUL", "DIUSULKAN", AppRole.SUPER_ADMIN),
      null
    );
    assert.equal(
      validateUsulanTransitionActor("SIAP_VERIFIKASI", "DITOLAK", AppRole.SUPER_ADMIN),
      null
    );
  });

  it("PEGAWAI selalu ditolak", () => {
    assert.ok(
      validateUsulanTransitionActor("DRAFT", "SIAP_VERIFIKASI", AppRole.PEGAWAI)
    );
    assert.ok(
      validateUsulanTransitionActor("SIAP_VERIFIKASI", "SIAP_USUL", AppRole.PEGAWAI)
    );
  });
});

describe("allowedTransisiUsulan — opsi yang ditawarkan server", () => {
  it("DIUSULKAN terminal: ADMIN tanpa opsi (regresi tombol selalu-409)", () => {
    assert.deepEqual(allowedTransisiUsulan("DIUSULKAN", AppRole.ADMIN), []);
  });

  it("SIAP_USUL (ADMIN): hanya SIAP_VERIFIKASI dan DIUSULKAN", () => {
    assert.deepEqual(allowedTransisiUsulan("SIAP_USUL", AppRole.ADMIN), [
      "SIAP_VERIFIKASI",
      "DIUSULKAN",
    ]);
  });

  it("SIAP_VERIFIKASI (KEPALA): SIAP_USUL dan DITOLAK — memperbaiki opsi hilang", () => {
    assert.deepEqual(allowedTransisiUsulan("SIAP_VERIFIKASI", AppRole.KEPALA), [
      "SIAP_USUL",
      "DITOLAK",
    ]);
  });

  it("SIAP_VERIFIKASI (ADMIN): hanya DRAFT — gerak persetujuan milik KEPALA", () => {
    assert.deepEqual(allowedTransisiUsulan("SIAP_VERIFIKASI", AppRole.ADMIN), [
      "DRAFT",
    ]);
  });

  it("DRAFT (KEPALA): tanpa opsi — gerak admin", () => {
    assert.deepEqual(allowedTransisiUsulan("DRAFT", AppRole.KEPALA), []);
  });

  it("SUPER_ADMIN: semua transisi non-self sesuai urutan deklarasi matriks", () => {
    assert.deepEqual(allowedTransisiUsulan("DRAFT", AppRole.SUPER_ADMIN), [
      "SIAP_VERIFIKASI",
      "DITOLAK",
    ]);
  });
});
