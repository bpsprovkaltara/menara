/** Simbol Kinara dari aplikasinya: tiga jenjang rencana kinerja yang tumbuh dari satu garis dasar. */
export function KinaraMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" aria-hidden="true" className={className}>
      <g transform="translate(0 2.1)">
        <path fill="currentColor" d="M16 11.68H36V112H16Z" />
        <path fill="currentColor" d="M44 112A108 108 0 0 1 112 11.68L112 33.62A88 88 0 0 0 64 112Z" />
        <path fill="#f0a800" d="M72 112A80 80 0 0 1 112 42.72L112 67.28A60 60 0 0 0 92 112Z" />
      </g>
    </svg>
  );
}
