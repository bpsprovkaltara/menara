import { cn } from "@/presentation/lib/utils";
import shapes from "./tepi.json";

/** Batas antarbagian mengikuti sungainya: air menepi dengan tenang, dan di akhir halaman hari menjadi malam. Bentuk dan geraknya di `landing.css`. */
export function Edge({ kind }: { kind: "tepian" | "senja" }) {
  return (
    <div aria-hidden className={cn("edge", kind)}>
      {kind === "tepian" && [0, 1].map((layer) => <i key={layer} />)}
    </div>
  );
}

/** Tepi cokelat menjadi garis pantai, dengan garis kedalaman yang sama seperti pada peta di bawahnya. */
export function Coast() {
  return (
    <svg aria-hidden viewBox="0 0 2400 200" preserveAspectRatio="xMidYMax slice" className="edge pantai w-full bg-sea">
      <g className="fill-none stroke-shore" strokeLinejoin="round">
        {[72, 42, 16].map((width) => (
          <path key={width} d={shapes.pantai} strokeWidth={width} strokeOpacity={0.42} />
        ))}
      </g>
      <path d={shapes.pantai} className="fill-russet" />
    </svg>
  );
}
