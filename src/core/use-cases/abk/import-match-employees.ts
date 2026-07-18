import type {
  AbkMatchStatus,
  AbkSatkerConflict,
  AbkSheetCode,
  MatchedAbkDefinitif,
  MatchedAbkWorkbook,
  ParsedAbkDefinitif,
  ParsedAbkSatker,
  ParsedAbkWorkbook,
} from "./import-types";

export interface AbkEmployeeRosterRow {
  nip: string;
  nama: string | null;
  wilayah: string | null;
}

export interface AbkNameOverride {
  kodeBps: AbkSheetCode;
  namaSumber: string;
  nip: string;
  alasan: string;
}

const WILAYAH_TO_KODE_BPS = new Map<string, AbkSheetCode>([
  ["Prov. Kalimantan Utara", "6500"],
  ["Kab. Malinau", "6501"],
  ["Kab. Bulungan", "6502"],
  ["Kab. Tana Tidung", "6503"],
  ["Kab. Nunukan", "6504"],
  ["Kota Tarakan", "6571"],
]);

export function normalizeAbkPersonName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s*\(CPNS\)\s*/gi, "")
    .split(",")[0]
    .replace(/^Dr\.?\s+/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function overrideKey(kodeBps: AbkSheetCode, namaSumber: string): string {
  return `${kodeBps}:${namaSumber}`;
}

function matchName(
  kodeBps: AbkSheetCode,
  namaJabatanSumber: string,
  source: ParsedAbkDefinitif,
  roster: AbkEmployeeRosterRow[],
  overrideByKey: Map<string, AbkNameOverride>,
  rosterByNip: Map<string, AbkEmployeeRosterRow>
): { definitif: MatchedAbkDefinitif; conflict?: AbkSatkerConflict } {
  const override = overrideByKey.get(overrideKey(kodeBps, source.namaSumber));
  if (override) {
    const employee = rosterByNip.get(override.nip);
    if (!employee) {
      throw new Error(
        `Override ${kodeBps}/${source.namaSumber} merujuk NIP yang tidak ada: ${override.nip}.`
      );
    }
    const employeeKodeBps = WILAYAH_TO_KODE_BPS.get(employee.wilayah ?? "");
    if (employeeKodeBps !== kodeBps) {
      throw new Error(
        `Override ${kodeBps}/${source.namaSumber} tidak berada pada satker yang sama.`
      );
    }
    return {
      definitif: {
        ...source,
        matchStatus: "OVERRIDE",
        nip: override.nip,
      },
    };
  }

  const normalized = normalizeAbkPersonName(source.namaSumber);
  const exact = roster.filter(
    (employee) =>
      employee.nama && normalizeAbkPersonName(employee.nama) === normalized
  );
  const sameSatker = exact.filter(
    (employee) => WILAYAH_TO_KODE_BPS.get(employee.wilayah ?? "") === kodeBps
  );

  if (sameSatker.length === 1) {
    return {
      definitif: {
        ...source,
        matchStatus: "EXACT",
        nip: sameSatker[0].nip,
      },
    };
  }
  if (sameSatker.length > 1) {
    return { definitif: { ...source, matchStatus: "UNMATCHED" } };
  }

  if (exact.length === 1) {
    const employeeKodeBps = WILAYAH_TO_KODE_BPS.get(exact[0].wilayah ?? "");
    if (employeeKodeBps) {
      return {
        definitif: {
          ...source,
          matchStatus: "SATKER_CONFLICT",
          nip: exact[0].nip,
        },
        conflict: {
          kodeBpsSumber: kodeBps,
          sourceRow: source.sourceRow,
          namaSumber: source.namaSumber,
          namaJabatanSumber,
          nip: exact[0].nip,
          kodeBpsPegawai: employeeKodeBps,
        },
      };
    }
  }

  return { definitif: { ...source, matchStatus: "UNMATCHED" } };
}

function addStatus(
  stats: MatchedAbkWorkbook["stats"],
  status: AbkMatchStatus
): MatchedAbkWorkbook["stats"] {
  const key =
    status === "EXACT"
      ? "exact"
      : status === "OVERRIDE"
        ? "override"
        : status === "SATKER_CONFLICT"
          ? "satkerConflict"
          : "unmatched";
  return { ...stats, [key]: stats[key] + 1 };
}

export function matchAbkEmployees(
  parsed: ParsedAbkWorkbook,
  roster: AbkEmployeeRosterRow[],
  overrides: AbkNameOverride[]
): MatchedAbkWorkbook {
  const overrideByKey = new Map(
    overrides.map((row) => [overrideKey(row.kodeBps, row.namaSumber), row])
  );
  if (overrideByKey.size !== overrides.length) {
    throw new Error("Terdapat override nama ABK yang duplikat.");
  }
  const rosterByNip = new Map(roster.map((row) => [row.nip, row]));
  if (rosterByNip.size !== roster.length) {
    throw new Error("Roster pegawai mengandung NIP duplikat.");
  }
  const sourceKeys = new Set(
    parsed.satker.flatMap((satker) =>
      [...satker.jabatan, ...satker.diLuarFormasi].flatMap((position) =>
        position.definitif.map((person) =>
          overrideKey(satker.kodeBps, person.namaSumber)
        )
      )
    )
  );
  const unusedOverrides = [...overrideByKey.keys()].filter(
    (key) => !sourceKeys.has(key)
  );
  if (unusedOverrides.length > 0) {
    throw new Error(`Override nama ABK tidak terpakai: ${unusedOverrides.join(", ")}.`);
  }

  const conflicts: AbkSatkerConflict[] = [];
  let stats: MatchedAbkWorkbook["stats"] = {
    exact: 0,
    override: 0,
    satkerConflict: 0,
    unmatched: 0,
  };

  const matchDefinitif = (
    kodeBps: AbkSheetCode,
    namaJabatanSumber: string,
    rows: ParsedAbkDefinitif[]
  ): MatchedAbkDefinitif[] =>
    rows.map((row) => {
      const match = matchName(
        kodeBps,
        namaJabatanSumber,
        row,
        roster,
        overrideByKey,
        rosterByNip
      );
      stats = addStatus(stats, match.definitif.matchStatus);
      if (match.conflict) conflicts.push(match.conflict);
      return match.definitif;
    });

  const satker: ParsedAbkSatker<MatchedAbkDefinitif>[] = parsed.satker.map(
    (row) => ({
      kodeBps: row.kodeBps,
      jabatan: row.jabatan.map((position) => ({
        ...position,
        definitif: matchDefinitif(
          row.kodeBps,
          position.nama,
          position.definitif
        ),
      })),
      diLuarFormasi: row.diLuarFormasi.map((position) => ({
        ...position,
        definitif: matchDefinitif(
          row.kodeBps,
          position.jenis,
          position.definitif
        ),
      })),
    })
  );

  return { source: parsed.source, satker, conflicts, stats };
}
