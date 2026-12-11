import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ASSETS, GADGETS, WEAPONS } from '../game/catalog';
import { SaveData } from '../game/types';

interface TitleScreenProps {
  save: SaveData;
  canClaimDaily: boolean;
  onStartMission: (levelNumber: number) => void;
  onNewGame: () => void;
  onOpenChapters: () => void;
  onOpenHideout: () => void;
  onOpenArmory: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onClaimDaily: () => void;
}

interface MenuEntry {
  id: string;
  label: string;
  tag: string;
  accent: 'gold' | 'teal' | 'slate';
  isPrimary?: boolean;
  action: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  canClaimDaily,
  onStartMission,
  onNewGame,
  onOpenChapters,
  onOpenHideout,
  onOpenArmory,
  onOpenAchievements,
  onOpenSettings,
  onClaimDaily,
}) => {
  const hasProgress = Object.keys(save.missionRecords).length > 0 || save.highestUnlockedLevel > 1;
  const completedCount = Object.values(save.missionRecords).filter((r) => r.completed).length;
  const activeWeapon = WEAPONS.find((w) => w.id === save.equippedWeapon) || WEAPONS[0];
  const [selectedIdx, setSelectedIdx] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const menuItems = useMemo<MenuEntry[]>(
    () => [
      {
        id: 'start',
        label: hasProgress ? `CONTINUE HEIST · LVL ${save.highestUnlockedLevel}` : 'START HEIST',
        tag: 'PRESS ENTER',
        accent: 'gold',
        isPrimary: true,
        action: () => onStartMission(save.highestUnlockedLevel),
      },
      {
        id: 'chapters',
        label: 'CHAPTERS & 100 LEVELS',
        tag: '10 CH · 100 STAGES',
        accent: 'teal',
        action: onOpenChapters,
      },
      {
        id: 'armory',
        label: 'WEAPON BUILD & SHOP',
        tag: `${save.unlockedGadgets.length}/${GADGETS.length} GADGETS · ${save.unlockedWeapons.length}/${WEAPONS.length} WPN`,
        accent: 'gold',
        action: onOpenArmory,
      },
      {
        id: 'hideout',
        label: 'UNDERGROUND HIDEOUT',
        tag: '11 ROOMS · BUNKER',
        accent: 'teal',
        action: onOpenHideout,
      },
      {
        id: 'options',
        label: 'OPTIONS & CONTROLS',
        tag: 'AUDIO · TOUCH · UNLOCK ALL',
        accent: 'slate',
        action: onOpenSettings,
      },
    ],
    [
      hasProgress,
      save.highestUnlockedLevel,
      save.unlockedGadgets.length,
      save.unlockedWeapons.length,
      onStartMission,
      onOpenChapters,
      onOpenArmory,
      onOpenHideout,
      onOpenSettings,
    ]
  );

  // Full arcade keyboard navigation (Up/Down/W/S + Enter/Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT') return;

      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSelectedIdx((i) => (i + 1) % menuItems.length);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setSelectedIdx((i) => (i - 1 + menuItems.length) % menuItems.length);
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (tag === 'BUTTON') return;
        e.preventDefault();
        menuItems[selectedIdx]?.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuItems, selectedIdx]);

  // Live 2D Game-Engine Attract Canvas: sweeping security searchlights, patrolling drones, neon rain & laser traces
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.clientWidth || window.innerWidth;
    let height = canvas.clientHeight || window.innerHeight;
    const resize = () => {
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const rain = Array.from({ length: 72 }, (_, i) => ({
      x: (i * 173) % 1600,
      y: (i * 97) % 950,
      len: 16 + (i % 14),
      speed: 520 + (i % 5) * 90,
      cyan: i % 9 === 0,
    }));

    const sparks = Array.from({ length: 24 }, (_, i) => ({
      x: 420 + ((i * 119) % 1050),
      y: 120 + ((i * 83) % 720),
      vy: -(18 + (i % 4) * 9),
      vx: -10 - (i % 3) * 6,
      size: 1.5 + (i % 3) * 0.7,
      gold: i % 2 === 0,
    }));

    let rafId = 0;
    let lastTs = performance.now();
    let t = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      t += dt;

      ctx.clearRect(0, 0, width, height);

      // 1. Subtle architectural blueprint grid over the dark left stage
      ctx.strokeStyle = 'rgba(56, 178, 172, 0.055)';
      ctx.lineWidth = 1;
      const grid = 48;
      ctx.beginPath();
      for (let gx = 0; gx < width * 0.6; gx += grid) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = 0; gy < height; gy += grid) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width * 0.6, gy);
      }
      ctx.stroke();

      // 2. Sweeping rooftop security searchlight beams (arcade stealth atmosphere)
      const beam1OriginX = width * 0.64;
      const beam1OriginY = height * 0.96;
      const beam1Ang = -Math.PI * 0.66 + Math.sin(t * 0.62) * 0.34;
      ctx.fillStyle = 'rgba(229, 169, 60, 0.08)';
      ctx.beginPath();
      ctx.moveTo(beam1OriginX, beam1OriginY);
      ctx.lineTo(beam1OriginX + Math.cos(beam1Ang - 0.09) * 1200, beam1OriginY + Math.sin(beam1Ang - 0.09) * 1200);
      ctx.lineTo(beam1OriginX + Math.cos(beam1Ang + 0.09) * 1200, beam1OriginY + Math.sin(beam1Ang + 0.09) * 1200);
      ctx.closePath();
      ctx.fill();

      const beam2OriginX = width * 0.88;
      const beam2OriginY = height * 0.14;
      const beam2Ang = Math.PI * 0.68 + Math.cos(t * 0.88) * 0.28;
      ctx.fillStyle = 'rgba(224, 71, 76, 0.11)';
      ctx.beginPath();
      ctx.moveTo(beam2OriginX, beam2OriginY);
      ctx.lineTo(beam2OriginX + Math.cos(beam2Ang - 0.075) * 900, beam2OriginY + Math.sin(beam2Ang - 0.075) * 900);
      ctx.lineTo(beam2OriginX + Math.cos(beam2Ang + 0.075) * 900, beam2OriginY + Math.sin(beam2Ang + 0.075) * 900);
      ctx.closePath();
      ctx.fill();

      // 3. Patrolling background surveillance drone silhouette in the open sky above the skyline
      const droneX = width * 0.54 + Math.sin(t * 0.45) * (width * 0.085);
      const droneY = height * 0.14 + Math.cos(t * 1.6) * 6;
      const droneDir = Math.cos(t * 0.45) >= 0 ? 1 : -1;
      ctx.fillStyle = 'rgba(56, 178, 172, 0.11)';
      ctx.beginPath();
      ctx.moveTo(droneX, droneY + 4);
      ctx.lineTo(droneX + droneDir * 110 - 38, droneY + 150);
      ctx.lineTo(droneX + droneDir * 110 + 38, droneY + 150);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#38B2AC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(droneX, droneY, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = Math.sin(t * 8) > 0 ? '#EF4444' : '#38B2AC';
      ctx.beginPath();
      ctx.arc(droneX + droneDir * 6, droneY + 1, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // 4. Diagonal arcade noir rain streaks
      ctx.lineWidth = 1;
      for (const r of rain) {
        r.x -= dt * 115;
        r.y += dt * r.speed;
        if (r.y > height + 20) {
          r.y = -20;
          r.x = (r.x + width + 240) % (width + 240);
        }
        ctx.strokeStyle = r.cyan ? 'rgba(56, 189, 248, 0.28)' : 'rgba(203, 213, 225, 0.16)';
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 5, r.y + r.len);
        ctx.stroke();
      }

      // 5. Rising embers / neon data particles
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.y < -10) {
          s.y = height + 10;
          s.x = width * 0.35 + ((s.x + 217) % (width * 0.65));
        }
        ctx.fillStyle = s.gold ? 'rgba(229, 169, 60, 0.45)' : 'rgba(56, 178, 172, 0.4)';
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }

      // 6. Faint horizontal laser tripwire accent sweeping down every few seconds
      const scanY = (t * 95) % (height + 160) - 80;
      ctx.fillStyle = 'rgba(56, 178, 172, 0.08)';
      ctx.fillRect(0, scanY, width, 2);

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060910] select-none">
      {/* Full-Bleed Architectural Noir Key Art */}
      <img
        src={ASSETS.titleKeyArt}
        alt="Shadow Heist nocturnal rooftop infiltration skyline"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-right opacity-90"
      />

      {/* Live Game-Engine Attract Canvas (Searchlights, Drone Patrol, Neon Rain, Laser Scan) */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Dramatic Arcade Vignette & Directional Contrast Scrim */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(100deg, rgba(5,8,14,0.96) 0%, rgba(7,11,20,0.86) 39%, rgba(8,12,20,0.28) 68%, rgba(5,8,14,0.35) 100%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(5,8,14,0.68) 0%, rgba(5,8,14,0) 22%, rgba(5,8,14,0) 76%, rgba(5,8,14,0.92) 100%)',
        }}
      />
      {/* Subtle CRT Arcade Scanline Finish */}
      <div className="absolute inset-0 arcade-scanlines opacity-35 pointer-events-none" />

      {/* Game-Engine Viewfinder Corner Reticles */}
      <div className="pointer-events-none absolute inset-4 md:inset-6 z-10">
        <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#E5A93C]/70" />
        <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#38B2AC]/70" />
        <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#38B2AC]/70" />
        <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#E5A93C]/70" />
      </div>

      {/* Main Game-Engine HUD Frame */}
      <div className="relative z-20 h-full flex flex-col justify-between px-7 py-6 md:px-14 md:py-9">
        {/* Top Arcade Cabinet Telemetry Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700/40 pb-3">
          <div className="flex items-center gap-3 text-xs font-mono-nums tracking-widest uppercase">
            <span className="inline-flex items-center gap-1.5 text-rose-400 font-bold">
              <span className="w-2 h-2 rounded-full bg-rose-500 arcade-blink" />
              REC · CAM-01
            </span>
            <span className="text-slate-600">//</span>
            <span className="text-[#E5A93C] font-bold">LEO STUDIOS</span>
            <span className="hidden sm:inline text-slate-500">ARCADE STEALTH ENGINE</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono-nums tracking-wider uppercase">
            <span className="text-amber-300 font-bold">
              CR <span className="text-white">{save.coins.toLocaleString()}</span>
            </span>
            <span className="text-teal-300">
              CLEARED <span className="text-white">{String(completedCount).padStart(2, '0')}/100</span>
            </span>
            <span className="hidden md:inline text-slate-400">
              GEAR <span className="text-slate-200">{activeWeapon.name}</span>
            </span>
          </div>
        </div>

        {/* Left-Stage Arcade Title Logo & Kinetic Menu Rail */}
        <div className="my-auto py-2 max-w-[520px]">
          {/* Bespoke Slanted Arcade Title Logo */}
          <div className="mb-5">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono-nums tracking-[0.28em] uppercase text-[#38B2AC] mb-1.5">
              <span className="w-6 h-[2px] bg-[#38B2AC]" />
              STEALTH · HACK · EXTRACT
            </div>

            <svg
              viewBox="0 0 500 132"
              className="w-full max-w-[440px] h-auto drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)]"
              role="img"
              aria-label="Shadow Heist"
            >
              {/* Angled Stealth Diamond Crest */}
              <g transform="translate(8, 12)">
                <polygon
                  points="44,2 84,52 44,102 4,52"
                  fill="#0B111C"
                  stroke="#E5A93C"
                  strokeWidth="3"
                />
                <polygon
                  points="44,14 72,52 44,90 16,52"
                  fill="none"
                  stroke="#38B2AC"
                  strokeWidth="1.5"
                  strokeOpacity="0.8"
                />
                <path
                  d="M44 25 C34 25 28 36 29 50 L23 68 L65 68 L59 50 C60 36 54 25 44 25 Z"
                  fill="#05080F"
                  stroke="#E5A93C"
                  strokeWidth="1.5"
                />
                <rect x="35" y="42" width="18" height="4" fill="#38B2AC" />
                <line x1="2" y1="52" x2="14" y2="52" stroke="#E0474C" strokeWidth="2" />
                <line x1="74" y1="52" x2="86" y2="52" stroke="#E0474C" strokeWidth="2" />
              </g>

              {/* Kinetic Chromatic Arcade Wordmark */}
              <g transform="skewX(-8) translate(16, 0)">
                {/* Cyan / Crimson subtle arcade offset shadow */}
                <text
                  x="104"
                  y="62"
                  fill="#38B2AC"
                  fillOpacity="0.4"
                  fontFamily="Barlow Condensed, sans-serif"
                  fontWeight="800"
                  fontSize="66"
                  letterSpacing="5"
                >
                  SHADOW
                </text>
                <text
                  x="100"
                  y="60"
                  fill="#F8FAFC"
                  fontFamily="Barlow Condensed, sans-serif"
                  fontWeight="800"
                  fontSize="66"
                  letterSpacing="5"
                >
                  SHADOW
                </text>

                {/* Accent slash divider */}
                <rect x="100" y="69" width="295" height="3" fill="#E0474C" />
                <rect x="100" y="69" width="115" height="3" fill="#E5A93C" />

                <text
                  x="104"
                  y="119"
                  fill="#E0474C"
                  fillOpacity="0.45"
                  fontFamily="Barlow Condensed, sans-serif"
                  fontWeight="800"
                  fontSize="56"
                  letterSpacing="14"
                >
                  HEIST
                </text>
                <text
                  x="101"
                  y="117"
                  fill="#E5A93C"
                  fontFamily="Barlow Condensed, sans-serif"
                  fontWeight="800"
                  fontSize="56"
                  letterSpacing="14"
                >
                  HEIST
                </text>
              </g>
            </svg>
          </div>

          {/* Game-Engine Vertical Arcade Selector Rail */}
          <nav aria-label="Main Game Menu" className="flex flex-col gap-2 max-w-[490px]">
            {menuItems.map((item, idx) => {
              const active = selectedIdx === idx;
              const isStart = Boolean(item.isPrimary);

              if (isStart) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-start="true"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onFocus={() => setSelectedIdx(idx)}
                    onClick={item.action}
                    className={`arcade-chamfer group relative w-full px-5 py-3.5 text-left transition-all cursor-pointer flex items-center justify-between border-l-4 ${
                      active
                        ? 'bg-[#E5A93C] text-[#070A10] border-white translate-x-2 shadow-[0_0_28px_rgba(229,169,60,0.45)]'
                        : 'bg-[#E5A93C]/90 hover:bg-[#E5A93C] text-[#070A10] border-[#FEF3C7]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 font-display font-extrabold text-2xl tracking-wider uppercase italic whitespace-nowrap">
                      <span className="text-base not-italic">{active ? '▶' : '▸'}</span>
                      {item.label}
                    </span>
                    <span className="font-mono-nums text-[11px] font-bold tracking-widest uppercase pr-3 arcade-blink whitespace-nowrap">
                      {item.tag}
                    </span>
                  </button>
                );
              }

              const activeBorder =
                item.accent === 'gold'
                  ? 'border-[#E5A93C] bg-[#162033]/95 text-white shadow-[0_0_20px_rgba(229,169,60,0.18)]'
                  : item.accent === 'teal'
                    ? 'border-[#38B2AC] bg-[#10242B]/95 text-white shadow-[0_0_20px_rgba(56,178,172,0.18)]'
                    : 'border-slate-300 bg-[#151D2C]/95 text-white';

              const tagColor =
                item.accent === 'gold'
                  ? 'text-[#E5A93C]'
                  : item.accent === 'teal'
                    ? 'text-[#38B2AC]'
                    : 'text-slate-400';

              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onFocus={() => setSelectedIdx(idx)}
                  onClick={item.action}
                  className={`arcade-chamfer w-full px-5 py-2.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 border-l-4 ${
                    active
                      ? `${activeBorder} translate-x-2`
                      : 'border-slate-700/80 bg-[#0D1422]/80 hover:bg-[#141E30]/90 text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5 font-display font-bold text-xl tracking-wider uppercase italic whitespace-nowrap">
                    <span
                      className={`text-xs not-italic transition-opacity ${
                        active ? 'opacity-100 text-[#E5A93C]' : 'opacity-30 text-slate-500'
                      }`}
                    >
                      ▶
                    </span>
                    {item.label}
                  </span>
                  <span className={`font-mono-nums text-[10px] tracking-wider uppercase pr-3 shrink-0 whitespace-nowrap ${tagColor}`}>
                    {item.tag}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Compact Arcade Utility Row */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono-nums uppercase tracking-wider">
            <button
              type="button"
              onClick={onOpenAchievements}
              className="text-slate-300 hover:text-[#E5A93C] transition-colors cursor-pointer py-1"
            >
              [★] ACHIEVEMENTS
            </button>

            {canClaimDaily && (
              <button
                type="button"
                onClick={onClaimDaily}
                className="text-[#E5A93C] hover:text-amber-200 font-bold transition-colors cursor-pointer py-1 arcade-blink"
              >
                [+] CLAIM DAILY COINS
              </button>
            )}

            {hasProgress && (
              <button
                type="button"
                onClick={onNewGame}
                className="text-slate-400 hover:text-rose-400 transition-colors cursor-pointer py-1"
              >
                [↺] NEW GAME
              </button>
            )}
          </div>
        </div>

        {/* Bottom Arcade Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/40 pt-3 text-[11px] font-mono-nums uppercase tracking-widest text-slate-400">
          <span>↑↓ SELECT · ENTER START · WASD MOVE · C CROUCH · E HACK · F TAKEDOWN · TAB CROSSLINK</span>
          <span className="text-[#E5A93C] font-bold arcade-blink hidden sm:inline">INSERT STEALTH · READY</span>
        </div>
      </div>
    </div>
  );
};
