/** Letak dalam persen lebar dan tinggi `sungai-senja-lebar.webp`; `[kiri, atas, lebar, jeda]`. */
type Place = [left: number, top: number, width: number, delay: number];
const CLOUDS: Place[] = [
  [44, 45, 40, 0],
  [62, 37, 46, -9],
  [30, 30, 38, -16],
];
const MIST: Place[] = [
  [52, 68, 26, -4],
  [40, 72, 22, -14],
];
const GLINTS: Place[] = [
  [36.5, 78.5, 7, 0],
  [47, 76.5, 6, -1.5],
  [34, 83, 7, -3],
  [52, 85, 8, -4.5],
  [35, 92, 10, -2],
  [47, 94, 12, -5.5],
  [57, 91, 10, -3.5],
  [41, 97, 13, -6.5],
];
const LAMPS: Place[] = [
  [54.1, 71.5, 2.4, 0],
  [61.3, 73.6, 2.6, -2],
  [72.3, 75.6, 3, -1],
  [76.3, 76.4, 3, -3],
  [81.3, 77.4, 3.2, -0.5],
  [87.7, 78.9, 3.4, -2.5],
];

const place = (kind: string, places: Place[]) =>
  places.map(([left, top, width, delay]) => (
    <span key={`${left}-${top}`} className={kind} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, animationDelay: `${delay}s` }} />
  ));

/** Gerak ringan di atas gambar diam untuk komputer yang tidak menjalankan sungai 3D: perahu, matahari, awan, kabut, kilau air, dan lampu. Gayanya di `login-motion.css`. */
export function LoginDusk() {
  return (
    <div aria-hidden className="login-dusk">
      <div>
        <span className="sun" />
        {place("cloud", CLOUDS)}
        {place("mist", MIST)}
        {place("glint", GLINTS)}
        {place("lamp", LAMPS)}
        <span className="boat" style={{ backgroundImage: "url(/landing/sungai-senja-air.webp)" }} />
        <span className="boat boat-sailing" style={{ backgroundImage: "url(/landing/sungai-senja-perahu.webp)" }} />
      </div>
    </div>
  );
}
