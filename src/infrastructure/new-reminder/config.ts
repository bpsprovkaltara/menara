/**
 * Konfigurasi new-reminder dari environment. Ketiga nilai wajib ada; bila satu kosong, fitur
 * mati dengan tenang: tidak ada pesan yang dicatat maupun panggilan keluar.
 */
import { urlAman } from "@/infrastructure/kinara/config";
import { NewReminderHttpClient } from "./NewReminderHttpClient";

type Env = Record<string, string | undefined>;

export function bacaKonfigurasiNewReminder(env: Env = process.env) {
  const baseUrl = env.NEW_REMINDER_BASE_URL?.trim();
  const apiKey = env.NEW_REMINDER_API_KEY?.trim();
  // Tanpa secret, hasil kirim tidak pernah diketahui.
  const webhookSecret = env.NEW_REMINDER_WEBHOOK_SECRET?.trim();
  return baseUrl && apiKey && webhookSecret && urlAman(baseUrl) ? { baseUrl, apiKey } : null;
}

export function buatPengirimNotifikasiDariEnv(env: Env = process.env) {
  const cfg = bacaKonfigurasiNewReminder(env);
  return cfg ? new NewReminderHttpClient(cfg) : null;
}
