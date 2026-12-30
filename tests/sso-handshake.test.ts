/** Jabat tangan antar-tab lewat BroadcastChannel asli Bun; hanya `window` yang ditiru. */
import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { listenForSso, openSsoTab, reportSsoResult } from "@/presentation/lib/sso-handshake";
import {
  isPasswordEmergencyOnly,
  parseSsoError,
  sanitizeRequestId,
  SSO_CHANNEL_NAME,
} from "@/shared/config/accounts-sso";

const BroadcastChannelAsli = globalThis.BroadcastChannel;
const UrlParseAsli = URL.parse;
const RID = "rid-tab-a";
const tutup: (() => void)[] = [];
let jendela: { open: ReturnType<typeof mock>; location: { assign: ReturnType<typeof mock> } };

beforeEach(() => {
  const target = new EventTarget();
  jendela = Object.assign(target, {
    open: mock((): object | null => ({})),
    location: { assign: mock() },
    localStorage: {
      setItem: (key: string, newValue: string) =>
        target.dispatchEvent(Object.assign(new Event("storage"), { key, newValue })),
      removeItem() {},
    },
  });
  Object.assign(globalThis, { window: jendela });
});

afterEach(() => {
  for (const fn of tutup.splice(0)) fn();
  globalThis.BroadcastChannel = BroadcastChannelAsli;
  URL.parse = UrlParseAsli;
  Reflect.deleteProperty(globalThis, "window");
});

function tabMasuk(rid: string | null) {
  const on = { isMine: (id: string) => id === rid, success: mock(), error: mock() };
  tutup.push(listenForSso(on));
  return on;
}

function tabBaru(error: "no_access" | null = null) {
  const on = { ack: mock(), stillOpen: mock(), noAck: mock() };
  tutup.push(reportSsoResult({ requestId: RID, next: "/saya", error }, on));
  return on;
}

/** Penyimpanan diblokir, jadi hanya BroadcastChannel yang bekerja. */
const blokirPenyimpanan = () =>
  Object.defineProperty(jendela, "localStorage", {
    get() {
      throw new DOMException("ditolak", "SecurityError");
    },
  });

describe("konfigurasi SSO klien", () => {
  it("memvalidasi kebijakan kata sandi darurat", () => {
    expect(isPasswordEmergencyOnly(undefined)).toBe(false);
    expect(isPasswordEmergencyOnly("")).toBe(false);
    expect(isPasswordEmergencyOnly("true")).toBe(false);
    expect(isPasswordEmergencyOnly("emergency_only")).toBe(true);
    expect(() => isPasswordEmergencyOnly("emergency-only")).toThrow("ACCOUNTS_ALLOW_PASSWORD_LOGIN");
  });

  it("memilah kode galat dan requestId yang sah saja", () => {
    expect(parseSsoError("no_access")).toBe("no_access");
    expect(parseSsoError("sso_denied")).toBe("sso_denied");
    expect(parseSsoError("sso_unavailable")).toBe("sso_unavailable");
    expect(parseSsoError("toString")).toBeNull();
    expect(parseSsoError("lain")).toBeNull();

    expect(sanitizeRequestId("rid-tab-valid_01")).toBe("rid-tab-valid_01");
    expect(sanitizeRequestId("pendek")).toBeNull();
    expect(sanitizeRequestId("buruk<script>")).toBeNull();
    expect(sanitizeRequestId(12345678)).toBeNull();
  });
});

describe("membuka login", () => {
  it("memakai tab penuh baru dengan rid acak dan bekerja tanpa URL.parse", () => {
    Reflect.deleteProperty(URL, "parse");
    const rid = openSsoTab("/layanan/antrean?status=BARU");
    expect(rid).toMatch(/^[0-9a-f]{32}$/);
    expect(openSsoTab(null)).not.toBe(rid);
    // Tanpa argumen ketiga: fitur jendela akan mengubahnya menjadi popup.
    expect(jendela.open.mock.calls[0]).toEqual([
      `/auth/sso/start?mode=tab&rid=${rid}&next=%2Flayanan%2Fantrean%3Fstatus%3DBARU`,
      "_blank",
    ]);
    expect(jendela.location.assign).not.toHaveBeenCalled();
  });

  it("berpindah di tab yang sama bila tab baru diblokir", () => {
    jendela.open.mockReturnValue(null);
    expect(openSsoTab("/saya")).toBeNull();
    expect(jendela.location.assign).toHaveBeenCalledWith("/auth/sso/start?mode=redirect&next=%2Fsaya");
  });
});

