import React, { useState } from 'react';
import { ASSETS, CHAPTERS, GADGETS, WEAPONS } from '../game/catalog';
import { generateMissionBlueprint, getMissionMetadata } from '../game/levelGenerator';
import { SaveData } from '../game/types';

interface ChaptersViewProps {
  save: SaveData;
  onSelectMission: (levelNumber: number) => void;
  onToggleUnlockAll: () => void;
  onBack: () => void;
}

export const ChaptersView: React.FC<ChaptersViewProps> = ({
  save,
  onSelectMission,
  onToggleUnlockAll,
  onBack,
}) => {
  const initialChapter = Math.ceil(save.highestUnlockedLevel / 10);
  const [selectedChapterId, setSelectedChapterId] = useState(initialChapter);
  const chapter = CHAPTERS[selectedChapterId - 1];

  const startLevel = (selectedChapterId - 1) * 10 + 1;
  const levels = Array.from({ length: 10 }, (_, idx) => startLevel + idx);

  return (
    <div className="w-full h-full flex flex-col bg-[#0B0E14] text-slate-100 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800 bg-[#0E131D] shrink-0">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-1.5 text-sm bg-[#161F2E] hover:bg-[#1F2B40] border border-slate-700 rounded text-slate-200 cursor-pointer"
          >
            Back
          </button>
          <h1 className="font-display text-2xl font-bold tracking-wide text-slate-100">
            All Chapters &amp; 100 Levels
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onToggleUnlockAll}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap ${
              save.settings.sandboxUnlockAll
                ? 'bg-[#38B2AC] text-[#0B0E14] border-teal-300'
                : 'bg-[#161F2E] hover:bg-[#1F2B40] text-slate-200 border-slate-700'
            }`}
          >
            {save.settings.sandboxUnlockAll ? 'All 100 Levels Unlocked' : 'Unlock All 100 Levels'}
          </button>
          <div className="text-sm font-mono-nums text-[#E5A93C] whitespace-nowrap">
            {save.coins.toLocaleString()} Coins
          </div>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
        {/* Left: All 10 Chapters List */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-800 overflow-y-auto custom-scroll bg-[#0C1018] p-4 space-y-2">
          {CHAPTERS.map((ch) => {
            const chStart = (ch.id - 1) * 10 + 1;
            const cleared = Array.from({ length: 10 }, (_, i) => chStart + i).filter(
              (l) => save.missionRecords[l]?.completed
            ).length;
            const unlocked = save.settings.sandboxUnlockAll || save.highestUnlockedLevel >= chStart;
            const active = ch.id === selectedChapterId;

            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedChapterId(ch.id)}
                className={`w-full text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#172133] border-[#E5A93C]/70'
                    : 'bg-[#101622] border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className="font-mono-nums text-[#E5A93C]">
                    Chapter {ch.id} · Levels {chStart}–{chStart + 9}
                  </span>
                  <span className="font-mono-nums text-slate-400">
                    {unlocked ? `${cleared}/10` : 'Locked'}
                  </span>
                </div>
                <div className="font-semibold text-sm text-slate-100">{ch.title}</div>
                <div className="text-xs text-slate-400 truncate">{ch.subtitle}</div>
              </button>
            );
          })}
        </aside>

        {/* Right: Selected Chapter Banner + 10 Mission Grid */}
        <main className="lg:col-span-8 overflow-y-auto custom-scroll p-6">
          {/* Chapter Banner */}
          <div className="relative rounded-lg overflow-hidden border border-slate-800 mb-6">
            <img
              src={ASSETS.cityNoir}
              alt={`${chapter.title} city backdrop`}
              referrerPolicy="no-referrer"
              className="w-full h-44 object-cover opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E14]/95 via-[#0B0E14]/75 to-transparent p-6 flex flex-col justify-end">
              <div className="text-xs font-mono-nums text-[#E5A93C] mb-1">
                Chapter {chapter.id} · {chapter.setting}
              </div>
              <h2 className="font-display text-3xl font-bold text-slate-100 mb-1">{chapter.title}</h2>
              <p className="text-xs text-slate-300 max-w-xl leading-relaxed">{chapter.storyIntro}</p>
            </div>
          </div>

          {/* Introduced Mechanics Metadata Line (Unboxed) */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 mb-5">
            <span>
              Security: <strong className="text-slate-200 font-medium">{chapter.securityIntroduced.join(', ')}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Opposition: <strong className="text-slate-200 font-medium">{chapter.enemiesIntroduced.join(', ')}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Chapter Bonus: <strong className="text-[#E5A93C] font-mono-nums">+{chapter.completionBonus} Coins</strong>
            </span>
          </div>

          {/* 10 Missions Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {levels.map((lvl) => {
              const meta = getMissionMetadata(lvl);
              const record = save.missionRecords[lvl];
              const unlocked = save.settings.sandboxUnlockAll || lvl <= save.highestUnlockedLevel;

              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectMission(lvl)}
                  className={`text-left p-4 rounded-md border transition-colors ${
                    unlocked
                      ? 'bg-[#121926] border-slate-800 hover:border-[#E5A93C]/70 cursor-pointer'
                      : 'bg-[#0E131D] border-slate-800/50 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-mono-nums text-slate-400">
                      Level {lvl} · {meta.codename}
                    </span>
                    <span className="font-mono-nums text-[#E5A93C]">
                      {record?.completed ? '★'.repeat(record.stars) + '☆'.repeat(3 - record.stars) : unlocked ? 'Ready' : 'Locked'}
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-slate-100 mb-0.5">{meta.title}</div>
                  <div className="text-xs text-slate-400 truncate mb-2">{meta.locationName}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="truncate max-w-[180px] text-amber-200/90">Target: {meta.targetItemName}</span>
                    <span className="font-mono-nums">+{meta.baseRewardCoins}c</span>
                  </div>
                </button>
              );
            })}
          </div>
        </main>
      </div>
    </div>
  );
};

interface MissionBriefingProps {
  levelNumber: number;
  save: SaveData;
  onDeploy: () => void;
  onOpenArmory: () => void;
  onBack: () => void;
}

export const MissionBriefingView: React.FC<MissionBriefingProps> = ({
  levelNumber,
  save,
  onDeploy,
  onOpenArmory,
  onBack,
}) => {
  const bp = generateMissionBlueprint(levelNumber);
  const chapter = CHAPTERS[bp.chapterId - 1];
  const weapon = WEAPONS.find((w) => w.id === save.equippedWeapon) || WEAPONS[0];
  const gadgets = save.equippedGadgets
    .map((id) => GADGETS.find((g) => g.id === id))
    .filter((g): g is NonNullable<typeof g> => Boolean(g));

  const deviceSummary = Array.from(new Set(bp.devices.map((d) => d.type.replace(/_/g, ' '))));
  const enemySummary = Array.from(new Set(bp.enemies.map((e) => e.type.replace(/_/g, ' '))));

  return (
    <div className="w-full h-full flex flex-col bg-[#0B0E14] text-slate-100 overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0E131D] shrink-0">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-1.5 text-sm bg-[#161F2E] hover:bg-[#1F2B40] border border-slate-700 rounded text-slate-200 cursor-pointer"
          >
            Back
          </button>
          <div>
            <span className="text-xs font-mono-nums text-[#E5A93C]">
              Chapter {bp.chapterId} · Level {bp.levelNumber}
            </span>
            <h1 className="font-display text-2xl font-bold text-slate-100 leading-tight">{bp.title}</h1>
          </div>
        </div>
        <button
          type="button"
          data-start="true"
          onClick={onDeploy}
          className="px-6 py-2.5 bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] font-display font-bold text-lg tracking-wider uppercase rounded cursor-pointer"
        >
          Deploy to Heist
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-6 md:p-8 max-w-5xl w-full mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Primary Target & Sandbox Approaches */}
          <div className="md:col-span-7 space-y-6">
            <div>
              <div className="text-xs text-slate-400 mb-1">
                {bp.locationName} · {chapter.setting}
              </div>
              <h2 className="font-display text-3xl font-bold text-[#E5A93C] mb-3">
                Primary Target: {bp.targetItemName}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">{bp.briefing}</p>
            </div>

            <div className="bg-[#121926] border border-slate-800 rounded-md p-5">
              <h3 className="text-sm font-semibold text-slate-100 mb-3">Sandbox Infiltration Routes</h3>
              <ul className="space-y-2 text-sm text-slate-300">
                {bp.approachHints.map((hint, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono-nums text-xs text-[#38B2AC] mt-0.5">0{idx + 1}.</span>
                    <span>{hint}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-[#121926] border border-slate-800 rounded-md p-4">
                <div className="text-xs text-slate-400 mb-1">Security Systems</div>
                <div className="text-sm text-slate-200 capitalize">{deviceSummary.join(' · ')}</div>
              </div>
              <div className="bg-[#121926] border border-slate-800 rounded-md p-4">
                <div className="text-xs text-slate-400 mb-1">Detected Patrols</div>
                <div className="text-sm text-slate-200 capitalize">
                  {bp.enemies.length} Hostiles ({enemySummary.join(', ')})
                </div>
              </div>
            </div>
          </div>

          {/* Loadout & Contract Terms */}
          <div className="md:col-span-5 space-y-5">
            <div className="bg-[#121926] border border-slate-800 rounded-md p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-100">Active Loadout</h3>
                <button
                  type="button"
                  onClick={onOpenArmory}
                  className="text-xs text-[#E5A93C] hover:underline cursor-pointer"
                >
                  Change Gear
                </button>
              </div>

              <div className="mb-4">
                <div className="text-xs text-slate-400 mb-1">Weapon / Takedown</div>
                <div className="text-sm font-semibold text-slate-100">
                  {weapon.name} <span className="text-xs text-slate-400 font-normal">· {weapon.role}</span>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-400 mb-2">Equipped Gadgets</div>
                <div className="space-y-1.5">
                  {gadgets.map((g, i) => (
                    <div key={g.id} className="flex items-center justify-between text-xs bg-[#0B0E14] px-3 py-2 rounded border border-slate-800">
                      <span className="text-slate-200 font-medium">
                        [{i + 1}] {g.name}
                      </span>
                      <span className="font-mono-nums text-[#38B2AC]">Lv {save.gadgetLevels[g.id] || 1}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-[#121926] border border-slate-800 rounded-md p-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Base Payout</span>
                <span className="font-mono-nums text-[#E5A93C] font-semibold">
                  {bp.baseRewardCoins.toLocaleString()} Coins
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Valuables on Site</span>
                <span className="font-mono-nums text-slate-200">{bp.loot.length} Items</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Par Time</span>
                <span className="font-mono-nums text-slate-200">{bp.parTimeSeconds}s</span>
              </div>
              <div className="pt-2 border-t border-slate-800 text-xs text-slate-300">
                Optional Bonus: <span className="text-teal-300">{bp.optionalObjective}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
