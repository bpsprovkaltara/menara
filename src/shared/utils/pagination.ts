export type SearchParamValue = string | string[] | undefined;
export type SearchParamsRecord = Record<string, SearchParamValue>;

export const DEFAULT_PAGE_SIZE = 20;

export function parsePageParam(value: SearchParamValue): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number(raw);

  return Number.isInteger(page) && page > 0 ? page : 1;
}

export function getTotalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function getPageSkip(page: number, pageSize: number): number {
  return (Math.max(1, page) - 1) * pageSize;
}

export function getPageSlice<T>(
  rows: readonly T[],
  page: number,
  pageSize: number
): T[] {
  const start = getPageSkip(page, pageSize);
  return rows.slice(start, start + pageSize);
}

export function buildPageHref(
  pathname: string,
  searchParams: SearchParamsRecord,
  pageParam: string,
  targetPage: number
): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    if (key === pageParam || value == null || value === "") continue;

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item) params.append(key, item);
      }
      continue;
    }

    params.set(key, value);
  }

  params.set(pageParam, String(Math.max(1, targetPage)));
  const query = params.toString();

  return query ? `${pathname}?${query}` : pathname;
}
