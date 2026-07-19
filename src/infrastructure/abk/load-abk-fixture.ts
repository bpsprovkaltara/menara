import { readFileSync } from "node:fs";
import type {
  AbkEmployeeRosterRow,
  AbkNameOverride,
} from "@/core/use-cases/abk/import-match-employees";
import { matchAbkEmployees } from "@/core/use-cases/abk/import-match-employees";
import type { MatchedAbkWorkbook } from "@/core/use-cases/abk/import-types";
import { parseAbkWorkbookFile } from "./parse-abk-workbook";

function loadJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

export interface AbkFixturePaths {
  workbook: string;
  roster: string;
  overrides: string;
}

export function loadAbkFixture(paths: AbkFixturePaths): MatchedAbkWorkbook {
  return matchAbkEmployees(
    parseAbkWorkbookFile(paths.workbook),
    loadJson<AbkEmployeeRosterRow[]>(paths.roster),
    loadJson<AbkNameOverride[]>(paths.overrides)
  );
}

