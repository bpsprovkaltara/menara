const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

type RequestOptions = Omit<RequestInit, "method" | "body"> & {
  params?: Record<string, string | number | boolean | undefined>;
};

function buildUrl(path: string, params?: Record<string, string | number | boolean | undefined>): string {
  const url = new URL(`${BASE_URL}${path}`, typeof window !== "undefined" ? window.location.origin : "http://localhost:3001");
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(error.error ?? "Request failed");
  }
  return res.json() as Promise<T>;
}

export async function apiGet<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { params, ...rest } = options;
  const res = await fetch(buildUrl(path, params), {
    ...rest,
    method: "GET",
    headers: { "Content-Type": "application/json", ...rest.headers },
  });
  return handleResponse<T>(res);
}

export async function apiPost<T>(path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
  const { params, ...rest } = options;
  const res = await fetch(buildUrl(path, params), {
    ...rest,
    method: "POST",
    headers: { "Content-Type": "application/json", ...rest.headers },
    body: JSON.stringify(body),
  });
  return handleResponse<T>(res);
}

export async function apiPatch<T>(path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
  const { params, ...rest } = options;
  const res = await fetch(buildUrl(path, params), {
    ...rest,
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...rest.headers },
    body: JSON.stringify(body),
  });
  return handleResponse<T>(res);
}

export async function apiDelete<T = void>(path: string, options: RequestOptions = {}): Promise<T> {
  const { params, ...rest } = options;
  const res = await fetch(buildUrl(path, params), {
    ...rest,
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...rest.headers },
  });
  return handleResponse<T>(res);
}
