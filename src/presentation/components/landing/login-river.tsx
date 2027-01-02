"use client";

import { lazy, Suspense } from "react";
import { markLoaded } from "./enter";
import { useSmoothWebGL } from "./use-webgl";
import { LoginDusk } from "./login-dusk";

const River = lazy(() => import("./river"));

/** Sungai senja halaman depan di panel login. Di ponsel panelnya berupa pita mendatar, jadi gambar tegak hanya dipakai panel samping. */
export function LoginRiver() {
  const ready = useSmoothWebGL();
  return (
    <>
      <picture>
        <source media="(min-width: 64rem) and (max-aspect-ratio: 1/1)" srcSet="/landing/sungai-senja-tegak.webp" />
        <img
          src="/landing/sungai-senja-lebar.webp"
          alt=""
          ref={markLoaded}
          onLoad={(event) => {
            event.currentTarget.dataset.loaded = "";
          }}
          className="still absolute inset-0 size-full object-cover lg:portrait:object-[30%_50%]"
        />
      </picture>
      <Suspense>{ready && <River />}</Suspense>
      {ready === false && <LoginDusk />}
    </>
  );
}
