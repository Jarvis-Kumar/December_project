import React from 'react';
import { Clapperboard, ArrowRight, ShieldCheck, Coins } from 'lucide-react';
import cinemaCorporateImg from '../src/assets/images/cinema_corporate_still_1794670136762.jpg';
import cinemaLuxuryImg from '../src/assets/images/cinema_luxury_still_1794670137248.jpg';
import cinemaNoirImg from '../src/assets/images/cinema_noir_still_1794670137175.jpg';

interface CinemaShowcaseBannerProps {
  onLaunchCinema: () => void;
  compact?: boolean;
}

const PRODUCTION_CASES = [
  {
    title: 'Corporate Keynote & Vision Films',
    spec: '4K UHD · ARRI Alexa 35 · Brand Lower-Thirds',
    tokens: '120 Tokens',
    img: cinemaCorporateImg,
  },
  {
    title: 'Broadcast Commercials & Launches',
    spec: '2.39:1 Scope · RED V-Raptor XL · Optical LUT',
    tokens: '75 Tokens',
    img: cinemaLuxuryImg,
  },
  {
    title: 'Feature Film Trailers & Cinema Cuts',
    spec: '4K DCI Master · 6 Scenes · IMAX 70mm Digital',
    tokens: '180 Tokens',
    img: cinemaNoirImg,
  },
];

export const CinemaShowcaseBanner: React.FC<CinemaShowcaseBannerProps> = ({
  onLaunchCinema,
  compact = false,
}) => {
  return (
    <section
      className={
        compact
          ? 'rounded-3xl bg-[#090C11] border border-[#E5B869]/30 p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.65)] space-y-6'
          : 'py-20 px-6 bg-[#06080C] border-y border-[#1E242E]'
      }
    >
      <div className={compact ? 'space-y-6' : 'max-w-[1450px] mx-auto space-y-10'}>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl text-left">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-[#E5B869]">
              <Clapperboard size={14} />
              <span>Flagship Production Suite · Cinema &amp; Enterprise</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#F5F7F8] leading-tight">
              Cinema &amp; Corporate Movie Studio
            </h2>
            <p className="text-xs sm:text-sm text-[#A8B0B7] leading-relaxed">
              Built for filmmakers, creative agencies, and enterprise brand teams. Draft multi-scene director shot lists, dial in ARRI/RED optics and Kodak LUT grades, and master synchronized widescreen reels with zero-glitch token protection.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="px-4 py-2.5 rounded-xl bg-[#0F131B] border border-[#232B36] flex items-center gap-2 text-xs font-mono text-[#CBD3DC] tabular-nums">
              <Coins size={14} className="text-[#E5B869]" />
              <span>75 · 120 · 180 Tokens</span>
            </div>
            <button
              onClick={onLaunchCinema}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#E5B869] via-[#F2D191] to-[#D4A24E] hover:brightness-105 text-xs font-black uppercase tracking-wider text-[#050709] flex items-center gap-2 transition-all shadow-[0_10px_28px_rgba(229,184,105,0.28)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open Cinema Studio</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PRODUCTION_CASES.map((item, idx) => (
            <div
              key={idx}
              onClick={onLaunchCinema}
              className="group rounded-2xl overflow-hidden bg-[#0D1118] border border-[#232B36] hover:border-[#E5B869]/55 transition-all cursor-pointer flex flex-col"
            >
              <div className="aspect-video w-full overflow-hidden bg-black relative">
                <img
                  src={item.img}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1118] via-transparent to-transparent opacity-85" />
              </div>
              <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 gap-3 text-left">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-[#E5B869] font-bold tabular-nums">{item.tokens}</span>
                    <span className="text-[#7D8794]">Multi-Scene Master</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white group-hover:text-[#F2D191] transition-colors">
                    {item.title}
                  </h3>
                </div>
                <div className="pt-2.5 border-t border-[#1D242E] flex items-center justify-between text-[11px] font-mono text-[#9AA4B2]">
                  <span className="truncate">{item.spec}</span>
                  <ArrowRight size={13} className="text-[#E5B869] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-[#9AA4B2]">
          <ShieldCheck size={14} className="text-[#E5B869] shrink-0" />
          <span>Free Director Shot Breakdown · Tokens settle only after every scene verifies playable · Client-side Master Reel export</span>
        </div>
      </div>
    </section>
  );
};
