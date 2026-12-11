import React, { useEffect, useState } from 'react';
import { SecurityDevice } from '../game/types';

interface HackingMinigameProps {
  device: SecurityDevice;
  mainframeLevel: number;
  onComplete: (success: boolean) => void;
  onCancel: () => void;
}

export const HackingMinigameModal: React.FC<HackingMinigameProps> = ({
  device,
  mainframeLevel,
  onComplete,
  onCancel,
}) => {
  const totalPhases = Math.min(4, 2 + Math.floor(device.difficulty / 2));
  const [phase, setPhase] = useState(0);
  const [cursor, setCursor] = useState(10);
  const [dir, setDir] = useState(1);
  const [targetStart, setTargetStart] = useState(38);
  const [mistakes, setMistakes] = useState(0);

  const zoneWidth = Math.min(34, Math.max(14, 26 - device.difficulty * 2 + mainframeLevel * 3));
  const speed = Math.max(38, 62 + device.difficulty * 14 - mainframeLevel * 6);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setCursor((prev) => {
        let next = prev + dir * speed * dt;
        if (next >= 98) {
          next = 98;
          setDir(-1);
        } else if (next <= 2) {
          next = 2;
          setDir(1);
        }
        return next;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [dir, speed]);

  const attemptLock = () => {
    if (cursor >= targetStart && cursor <= targetStart + zoneWidth) {
      if (phase + 1 >= totalPhases) {
        onComplete(true);
      } else {
        setPhase((p) => p + 1);
        setTargetStart(18 + ((phase * 29 + 33) % Math.max(20, 74 - zoneWidth)));
      }
    } else {
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      if (nextMistakes >= 2) {
        onComplete(false);
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'Enter' || e.key.toLowerCase() === 'e') {
        e.preventDefault();
        attemptLock();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-[#121824] border border-teal-500/40 rounded-lg p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-2xl font-bold tracking-wide text-[#38B2AC] uppercase">
            Signal Intrusion
          </h2>
          <span className="font-mono-nums text-xs text-slate-400">
            Phase {phase + 1} / {totalPhases}
          </span>
        </div>
        <p className="text-sm text-slate-300 mb-5">
          Target: <span className="text-slate-100 font-medium">{device.label}</span> ({device.circuitId}). Lock the signal pulse inside the teal frequency window.
        </p>

        {/* Signal Bar */}
        <div className="relative h-12 bg-[#0A0E16] border border-slate-700 rounded overflow-hidden mb-5">
          <div
            className="absolute top-0 bottom-0 bg-[#38B2AC]/30 border-x-2 border-[#38B2AC]"
            style={{ left: `${targetStart}%`, width: `${zoneWidth}%` }}
          />
          <div
            className="absolute top-1 bottom-1 w-2 bg-[#E5A93C] rounded-sm shadow-[0_0_12px_#E5A93C]"
            style={{ left: `calc(${cursor}% - 4px)` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 mb-5">
          <span>Strikes: {mistakes} / 2</span>
          <span>Press Space or Click Lock</span>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm text-slate-300 hover:text-white bg-slate-800 rounded cursor-pointer"
          >
            Abort
          </button>
          <button
            type="button"
            onClick={attemptLock}
            className="px-5 py-2 text-sm font-semibold text-[#0B0E14] bg-[#38B2AC] hover:bg-teal-400 rounded cursor-pointer"
          >
            Lock Signal
          </button>
        </div>
      </div>
    </div>
  );
};

interface LockpickMinigameProps {
  device: SecurityDevice;
  lockpickLevel: number;
  onComplete: (success: boolean) => void;
  onCancel: () => void;
}

export const LockpickMinigameModal: React.FC<LockpickMinigameProps> = ({
  device,
  lockpickLevel,
  onComplete,
  onCancel,
}) => {
  const totalPins = Math.min(4, 2 + Math.ceil(device.difficulty / 2));
  const [activePin, setActivePin] = useState(0);
  const [pinHeight, setPinHeight] = useState(20);
  const [dir, setDir] = useState(1);
  const [slips, setSlips] = useState(0);

  const sweetTop = 42;
  const sweetSpan = Math.min(34, 18 + lockpickLevel * 3.5);
  const pinSpeed = Math.max(55, 92 + device.difficulty * 12 - lockpickLevel * 7);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setPinHeight((prev) => {
        let next = prev + dir * pinSpeed * dt;
        if (next >= 92) {
          next = 92;
          setDir(-1);
        } else if (next <= 8) {
          next = 8;
          setDir(1);
        }
        return next;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [dir, pinSpeed]);

  const setPin = () => {
    if (pinHeight >= sweetTop && pinHeight <= sweetTop + sweetSpan) {
      if (activePin + 1 >= totalPins) {
        onComplete(true);
      } else {
        setActivePin((p) => p + 1);
      }
    } else {
      const nextSlips = slips + 1;
      setSlips(nextSlips);
      if (nextSlips >= 2) {
        onComplete(false);
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'Enter' || e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setPin();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-[#121824] border border-[#E5A93C]/45 rounded-lg p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-2xl font-bold tracking-wide text-[#E5A93C] uppercase">
            Pin Tumbler Lockpick
          </h2>
          <span className="font-mono-nums text-xs text-slate-400">
            Pin {activePin + 1} / {totalPins}
          </span>
        </div>
        <p className="text-sm text-slate-300 mb-5">
          Set each brass pin inside the golden shear line on <span className="text-slate-100">{device.label}</span>.
        </p>

        <div className="flex items-end justify-center gap-5 h-36 bg-[#0A0E16] border border-slate-700 rounded p-4 mb-5 relative">
          {/* Shear line zone */}
          <div
            className="absolute left-0 right-0 bg-[#E5A93C]/18 border-y border-[#E5A93C]/70 pointer-events-none"
            style={{ bottom: `${sweetTop}%`, height: `${sweetSpan}%` }}
          />
          {Array.from({ length: totalPins }).map((_, idx) => {
            const set = idx < activePin;
            const current = idx === activePin;
            const h = set ? sweetTop + sweetSpan / 2 : current ? pinHeight : 18;
            return (
              <div key={idx} className="relative w-9 h-full bg-slate-900/90 border border-slate-700 rounded-sm">
                <div
                  className={`absolute left-1 right-1 h-6 rounded-sm transition-colors ${
                    set ? 'bg-emerald-500' : current ? 'bg-[#E5A93C]' : 'bg-slate-600'
                  }`}
                  style={{ bottom: `calc(${h}% - 12px)` }}
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 mb-5">
          <span>Slips: {slips} / 2</span>
          <span>Press Space or Click Set Pin</span>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm text-slate-300 hover:text-white bg-slate-800 rounded cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={setPin}
            className="px-5 py-2 text-sm font-semibold text-[#0B0E14] bg-[#E5A93C] hover:bg-amber-400 rounded cursor-pointer"
          >
            Set Pin
          </button>
        </div>
      </div>
    </div>
  );
};

interface RewardedAdModalProps {
  rewardLabel: string;
  onRewardEarned: () => void;
  onDecline: () => void;
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  rewardLabel,
  onRewardEarned,
  onDecline,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(3);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-md bg-[#121824] border border-slate-700 rounded-lg p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-mono-nums text-slate-400">AdMob Rewarded Test Placement</span>
          <span className="text-xs font-mono-nums text-[#E5A93C]">
            {secondsLeft > 0 ? `${secondsLeft}s remaining` : 'Reward Ready'}
          </span>
        </div>

        <div className="bg-[#0A0E16] border border-slate-800 rounded p-5 text-center mb-5">
          <p className="font-display text-2xl font-bold text-slate-100 tracking-wide mb-1">
            Sponsored Syndicate Drop
          </p>
          <p className="text-sm text-slate-400">
            Optional rewarded test placement for Google Play / AdMob integration. You may decline at any time.
          </p>
          <div className="mt-4 h-2 bg-slate-800 rounded overflow-hidden">
            <div
              className="h-full bg-[#E5A93C] transition-all duration-700"
              style={{ width: `${((3 - secondsLeft) / 3) * 100}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onDecline}
            className="px-4 py-2 text-sm text-slate-300 hover:text-white bg-slate-800 rounded cursor-pointer"
          >
            Decline
          </button>
          <button
            type="button"
            disabled={secondsLeft > 0}
            onClick={onRewardEarned}
            className={`px-5 py-2 text-sm font-semibold rounded transition-colors ${
              secondsLeft > 0
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                : 'bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] cursor-pointer'
            }`}
          >
            {secondsLeft > 0 ? `Wait ${secondsLeft}s` : `Claim: ${rewardLabel}`}
          </button>
        </div>
      </div>
    </div>
  );
};
