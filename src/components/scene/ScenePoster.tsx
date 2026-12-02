import { rng } from "@/lib/random";

const rand = rng(42);
const STARS = Array.from({ length: 90 }, () => ({
  x: rand() * 1600,
  y: rand() * 520,
  r: 0.6 + rand() * 1.3,
  o: 0.3 + rand() * 0.6,
}));

/**
 * The night desert as a flat painting: what the page shows before the 3D
 * world loads, on devices that skip WebGL, and if the GPU gives up. Same
 * composition as the hero shot, so the swap to the live scene is a fade.
 */
export function ScenePoster({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={`absolute inset-0 h-full w-full ${className}`}
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <linearGradient id="poster-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0c0c0e" />
          <stop offset="0.62" stopColor="#25272d" />
          <stop offset="0.78" stopColor="#3a3d45" />
        </linearGradient>
        <radialGradient id="poster-moon" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#e6e0d4" stopOpacity="0.38" />
          <stop offset="1" stopColor="#e6e0d4" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#poster-sky)" />
      {STARS.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff6e2" opacity={s.o} />
      ))}
      <circle cx="360" cy="190" r="120" fill="url(#poster-moon)" />
      <circle cx="360" cy="190" r="24" fill="#f4ead2" />

      {/* Pyramids: moonlit left faces, shadowed right faces. */}
      <polygon points="300,700 560,470 610,700" fill="#686a71" />
      <polygon points="560,470 610,700 860,700" fill="#313339" />
      <polygon points="930,700 1120,520 1160,700" fill="#5e6168" />
      <polygon points="1120,520 1160,700 1330,700" fill="#2e2f35" />
      <polygon points="1360,700 1450,612 1470,700" fill="#585a60" />
      <polygon points="1450,612 1470,700 1545,700" fill="#2c2d33" />

      {/* The temple pylon, far off on the avenue. */}
      <polygon points="738,700 745,628 790,628 794,700" fill="#25262b" />
      <polygon points="806,700 810,628 855,628 862,700" fill="#25262b" />
      <rect x="790" y="642" width="20" height="12" fill="#25262b" />

      {/* Dunes, far to near. */}
      <path d="M0 690 C 260 650 420 700 700 684 S 1180 650 1600 690 V900 H0Z" fill="#292a2f" />
      <path d="M0 740 C 300 700 520 760 860 735 S 1300 700 1600 742 V900 H0Z" fill="#1e1f23" />
      <path d="M0 810 C 340 760 640 830 980 800 S 1380 770 1600 805 V900 H0Z" fill="#15161a" />
    </svg>
  );
}
