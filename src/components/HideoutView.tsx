import React, { useState } from 'react';
import {
  ASSETS,
  computeHideoutSecurityRating,
  getHideoutUpgradeCost,
  HIDEOUT_ROOMS,
  HIDEOUT_UPGRADES,
} from '../game/catalog';
import { HideoutRoomId, SaveData } from '../game/types';

interface HideoutViewProps {
  save: SaveData;
  onUpgradeHideout: (upgradeId: string) => void;
  onOpenChapters: () => void;
  onOpenArmory: () => void;
  onOpenAchievements: () => void;
  onStartTraining: () => void;
  onBack: () => void;
}

export const HideoutView: React.FC<HideoutViewProps> = ({
  save,
  onUpgradeHideout,
  onOpenChapters,
  onOpenArmory,
  onOpenAchievements,
  onStartTraining,
  onBack,
}) => {
  const [selectedRoom, setSelectedRoom] = useState<HideoutRoomId>('operations');
  const [raidTestResult, setRaidTestResult] = useState<string | null>(null);

  const securityRating = computeHideoutSecurityRating(save);
  const roomMeta = HIDEOUT_ROOMS.find((r) => r.id === selectedRoom) || HIDEOUT_ROOMS[0];
  const sortedUpgrades = [...HIDEOUT_UPGRADES].sort((a, b) => {
    const aMatch = a.room === selectedRoom ? 0 : 1;
    const bMatch = b.room === selectedRoom ? 0 : 1;
    return aMatch - bMatch;
  });

  const handleRoomAction = (room: HideoutRoomId) => {
    if (room === 'operations' || room === 'mission_table') onOpenChapters();
    else if (room === 'gadget_lab' || room === 'weapon_storage' || room === 'upgrade_workshop') onOpenArmory();
    else if (room === 'collection_display') onOpenAchievements();
    else if (room === 'training_area') onStartTraining();
  };

  const runDefenseDrill = () => {
    if (securityRating >= 100) {
      setRaidTestResult(`Bunker Defense Rating ${securityRating}: Meridian strike teams repelled cleanly before outer bulkhead.`);
    } else if (securityRating >= 55) {
      setRaidTestResult(`Bunker Defense Rating ${securityRating}: Perimeter traps slowed breach, recommend upgrading lasers & blast doors.`);
    } else {
      setRaidTestResult(`Bunker Defense Rating ${securityRating}: Vulnerable to Meridian sweep teams! Invest coins in Security Monitoring upgrades.`);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#0B0E14] text-slate-100 overflow-hidden">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800/90 bg-[#0E131D] shrink-0">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-1.5 text-sm bg-[#161F2E] hover:bg-[#1F2B40] border border-slate-700 rounded text-slate-200 cursor-pointer whitespace-nowrap"
          >
            Back
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold tracking-wide text-slate-100 truncate">
              Underground Thief Hideout
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-6 text-sm shrink-0">
          <div className="hidden sm:block text-slate-400">
            Security Rating:{' '}
            <span className="font-mono-nums font-semibold text-[#38B2AC]">{securityRating}</span>
          </div>
          <div className="text-slate-400">
            Vault Coins:{' '}
            <span className="font-mono-nums font-semibold text-[#E5A93C]">{save.coins.toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={onOpenChapters}
            className="px-4 py-2 bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] font-semibold text-sm rounded cursor-pointer whitespace-nowrap"
          >
            Plan Heist
          </button>
        </div>
      </div>

      {/* Main Split: Interactive Cutaway Bunker Left + Room Inspector / Upgrades Right */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
        {/* Left: Interactive Architectural Cutaway Canvas */}
        <div className="lg:col-span-7 relative bg-[#080B10] border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col min-h-[300px]">
          <div className="relative flex-1 overflow-hidden">
            <img
              src={ASSETS.hideoutBackdrop}
              alt="Underground thief hideout architectural cross-section"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14]/90 via-transparent to-[#0B0E14]/35 pointer-events-none" />

            {/* Interactive Room Hotspots */}
            {HIDEOUT_ROOMS.map((room) => {
              const active = room.id === selectedRoom;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelectedRoom(room.id)}
                  style={{ left: `${room.hotspotX}%`, top: `${room.hotspotY}%` }}
                  aria-label={`Inspect ${room.name}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap border ${
                    active
                      ? 'bg-[#E5A93C] text-[#0B0E14] border-amber-200 scale-105 shadow-[0_0_16px_rgba(229,169,60,0.5)] z-20'
                      : 'bg-[#0B0E14]/85 text-slate-200 border-slate-600/80 hover:border-[#E5A93C] z-10'
                  }`}
                >
                  {room.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Room Quick-Selector Strip (Accessible keyboard/mobile access to all 11 rooms) */}
          <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 bg-[#0D121B] border-t border-slate-800 custom-scroll">
            {HIDEOUT_ROOMS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoom(r.id)}
                className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  r.id === selectedRoom
                    ? 'bg-[#1D283A] text-[#E5A93C] border border-[#E5A93C]/50'
                    : 'text-slate-400 hover:text-slate-200 bg-[#121824]'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Selected Room Details, Trophy Case, & Bunker Security Upgrades */}
        <div className="lg:col-span-5 overflow-y-auto p-6 custom-scroll bg-[#0E131D]">
          <div className="mb-6">
            <div className="text-xs text-[#E5A93C] font-medium mb-1">{roomMeta.subtitle}</div>
            <h2 className="font-display text-3xl font-bold text-slate-100 mb-2">{roomMeta.name}</h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-4">{roomMeta.description}</p>

            <div className="flex flex-wrap items-center gap-3">
              {roomMeta.actionLabel && (
                <button
                  type="button"
                  onClick={() => handleRoomAction(roomMeta.id)}
                  className="px-4 py-2 bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] font-semibold text-sm rounded cursor-pointer"
                >
                  {roomMeta.actionLabel}
                </button>
              )}
              {selectedRoom === 'security_monitoring' && (
                <button
                  type="button"
                  onClick={runDefenseDrill}
                  className="px-4 py-2 bg-[#16282E] hover:bg-[#1E363E] border border-teal-500/40 text-teal-300 text-sm font-medium rounded cursor-pointer"
                >
                  Test Bunker Raid Defense
                </button>
              )}
            </div>

            {raidTestResult && selectedRoom === 'security_monitoring' && (
              <p className="mt-3 text-xs text-teal-300 bg-[#0B161A] border border-teal-500/30 rounded p-3">
                {raidTestResult}
              </p>
            )}
          </div>

          {/* Trophy Collection Display when viewing Trophy / Collection room */}
          {(selectedRoom === 'trophy_room' || selectedRoom === 'collection_display') && (
            <div className="mb-6 border-t border-slate-800 pt-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-200">Stolen Artifact Cases</h3>
                <span className="font-mono-nums text-xs text-slate-400">
                  {save.collectedTrophies.length} Claimed · ${save.totalLootValue.toLocaleString()} Total Value
                </span>
              </div>
              {save.collectedTrophies.length === 0 ? (
                <p className="text-xs text-slate-400 bg-[#0B0E14] border border-slate-800 rounded p-4">
                  Complete your first heist to mount stolen diamonds, rare jewels, and artifacts in the vault display.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {save.collectedTrophies.map((trophy) => (
                    <div
                      key={trophy}
                      className="bg-[#0B0E14] border border-[#E5A93C]/30 rounded px-3 py-2.5 text-xs font-medium text-amber-200"
                    >
                      {trophy}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Hideout Defense & Facility Upgrades */}
          <div className="border-t border-slate-800 pt-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-200">Hideout Security &amp; Upgrades</h3>
              <span className="text-xs text-slate-400">All 7 Systems</span>
            </div>

            <div className="space-y-3">
              {sortedUpgrades.map((upg) => {
                const lvl = save.hideoutUpgrades[upg.id] || 0;
                const maxed = lvl >= upg.maxLevel;
                const cost = getHideoutUpgradeCost(upg, lvl);
                const canAfford = save.coins >= cost;
                const isRoomFocus = upg.room === selectedRoom;
                return (
                  <div
                    key={upg.id}
                    className={`bg-[#121926] border rounded-md p-3.5 flex items-start justify-between gap-4 ${
                      isRoomFocus ? 'border-[#E5A93C]/50' : 'border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                        <span>{upg.name}</span>
                        <span className="text-xs font-mono-nums text-[#38B2AC]">
                          Lv {lvl}/{upg.maxLevel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{upg.description}</p>
                      <div className="text-xs text-[#E5A93C]/90 mt-1.5">{upg.bonusText}</div>
                    </div>
                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => onUpgradeHideout(upg.id)}
                      className={`px-3.5 py-2 rounded text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                        maxed
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : canAfford
                            ? 'bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] cursor-pointer'
                            : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'Maxed' : `${cost.toLocaleString()} Coins`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
