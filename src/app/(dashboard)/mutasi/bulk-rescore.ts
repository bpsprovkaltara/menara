export interface RescoreResult {
  periode: string;
  diproses: number;
  gagal: { pegawaiId: string; pesan: string }[];
}

type RescoreOutcome =
  | { success: true; data: RescoreResult }
  | { success: false; error: string };

export async function requestBulkRescore(
  endpoint: string,
  periode: string,
  fetcher: (input: string, init?: RequestInit) => Promise<Response> = fetch,
): Promise<RescoreOutcome> {
  try {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ periode }),
    });
    const payload = (await response.json()) as {
      success: boolean;
      data?: RescoreResult;
      error?: string;
    };

    if (!response.ok || !payload.success || !payload.data) {
      return { success: false, error: payload.error ?? `Gagal (${response.status})` };
    }

    return { success: true, data: payload.data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Terjadi kesalahan",
    };
  }
}
