import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ASSETS, CHAPTERS, GADGETS, WEAPONS } from '../game/catalog';
import { SoundManager } from '../game/audio';
import { HudSnapshot, InputSnapshot, StealthEngine } from '../game/engine';
import { generateMissionBlueprint } from '../game/levelGenerator';
import { renderStealthScene } from '../game/renderer';
import { ALARM_STAGE_LABELS, GadgetId, PlayOverlay, RunSummary, SaveData, SecurityDevice } from '../game/types';
import { HackingMinigameModal, LockpickMinigameModal, RewardedAdModal } from './MinigameModals';

interface GameViewProps {
  levelNumber: number;
  save: SaveData;
  sound: SoundManager;
  showStoryIntro: boolean;
  onStoryDismissed: (chapterId: number) => void;
  onToggleMute: () => void;
  onMissionComplete: (summary: RunSummary, targetItemName: string) => void;
  onDoubleCoinsAd: (bonusCoins: number) => void;
  onNextMission: (nextLevel: number) => void;
  onExitToHideout: () => void;
  onExitToTitle: () => void;
}

export const GameView: React.FC<GameViewProps> = ({
  levelNumber,
  save,
  sound,
  showStoryIntro,
  onStoryDismissed,
  onToggleMute,
  onMissionComplete,
  onDoubleCoinsAd,
  onNextMission,
  onExitToHideout,
  onExitToTitle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StealthEngine | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const touchRef = useRef({ left: false, right: false, up: false, down: false, crouch: false, jump: false });
  const justPressedRef = useRef({
    jump: false,
    interact: false,
    attack: false,
    gadget: null as GadgetId | null,
  });

  const [overlay, setOverlay] = useState<PlayOverlay>(showStoryIntro ? 'story' : 'none');
  const overlayRef = useRef<PlayOverlay>(overlay);
  overlayRef.current = overlay;

  const [activeDevice, setActiveDevice] = useState<SecurityDevice | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [adMode, setAdMode] = useState<'double' | 'retry' | null>(null);
  const [restartSeed, setRestartSeed] = useState(0);
  const [hud, setHud] = useState<HudSnapshot>({
    hp: 100,
    maxHp: 100,
    alarmStage: 0,
    alertScore: 0,
    lootCollected: 0,
    totalLoot: 4,
    hasPrimaryLoot: false,
    timeSeconds: 0,
    detections: 0,
    crosslinkMode: false,
    hiding: false,
    inVent: false,
    crouching: false,
    weaponAmmo: 99,
    maxWeaponAmmo: 99,
    gadgetCharges: {},
    gadgetCooldowns: {},
    activePrompt: null,
    statusBanner: '',
    policeEta: 0,
  });

  const saveRef = useRef(save);
  saveRef.current = save;

  const callbacksRef = useRef({ onMissionComplete, onToggleMute });
  callbacksRef.current = { onMissionComplete, onToggleMute };

  const chapter = CHAPTERS[Math.ceil(levelNumber / 10) - 1];
  const equippedWeaponDef = WEAPONS.find((w) => w.id === save.equippedWeapon) || WEAPONS[0];
  const equippedGadgetDefs = save.equippedGadgets
    .map((id) => GADGETS.find((g) => g.id === id))
    .filter((g): g is NonNullable<typeof g> => Boolean(g));

  // Sync document.body.dataset.state accurately
  useEffect(() => {
    if (overlay === 'paused') {
      document.body.dataset.state = 'paused';
    } else if (overlay === 'victory' || overlay === 'failed') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [overlay]);

  // Preload city skyline backdrop image once
  useEffect(() => {
    const img = new Image();
    img.src = ASSETS.cityNoir;
    bgImageRef.current = img;
  }, []);

  const clearInputs = useCallback(() => {
    keysRef.current.clear();
    touchRef.current = { left: false, right: false, up: false, down: false, crouch: false, jump: false };
    justPressedRef.current = { jump: false, interact: false, attack: false, gadget: null };
  }, []);

  // Mount simulation engine & isolated 60 FPS canvas loop
  useEffect(() => {
    const bp = generateMissionBlueprint(levelNumber);
    const eng = new StealthEngine(bp, saveRef.current, {
      onSound: (ev, intensity) => sound.play(ev, intensity),
      onRequestHacking: (dev) => {
        clearInputs();
        setActiveDevice(dev);
        setOverlay('hacking');
      },
      onRequestLockpick: (dev) => {
        clearInputs();
        setActiveDevice(dev);
        setOverlay('lockpick');
      },
      onMissionEnd: (runSummary) => {
        clearInputs();
        setSummary(runSummary);
        callbacksRef.current.onMissionComplete(runSummary, bp.targetItemName);
        setOverlay(runSummary.victory ? 'victory' : 'failed');
      },
    });
    engineRef.current = eng;
    setSummary(null);
    setHud(eng.getHudSnapshot());
    sound.startMusic();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let viewW = 1280;
    let viewH = 720;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        viewW = Math.round(rect.width);
        viewH = Math.round(rect.height);
        canvas.width = viewW;
        canvas.height = viewH;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();
    let hudTick = 0;
    let lastHudKey = '';

    const frame = (now: number) => {
      const rawDt = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;

      if (overlayRef.current === 'none') {
        const keys = keysRef.current;
        const touch = touchRef.current;
        const jp = justPressedRef.current;

        const input: InputSnapshot = {
          left: keys.has('KeyA') || keys.has('ArrowLeft') || touch.left,
          right: keys.has('KeyD') || keys.has('ArrowRight') || touch.right,
          up: keys.has('KeyW') || keys.has('ArrowUp') || touch.up,
          down: keys.has('KeyS') || keys.has('ArrowDown') || touch.down,
          crouch: keys.has('KeyC') || keys.has('ControlLeft') || touch.crouch,
          sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
          jumpHeld: keys.has('Space') || touch.jump,
          jumpJustPressed: jp.jump,
          interactJustPressed: jp.interact,
          attackJustPressed: jp.attack,
          gadgetJustPressed: jp.gadget,
        };

        jp.jump = false;
        jp.interact = false;
        jp.attack = false;
        jp.gadget = null;

        eng.step(rawDt, input);
        sound.setAlarmStage(eng.alarmStage);
      }

      renderStealthScene(ctx, eng, viewW, viewH, null);

      hudTick += rawDt;
      if (hudTick >= 0.16) {
        hudTick = 0;
        const snap = eng.getHudSnapshot();
        const key = `${snap.hp}|${snap.alarmStage}|${snap.lootCollected}|${snap.hasPrimaryLoot}|${snap.timeSeconds}|${snap.crosslinkMode}|${snap.statusBanner}|${snap.weaponAmmo}|${snap.policeEta}|${JSON.stringify(snap.gadgetCharges)}`;
        if (key !== lastHudKey) {
          lastHudKey = key;
          setHud(snap);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      sound.stopMusic();
    };
  }, [levelNumber, restartSeed, sound, clearInputs]);

  // Global keyboard listeners & blur hygiene
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        if (overlayRef.current === 'none' && engineRef.current) {
          engineRef.current.crosslinkMode = !engineRef.current.crosslinkMode;
          sound.play('click', 0.6);
          setHud(engineRef.current.getHudSnapshot());
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (overlayRef.current === 'none') {
          e.preventDefault();
          clearInputs();
          setOverlay('paused');
        } else if (overlayRef.current === 'paused') {
          e.preventDefault();
          setOverlay('none');
        }
        return;
      }

      if (overlayRef.current !== 'none') return;

      if (e.code === 'KeyM') {
        callbacksRef.current.onToggleMute();
        return;
      }
      if (e.code === 'KeyR') {
        setRestartSeed((s) => s + 1);
        return;
      }
      if (e.code === 'KeyH') {
        if (engineRef.current) {
          engineRef.current.crosslinkMode = !engineRef.current.crosslinkMode;
          sound.play('click', 0.6);
          setHud(engineRef.current.getHudSnapshot());
        }
        return;
      }

      if (!e.repeat) {
        if (e.code === 'Space') justPressedRef.current.jump = true;
        if (e.code === 'KeyE') justPressedRef.current.interact = true;
        if (e.code === 'KeyF') justPressedRef.current.attack = true;
        if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
          const idx = Number(e.code.replace('Digit', '')) - 1;
          const gId = saveRef.current.equippedGadgets[idx];
          if (gId) justPressedRef.current.gadget = gId;
        }
      }

      keysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
    };
  }, [clearInputs, sound]);

  // Click on canvas to interact with Crosslink nodes
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const eng = engineRef.current;
    const canvas = canvasRef.current;
    if (!eng || !canvas || overlayRef.current !== 'none') return;

    if (!eng.crosslinkMode) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const camX = Math.max(-40, Math.min(Math.max(0, eng.blueprint.worldWidth - rect.width + 40), eng.camera.x));
    const camY = Math.max(-60, Math.min(Math.max(0, eng.blueprint.worldHeight - rect.height + 40), eng.camera.y));
    const wx = sx + camX;
    const wy = sy + camY;

    for (const dev of eng.blueprint.devices) {
      const cx = dev.x + dev.w / 2;
      const cy = dev.y + dev.h / 2;
      if (Math.hypot(wx - cx, wy - cy) <= 28) {
        eng.toggleCrosslinkDevice(dev.id);
        setHud(eng.getHudSnapshot());
        return;
      }
    }
  };

  const alarmColor =
    hud.alarmStage >= 5
      ? 'text-rose-400'
      : hud.alarmStage >= 3
        ? 'text-orange-400'
        : hud.alarmStage >= 1
          ? 'text-amber-400'
          : 'text-emerald-400';

  const showTouch =
    save.settings.touchControls === 'on' ||
    (save.settings.touchControls === 'auto' && typeof window !== 'undefined' && window.innerWidth <= 920);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080B11] select-none">
      {/* Static GPU-composited noir skyline backdrop behind transparent canvas sky */}
      <img
        src={ASSETS.cityNoir}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
      />
      {/* Isolated Full-Bleed Canvas Viewport */}
      <canvas
        ref={canvasRef}
        data-testid="stealth-canvas"
        onClick={handleCanvasClick}
        className={`relative z-10 w-full h-full block ${hud.crosslinkMode ? 'cursor-crosshair' : 'cursor-default'}`}
      />

      {/* World-Matched Perimeter HUD (pointer-events-none wrapper) */}
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4">
        {/* Top Perimeter Row */}
        <div className="flex items-start justify-between gap-4">
          {/* Top-Left Cluster: Vitality + Alarm Stage + Mission Loot */}
          <div className="flex flex-col gap-2 bg-[#0B0E14]/88 border border-slate-700/70 rounded px-3.5 py-2.5 shadow-lg">
            <div className="flex items-center gap-4">
              {/* Health Bar */}
              <div className="w-28">
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span>VITALS</span>
                  <span className="font-mono-nums text-slate-200">{hud.hp}</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${hud.hp > 40 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="h-7 w-px bg-slate-700/80" />

              {/* 6-Stage Alarm Readout */}
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Alarm Stage {hud.alarmStage}/6
                </div>
                <div className={`font-display font-bold text-lg leading-tight tracking-wide ${alarmColor}`}>
                  {ALARM_STAGE_LABELS[hud.alarmStage]}
                  {hud.alarmStage === 4 && hud.policeEta > 0 ? ` (${hud.policeEta}s)` : ''}
                </div>
              </div>

              <div className="h-7 w-px bg-slate-700/80" />

              {/* Loot & Mission Objective */}
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Level {levelNumber} · {hud.hasPrimaryLoot ? 'Escape Now' : 'Infiltrate'}
                </div>
                <div className="font-mono-nums text-sm font-semibold text-[#E5A93C] flex items-center gap-2">
                  <span>Loot {hud.lootCollected}/{hud.totalLoot}</span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="text-slate-300">{hud.timeSeconds}s</span>
                </div>
              </div>
            </div>
          </div>

          {/* Center-Top Status Banner (auto-hides) */}
          {hud.statusBanner && (
            <div className="hidden md:block bg-[#0B0E14]/92 border border-[#E5A93C]/50 rounded px-4 py-2 text-sm font-medium text-slate-100 shadow-lg hud-text-shadow">
              {hud.statusBanner}
            </div>
          )}

          {/* Top-Right Compact Utility Icons */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Toggle Crosslink Hacking Overlay"
              onClick={(e) => {
                e.currentTarget.blur();
                if (engineRef.current) {
                  engineRef.current.crosslinkMode = !engineRef.current.crosslinkMode;
                  sound.play('click', 0.6);
                  setHud(engineRef.current.getHudSnapshot());
                }
              }}
              className={`h-10 px-3 rounded border text-xs font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                hud.crosslinkMode
                  ? 'bg-[#38B2AC] text-[#0B0E14] border-teal-300'
                  : 'bg-[#0B0E14]/88 text-[#38B2AC] border-slate-700 hover:border-teal-400'
              }`}
            >
              Crosslink [Tab]
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={save.settings.muted ? 'Unmute Audio' : 'Mute Audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-10 h-10 flex items-center justify-center rounded bg-[#0B0E14]/88 border border-slate-700 hover:border-slate-500 text-slate-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {save.settings.muted ? (
                  <path d="M23 9l-6 6M17 9l6 6" />
                ) : (
                  <path d="M15.5 8.5a5 5 0 010 7M19 5a9 9 0 010 14" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart Mission"
              onClick={(e) => {
                e.currentTarget.blur();
                setRestartSeed((s) => s + 1);
                setOverlay('none');
              }}
              className="w-10 h-10 flex items-center justify-center rounded bg-[#0B0E14]/88 border border-slate-700 hover:border-slate-500 text-slate-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2">
                <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause Game"
              onClick={(e) => {
                e.currentTarget.blur();
                clearInputs();
                setOverlay('paused');
              }}
              className="w-10 h-10 flex items-center justify-center rounded bg-[#0B0E14]/88 border border-slate-700 hover:border-[#E5A93C] text-slate-200 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>

        {/* Bottom Perimeter Row: Gadgets + Weapon Dock */}
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center gap-2 pointer-events-auto">
            {equippedGadgetDefs.slice(0, 4).map((g, idx) => {
              const charges = hud.gadgetCharges[g.id] ?? 0;
              const cd = hud.gadgetCooldowns[g.id] ?? 0;
              return (
                <button
                  key={g.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    justPressedRef.current.gadget = g.id;
                  }}
                  className="bg-[#0B0E14]/90 hover:bg-[#151D2B] border border-slate-700/80 hover:border-[#E5A93C]/70 rounded px-3 py-2 text-left transition-colors cursor-pointer min-w-[116px]"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono-nums text-slate-400">
                    <span>[{idx + 1}]</span>
                    <span className={cd > 0 ? 'text-amber-400' : 'text-[#38B2AC]'}>
                      {cd > 0 ? `${cd.toFixed(1)}s` : charges >= 99 ? 'READY' : `x${charges}`}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-100 truncate max-w-[110px]">{g.name}</div>
                </button>
              );
            })}

            {/* Weapon / Takedown Indicator */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                justPressedRef.current.attack = true;
              }}
              className="bg-[#0B0E14]/90 hover:bg-[#151D2B] border border-slate-700/80 rounded px-3 py-2 text-left cursor-pointer"
            >
              <div className="flex items-center justify-between gap-3 text-[10px] font-mono-nums text-slate-400">
                <span>[F]</span>
                <span className="text-[#E5A93C]">
                  {hud.maxWeaponAmmo >= 99 ? 'MELEE' : `${hud.weaponAmmo}/${hud.maxWeaponAmmo}`}
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-100 whitespace-nowrap">{equippedWeaponDef.name}</div>
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Landscape Touch Controls for Android / Mobile */}
      {showTouch && overlay === 'none' && (
        <div className="fixed inset-x-0 bottom-16 z-20 flex items-end justify-between px-4 pointer-events-none">
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              aria-label="Move Left"
              onPointerDown={() => (touchRef.current.left = true)}
              onPointerUp={() => (touchRef.current.left = false)}
              onPointerLeave={() => (touchRef.current.left = false)}
              className="w-12 h-12 rounded-lg bg-[#0B0E14]/85 border border-slate-600 text-slate-100 font-bold"
            >
              ◀
            </button>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                aria-label="Climb Up"
                onPointerDown={() => (touchRef.current.up = true)}
                onPointerUp={() => (touchRef.current.up = false)}
                onPointerLeave={() => (touchRef.current.up = false)}
                className="w-12 h-11 rounded-lg bg-[#0B0E14]/85 border border-slate-600 text-slate-100 font-bold"
              >
                ▲
              </button>
              <button
                type="button"
                aria-label="Climb Down or Crouch"
                onPointerDown={() => (touchRef.current.down = true)}
                onPointerUp={() => (touchRef.current.down = false)}
                onPointerLeave={() => (touchRef.current.down = false)}
                className="w-12 h-11 rounded-lg bg-[#0B0E14]/85 border border-slate-600 text-slate-100 font-bold"
              >
                ▼
              </button>
            </div>
            <button
              type="button"
              aria-label="Move Right"
              onPointerDown={() => (touchRef.current.right = true)}
              onPointerUp={() => (touchRef.current.right = false)}
              onPointerLeave={() => (touchRef.current.right = false)}
              className="w-12 h-12 rounded-lg bg-[#0B0E14]/85 border border-slate-600 text-slate-100 font-bold"
            >
              ▶
            </button>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => (touchRef.current.crouch = !touchRef.current.crouch)}
              className="h-12 px-3 rounded-lg bg-[#0B0E14]/85 border border-slate-600 text-xs font-semibold text-slate-200"
            >
              Crouch
            </button>
            <button
              type="button"
              onPointerDown={() => {
                touchRef.current.jump = true;
                justPressedRef.current.jump = true;
              }}
              onPointerUp={() => (touchRef.current.jump = false)}
              className="h-12 px-4 rounded-lg bg-[#0B0E14]/85 border border-slate-600 text-xs font-semibold text-slate-100"
            >
              Jump
            </button>
            <button
              type="button"
              onClick={() => (justPressedRef.current.interact = true)}
              className="h-12 px-4 rounded-lg bg-[#E5A93C] text-[#0B0E14] text-xs font-bold"
            >
              Interact
            </button>
          </div>
        </div>
      )}

      {/* Chapter Story Sequence Cutscene Modal */}
      {overlay === 'story' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-lg bg-[#121824] border border-[#E5A93C]/45 rounded-lg p-6 shadow-2xl">
            <div className="text-xs font-mono-nums text-[#E5A93C] uppercase tracking-widest mb-1">
              Chapter {chapter.id} · {chapter.setting}
            </div>
            <h2 className="font-display text-3xl font-bold text-slate-100 mb-3">{chapter.title}</h2>
            <div className="text-xs text-teal-400 font-semibold mb-2">
              {chapter.storySpeaker} — {chapter.storyRole}
            </div>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">{chapter.storyIntro}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onStoryDismissed(chapter.id);
                  setOverlay('none');
                }}
                className="px-6 py-2.5 bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] font-semibold text-sm rounded cursor-pointer"
              >
                Begin Infiltration
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hacking & Lockpicking Minigames */}
      {overlay === 'hacking' && activeDevice && (
        <HackingMinigameModal
          device={activeDevice}
          mainframeLevel={save.hideoutUpgrades['cyber_mainframe'] || 0}
          onComplete={(ok) => {
            engineRef.current?.completeHacking(activeDevice.id, ok);
            setActiveDevice(null);
            setOverlay('none');
          }}
          onCancel={() => {
            setActiveDevice(null);
            setOverlay('none');
          }}
        />
      )}

      {overlay === 'lockpick' && activeDevice && (
        <LockpickMinigameModal
          device={activeDevice}
          lockpickLevel={save.gadgetLevels['lockpick'] || 1}
          onComplete={(ok) => {
            engineRef.current?.completeLockpick(activeDevice.id, ok);
            setActiveDevice(null);
            setOverlay('none');
          }}
          onCancel={() => {
            setActiveDevice(null);
            setOverlay('none');
          }}
        />
      )}

      {/* Pause Modal */}
      {overlay === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4">
          <div className="w-full max-w-sm bg-[#121824] border border-slate-700 rounded-lg p-6 shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-slate-100 uppercase tracking-wide mb-1">
              Heist Paused
            </h2>
            <p className="text-xs text-slate-400 mb-6">
              Level {levelNumber} · {engineRef.current?.blueprint.title}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setOverlay('none')}
                className="w-full py-2.5 bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] font-semibold text-sm rounded cursor-pointer"
              >
                Resume Heist
              </button>
              <button
                type="button"
                onClick={() => {
                  setRestartSeed((s) => s + 1);
                  setOverlay('none');
                }}
                className="w-full py-2.5 bg-[#1B2433] hover:bg-[#233044] text-slate-100 font-medium text-sm rounded cursor-pointer"
              >
                Restart Mission
              </button>
              <button
                type="button"
                onClick={onExitToHideout}
                className="w-full py-2.5 bg-[#1B2433] hover:bg-[#233044] text-slate-100 font-medium text-sm rounded cursor-pointer"
              >
                Return to Hideout
              </button>
              <button
                type="button"
                onClick={onExitToTitle}
                className="w-full py-2.5 bg-transparent hover:bg-slate-800/70 text-slate-400 hover:text-slate-200 text-sm rounded cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mission Complete / Victory Modal */}
      {overlay === 'victory' && summary && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-md bg-[#121824] border border-[#E5A93C]/50 rounded-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-3xl font-bold text-[#E5A93C] uppercase tracking-wide">
                Heist Completed
              </h2>
              <div className="flex items-center gap-1 text-2xl" aria-label={`${summary.stars} out of 3 stars`}>
                {[1, 2, 3].map((st) => (
                  <span key={st} className={st <= summary.stars ? 'text-[#E5A93C]' : 'text-slate-700'}>
                    ★
                  </span>
                ))}
              </div>
            </div>
            <p className="text-sm text-slate-300 mb-5">
              Level {summary.levelNumber}: {summary.missionTitle}{' '}
              {summary.perfectStealth ? '· Perfect Ghost Rating' : ''}
            </p>

            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="bg-[#0B0E14] border border-slate-800 rounded p-3">
                <div className="text-[11px] text-slate-400">Clear Time</div>
                <div className="font-mono-nums text-lg font-semibold text-slate-100">{summary.timeSeconds}s</div>
              </div>
              <div className="bg-[#0B0E14] border border-slate-800 rounded p-3">
                <div className="text-[11px] text-slate-400">Detections</div>
                <div className="font-mono-nums text-lg font-semibold text-slate-100">{summary.detections}</div>
              </div>
              <div className="bg-[#0B0E14] border border-slate-800 rounded p-3">
                <div className="text-[11px] text-slate-400">Valuables</div>
                <div className="font-mono-nums text-lg font-semibold text-[#E5A93C]">
                  {summary.lootCollected}/{summary.totalLoot}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm bg-[#0B0E14] border border-slate-800 rounded px-4 py-3 mb-5">
              <span className="text-slate-300">Total Payout Earned</span>
              <span className="font-mono-nums text-lg font-bold text-[#E5A93C]">
                +{summary.totalCoinsEarned.toLocaleString()} Coins
              </span>
            </div>

            {!summary.doubledByAd && (
              <button
                type="button"
                onClick={() => {
                  setAdMode('double');
                  setOverlay('ad_reward');
                }}
                className="w-full py-2.5 mb-3 bg-[#15282C] hover:bg-[#1B353B] border border-teal-500/40 text-teal-300 font-semibold text-sm rounded cursor-pointer"
              >
                Watch Optional Ad to Double Coins (+{summary.totalCoinsEarned.toLocaleString()})
              </button>
            )}

            <div className="flex items-center gap-3">
              {levelNumber < 100 && (
                <button
                  type="button"
                  data-start="true"
                  onClick={() => onNextMission(levelNumber + 1)}
                  className="flex-1 py-2.5 bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] font-bold text-sm rounded cursor-pointer"
                >
                  Next Mission (Level {levelNumber + 1})
                </button>
              )}
              <button
                type="button"
                onClick={onExitToHideout}
                className="px-4 py-2.5 bg-[#1B2433] hover:bg-[#233044] text-slate-100 text-sm font-medium rounded cursor-pointer"
              >
                Hideout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mission Failed Modal */}
      {overlay === 'failed' && summary && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-md bg-[#121824] border border-rose-500/45 rounded-lg p-6 shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-rose-400 uppercase tracking-wide mb-1">
              Mission Compromised
            </h2>
            <p className="text-sm text-slate-300 mb-5">
              {summary.failReason || 'Security intercepted your infiltration.'}
            </p>

            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="bg-[#0B0E14] border border-slate-800 rounded p-3">
                <div className="text-[11px] text-slate-400">Peak Alarm</div>
                <div className="font-mono-nums text-base font-semibold text-rose-400">
                  Stage {summary.alarmStageMax}
                </div>
              </div>
              <div className="bg-[#0B0E14] border border-slate-800 rounded p-3">
                <div className="text-[11px] text-slate-400">Loot Grabbed</div>
                <div className="font-mono-nums text-base font-semibold text-slate-100">
                  {summary.lootCollected}/{summary.totalLoot}
                </div>
              </div>
              <div className="bg-[#0B0E14] border border-slate-800 rounded p-3">
                <div className="text-[11px] text-slate-400">Time</div>
                <div className="font-mono-nums text-base font-semibold text-slate-100">{summary.timeSeconds}s</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setAdMode('retry');
                setOverlay('ad_reward');
              }}
              className="w-full py-2.5 mb-3 bg-[#15282C] hover:bg-[#1B353B] border border-teal-500/40 text-teal-300 font-semibold text-sm rounded cursor-pointer"
            >
              Watch Optional Ad for Instant Field Retry
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={() => {
                  setRestartSeed((s) => s + 1);
                  setOverlay('none');
                }}
                className="flex-1 py-2.5 bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] font-bold text-sm rounded cursor-pointer"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={onExitToHideout}
                className="px-4 py-2.5 bg-[#1B2433] hover:bg-[#233044] text-slate-100 text-sm font-medium rounded cursor-pointer"
              >
                Hideout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Optional Rewarded Ad Placement */}
      {overlay === 'ad_reward' && adMode && (
        <RewardedAdModal
          rewardLabel={adMode === 'double' ? '2x Mission Coins' : 'Instant Field Retry'}
          onDecline={() => {
            setOverlay(adMode === 'double' ? 'victory' : 'failed');
            setAdMode(null);
          }}
          onRewardEarned={() => {
            if (adMode === 'double' && summary) {
              onDoubleCoinsAd(summary.totalCoinsEarned);
              setSummary({
                ...summary,
                totalCoinsEarned: summary.totalCoinsEarned * 2,
                doubledByAd: true,
              });
              setOverlay('victory');
            } else if (adMode === 'retry') {
              engineRef.current?.grantFieldRetry();
              setOverlay('none');
            }
            setAdMode(null);
          }}
        />
      )}
    </div>
  );
};
