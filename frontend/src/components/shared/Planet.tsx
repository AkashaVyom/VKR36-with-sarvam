import React from "react";
import Link from "next/link";
import { Bot, Package, ReceiptIndianRupee, ScanLine, Truck, Wallet, type LucideIcon } from "lucide-react";
import { PlanetMark } from "./Vkr36Logo";

/** The planet from the AkashaVyom Labs home page, with VKR36 in the middle and its parts on the orbits. */
const STARS = Array.from({ length: 90 }, (_, i) => ({
  x: (i * 97.3 + 31) % 720,
  y: (i * 61.7 + 17) % 480,
  r: i % 7 === 0 ? 1.1 : 0.6,
  o: 0.25 + ((i * 37) % 60) / 100,
}));
const DOTS = [
  { x: 148, y: 330, r: 5 },
  { x: 585, y: 158, r: 4 },
  { x: 548, y: 336, r: 4 },
  { x: 292, y: 392, r: 3 },
];
export type SpotId = "stock" | "bills" | "dues" | "buy" | "scan" | "agent";
const SPOTS: { id: SpotId; x: number; y: number; icon: LucideIcon; color: string }[] = [
  { id: "stock", x: 36, y: 12, icon: Package, color: "#60a5fa" },
  { id: "bills", x: 68, y: 12, icon: ReceiptIndianRupee, color: "#2dd4bf" },
  { id: "agent", x: 88, y: 48, icon: Bot, color: "#a78bfa" },
  { id: "scan", x: 68, y: 86, icon: ScanLine, color: "#a3e635" },
  { id: "buy", x: 36, y: 86, icon: Truck, color: "#fb923c" },
  { id: "dues", x: 16, y: 48, icon: Wallet, color: "#f472b6" },
];

export function Planet({ names }: { names?: Record<SpotId, string> }) {
  return (
    <div className="relative aspect-[3/2] w-full max-w-[680px]">
      <svg viewBox="0 0 720 480" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          <radialGradient id="pl-halo">
            <stop offset=".62" stopColor="#1d4ed8" stopOpacity=".55" />
            <stop offset="1" stopColor="#1d4ed8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pl-ball" cx=".66" cy=".68" r=".85">
            <stop offset=".35" stopColor="#030713" />
            <stop offset=".8" stopColor="#0a1c46" />
            <stop offset="1" stopColor="#2f6df0" />
          </radialGradient>
          <linearGradient id="pl-rim" x1="230" y1="110" x2="470" y2="360" gradientUnits="userSpaceOnUse">
            <stop stopColor="#e6f6ff" />
            <stop offset=".3" stopColor="#4d9bff" />
            <stop offset=".7" stopColor="#1d4ed8" stopOpacity=".35" />
            <stop offset="1" stopColor="#1d4ed8" stopOpacity=".15" />
          </linearGradient>
          <radialGradient id="pl-dot">
            <stop stopColor="#fff" />
            <stop offset=".18" stopColor="#7cc4ff" stopOpacity=".9" />
            <stop offset="1" stopColor="#2563eb" stopOpacity="0" />
          </radialGradient>
          <filter id="pl-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
        </defs>
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#dbeafe" opacity={s.o} />
        ))}
        <circle cx="365" cy="238" r="222" fill="url(#pl-halo)" opacity=".7" />
        <circle cx="370" cy="243" r="142" fill="url(#pl-ball)" />
        <circle cx="370" cy="243" r="142" fill="none" stroke="url(#pl-rim)" strokeWidth="10" filter="url(#pl-blur)" />
        <circle cx="370" cy="243" r="142" fill="none" stroke="url(#pl-rim)" strokeWidth="2.5" />
        <g fill="none" stroke="#7cb5ff">
          <ellipse
            cx="370"
            cy="243"
            rx="255"
            ry="104"
            transform="rotate(-28 370 243)"
            strokeOpacity=".75"
            strokeWidth="1.2"
          />
          <ellipse cx="370" cy="243" rx="222" ry="136" transform="rotate(24 370 243)" strokeOpacity=".28" />
          <ellipse
            cx="370"
            cy="243"
            rx="300"
            ry="176"
            transform="rotate(-22 370 243)"
            strokeOpacity=".3"
            strokeDasharray="2 6"
          />
        </g>
        {DOTS.map((d, i) => (
          <circle
            key={i}
            className="orbit-dot"
            style={{ animationDelay: `${i * -1.3}s` }}
            cx={d.x}
            cy={d.y}
            r={d.r * 5}
            fill="url(#pl-dot)"
          />
        ))}
      </svg>
      <PlanetMark className="absolute left-[51.4%] top-[50.6%] h-[19%] w-auto -translate-x-1/2 -translate-y-1/2" />
      {names &&
        SPOTS.map(({ id, x, y, icon: Icon, color }) => (
          <Link
            key={id}
            href={id === "agent" ? "/ai-calling" : `#${id}`}
            className="group absolute flex w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-lg text-center text-xs leading-tight text-slate-100 sm:w-28 sm:text-[13px]"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <span className="grid h-10 w-10 place-items-center rounded-full border border-[#33466b] bg-[#0b1530]/90 transition-colors group-hover:border-sky group-hover:bg-[#12224a] sm:h-12 sm:w-12">
              <Icon className="h-5 w-5" style={{ color }} />
            </span>
            {names[id]}
          </Link>
        ))}
    </div>
  );
}