for (const [jalur, siapkan] of [
  ["BroadcastChannel", blokirPenyimpanan],
  ["localStorage", () => Reflect.set(globalThis, "BroadcastChannel", undefined)],
  ["keduanya sekaligus", () => {}],
] as const) {
  describe(`jabat tangan lewat ${jalur}`, () => {
    beforeEach(() => void siapkan());

    it("keberhasilan diterima semua tab masuk dan tab baru menutup diri tanpa tab pembuka memanggil close", async () => {
      const tabWindow = { close: mock() };
      jendela.open.mockReturnValue(tabWindow);
      const rid = openSsoTab("/saya")!;
      const pemulai = tabMasuk(rid);
      const lain = tabMasuk(null);
      const baru = { ack: mock(), stillOpen: mock(), noAck: mock() };
      tutup.push(reportSsoResult({ requestId: rid, next: "/saya", error: null }, baru));
      await Bun.sleep(50);
      expect(pemulai.success).toHaveBeenCalledTimes(1);
      expect(lain.success).toHaveBeenCalledTimes(1);
      expect(baru.ack).toHaveBeenCalledTimes(1);
      expect(baru.noAck).not.toHaveBeenCalled();
      expect(tabWindow.close).not.toHaveBeenCalled();
    });

    it("galat hanya diterima tab yang memulainya", async () => {
      const pemulai = tabMasuk(RID);
      const lain = tabMasuk("rid-tab-b");
      const baru = tabBaru("no_access");
      await Bun.sleep(50);
      expect(pemulai.error).toHaveBeenCalledWith("no_access");
      expect(lain.error).not.toHaveBeenCalled();
      expect(baru.ack).toHaveBeenCalledTimes(1);
    });
  });
}

describe("tab baru", () => {
  it("melanjutkan sendiri setelah 1 detik bila tidak ada balasan yang cocok", async () => {
    const lain = tabMasuk("rid-tab-b");
    const penyusup = new BroadcastChannel(SSO_CHANNEL_NAME);
    tutup.push(() => penyusup.close());
    const baru = tabBaru("no_access");
    penyusup.postMessage({ type: "sso:ack", requestId: "rid-tab-b" });
    await Bun.sleep(800);
    expect(baru.noAck).not.toHaveBeenCalled();
    await Bun.sleep(300);
    expect(baru.noAck).toHaveBeenCalledTimes(1);
    expect(baru.ack).not.toHaveBeenCalled();
    expect(lain.error).not.toHaveBeenCalled();
  });

  it("memberi tahu bila peramban menahan penutupan, tanpa membuka aplikasi kembar", async () => {
    tabMasuk(RID);
    const baru = tabBaru();
    await Bun.sleep(1200);
    expect(baru.stillOpen).toHaveBeenCalledTimes(1);
    expect(baru.noAck).not.toHaveBeenCalled();
  });

  it("laporan kedua dari mount ganda tetap dibalas", async () => {
    tabMasuk(RID);
    const batal = { ack: mock(), stillOpen: mock(), noAck: mock() };
    reportSsoResult({ requestId: RID, next: "/", error: null }, batal)();
    const baru = tabBaru();
    await Bun.sleep(50);
    expect(baru.ack).toHaveBeenCalledTimes(1);
  });
});

it("pesan asing di channel diabaikan", async () => {
  const masuk = tabMasuk(RID);
  const penyusup = new BroadcastChannel(SSO_CHANNEL_NAME);
  tutup.push(() => penyusup.close());
  for (const pesan of [null, "sso:done", { type: "sso:done", ok: true }, { type: "lain", requestId: RID, ok: true }]) {
    penyusup.postMessage(pesan);
  }
  await Bun.sleep(50);
  expect(masuk.success).not.toHaveBeenCalled();
  expect(masuk.error).not.toHaveBeenCalled();
});
