/**
 * Unit test: validateUsulanTransitionActor — siapa boleh transisi status apa.
 * Pure function — no I/O.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { AppRole } from "../src/generated/prisma/client";
import { validateUsulanTransitionActor } from "../src/shared/lib/usulan-gate";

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
