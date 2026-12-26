import type { HasilSalin } from "./salin-pegawai";

/**
 * Tulis teks + HTML ke clipboard. Clipboard API (`navigator.clipboard.write`)
 * hanya ada di konteks aman (HTTPS/localhost); di luar itu jatuh ke event
 * `copy` lewat `execCommand`, yang tetap bisa membawa dua bentuk sekaligus.
 */
export async function tulisClipboard({ text, html }: HasilSalin): Promise<void> {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([text], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]);
      return;
    } catch {
      // Ditolak (izin/fokus): coba jalur event copy di bawah.
    }
  }

  const isi = (e: ClipboardEvent) => {
    e.clipboardData?.setData("text/plain", text);
    e.clipboardData?.setData("text/html", html);
    e.preventDefault();
  };
  document.addEventListener("copy", isi);
  try {
    if (!document.execCommand("copy")) throw new Error("Browser menolak menyalin.");
  } finally {
    document.removeEventListener("copy", isi);
  }
}
