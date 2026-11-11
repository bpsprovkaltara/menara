/**
 * Helper test halaman Server Component: panggil komponen async, lalu render ke
 * HTML statis (renderToStaticMarkup). Resolver composition dan guard di-mock
 * oleh test masing-masing; helper ini hanya merender.
 *
 * Batas: client component hanya sampai render awal (tanpa effect/interaksi).
 */

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/** `redirect()` Next melempar error ber-digest NEXT_REDIRECT; helper mengubahnya jadi nilai. */
export class RedirectSignal extends Error {
  constructor(public readonly url: string) {
    super(`NEXT_REDIRECT:${url}`);
  }
}

export const searchParamsOf = (
  params: Record<string, string | string[] | undefined> = {},
): Promise<Record<string, string | string[] | undefined>> => Promise.resolve(params);

export const paramsOf = <T extends Record<string, string>>(params: T): Promise<T> =>
  Promise.resolve(params);

/** Render halaman/komponen async dan kembalikan HTML. */
export async function renderPage(
  page: (props: never) => unknown,
  props: unknown = {},
): Promise<string> {
  // Halaman yang berakhir di redirect()/notFound() melempar sebelum sampai ke render.
  const element = (await (page as (p: unknown) => unknown)(props)) as ReactElement;
  return renderToStaticMarkup(element);
}
