import React, { useState } from 'react';
import {
  ACHIEVEMENTS,
  DAILY_REWARDS,
  GADGETS,
  getGadgetUpgradeCost,
  getWeaponUpgradeCost,
  WEAPONS,
} from '../game/catalog';
import { exportSaveJson } from '../game/rules';
import { GadgetId, SaveData, WeaponId } from '../game/types';
import { RewardedAdModal } from './MinigameModals';

interface ArmoryViewProps {
  save: SaveData;
  onBuyOrUpgradeGadget: (id: GadgetId) => void;
  onToggleEquipGadget: (id: GadgetId) => void;
  onBuyOrUpgradeWeapon: (id: WeaponId) => void;
  onEquipWeapon: (id: WeaponId) => void;
  onRewardedCoinGrant: (amount: number) => void;
  onBack: () => void;
}

export const ArmoryView: React.FC<ArmoryViewProps> = ({
  save,
  onBuyOrUpgradeGadget,
  onToggleEquipGadget,
  onBuyOrUpgradeWeapon,
  onEquipWeapon,
  onRewardedCoinGrant,
  onBack,
}) => {
  const [tab, setTab] = useState<'gadgets' | 'weapons' | 'coins'>('gadgets');
  const [showAd, setShowAd] = useState(false);

  const activeWeapon = WEAPONS.find((w) => w.id === save.equippedWeapon) || WEAPONS[0];
  const activeWeaponLvl = save.weaponLevels[activeWeapon.id] || 1;
  const activeGadgets = save.equippedGadgets
    .map((id) => GADGETS.find((g) => g.id === id))
    .filter((g): g is NonNullable<typeof g> => Boolean(g));

  return (
    <div className="w-full h-full flex flex-col bg-[#0B0E14] text-slate-100 overflow-hidden">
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
            Weapon Build &amp; Gadget Shop
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 p-1 bg-[#141B29] rounded-md border border-slate-800">
            <button
              type="button"
              onClick={() => setTab('gadgets')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                tab === 'gadgets' ? 'bg-[#E5A93C] text-[#0B0E14]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Gadgets ({save.unlockedGadgets.length}/{GADGETS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('weapons')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                tab === 'weapons' ? 'bg-[#E5A93C] text-[#0B0E14]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Weapons ({save.unlockedWeapons.length}/{WEAPONS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('coins')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                tab === 'coins' ? 'bg-[#E5A93C] text-[#0B0E14]' : 'text-slate-300 hover:text-white'
              }`}
            >
              Coin Vault
            </button>
          </div>

          <div className="font-mono-nums text-sm font-semibold text-[#E5A93C] whitespace-nowrap">
            {save.coins.toLocaleString()} Coins
          </div>
        </div>
      </div>

      {/* Active Weapon Build & Gadget Loadout Strip */}
      <div className="px-6 py-3 border-b border-slate-800/80 bg-[#0C1018] shrink-0">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-slate-400">Active Weapon Build:</span>
            <span className="font-semibold text-[#E5A93C]">
              {activeWeapon.name} (Lv {activeWeaponLvl}/{activeWeapon.maxLevel})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-slate-400">Equipped Hotbar:</span>
            {activeGadgets.map((g, i) => (
              <span key={g.id} className="font-mono-nums text-slate-200">
                [{i + 1}] {g.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-6 max-w-6xl w-full mx-auto">
        {tab === 'gadgets' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GADGETS.map((g) => {
              const unlocked = save.unlockedGadgets.includes(g.id);
              const lvl = save.gadgetLevels[g.id] || 0;
              const equipped = save.equippedGadgets.includes(g.id);
              const maxed = lvl >= g.maxLevel;
              const cost = unlocked ? getGadgetUpgradeCost(g, lvl) : g.cost;
              const canAfford = save.coins >= cost;

              return (
                <div
                  key={g.id}
                  className="bg-[#121926] border border-slate-800 rounded-md p-4 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h2 className="text-base font-semibold text-slate-100">{g.name}</h2>
                      <span className="font-mono-nums text-xs text-[#38B2AC]">
                        {unlocked ? `Level ${lvl}/${g.maxLevel}` : `Ch. ${g.unlockChapter} Tech`}
                      </span>
                    </div>
                    <div className="text-xs text-[#E5A93C] mb-2">{g.role}</div>
                    <p className="text-xs text-slate-300 leading-relaxed mb-2">{g.description}</p>
                    <div className="text-[11px] text-slate-400">{g.upgradeBenefit}</div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onToggleEquipGadget(g.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                          equipped
                            ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                            : 'bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        {equipped ? 'Equipped in Hotbar' : 'Equip to Hotbar'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">Locked Gadget</span>
                    )}

                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => onBuyOrUpgradeGadget(g.id)}
                      className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors ${
                        maxed
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : canAfford
                            ? 'bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] cursor-pointer'
                            : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {maxed
                        ? 'Max Level'
                        : unlocked
                          ? `Upgrade · ${cost.toLocaleString()}c`
                          : `Unlock · ${cost.toLocaleString()}c`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'weapons' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {WEAPONS.map((w) => {
              const unlocked = save.unlockedWeapons.includes(w.id);
              const lvl = save.weaponLevels[w.id] || 0;
              const equipped = save.equippedWeapon === w.id;
              const maxed = lvl >= w.maxLevel;
              const cost = unlocked ? getWeaponUpgradeCost(w, lvl) : w.cost;
              const canAfford = save.coins >= cost;
              const boost = Math.max(0, lvl - 1) * 4;

              return (
                <div key={w.id} className="bg-[#121926] border border-slate-800 rounded-md p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h2 className="text-base font-semibold text-slate-100">{w.name}</h2>
                      <span className="text-xs font-mono-nums text-[#38B2AC]">
                        {w.nonLethal ? 'Non-Lethal' : 'Suppressed Lethal'} · {unlocked ? `Lv ${lvl}/${w.maxLevel}` : 'Locked'}
                      </span>
                    </div>
                    <div className="text-xs text-[#E5A93C] mb-2">{w.role}</div>
                    <p className="text-xs text-slate-300 mb-4">{w.description}</p>

                    {/* 6 Upgradeable Weapon Attributes */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                      {[
                        ['Accuracy', Math.min(100, w.baseStats.accuracy + boost)],
                        ['Range', Math.min(100, Math.round((w.baseStats.range / 4) + boost))],
                        ['Reload', Math.min(100, w.baseStats.reload + boost)],
                        ['Noise Red.', Math.min(100, w.baseStats.noiseReduction + boost)],
                        ['Capacity', w.baseStats.capacity >= 99 ? 100 : Math.min(100, (w.baseStats.capacity + lvl) * 10)],
                        ['Effect.', Math.min(100, w.baseStats.effectiveness + boost)],
                      ].map(([label, val]) => (
                        <div key={label as string}>
                          <div className="flex justify-between text-slate-400 mb-0.5">
                            <span>{label}</span>
                            <span className="font-mono-nums text-slate-200">{val}</span>
                          </div>
                          <div className="h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                            <div className="h-full bg-[#E5A93C]" style={{ width: `${val}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onEquipWeapon(w.id)}
                        className={`px-3.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                          equipped
                            ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                            : 'bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        {equipped ? 'Equipped' : 'Equip Weapon'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">Chapter {w.unlockChapter} Armory</span>
                    )}

                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => onBuyOrUpgradeWeapon(w.id)}
                      className={`px-4 py-1.5 text-xs font-semibold rounded ${
                        maxed
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : canAfford
                            ? 'bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] cursor-pointer'
                            : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {maxed
                        ? 'Max Level'
                        : unlocked
                          ? `Upgrade · ${cost.toLocaleString()}c`
                          : `Unlock · ${cost.toLocaleString()}c`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'coins' && (
          <div className="max-w-2xl space-y-4">
            <div className="bg-[#121926] border border-teal-500/35 rounded-md p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100 mb-1">Optional Rewarded Ad Drop</h2>
                <p className="text-xs text-slate-300">
                  Watch an optional AdMob test placement to receive +300 Vault Coins. Never forced, decline anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAd(true)}
                className="px-4 py-2 bg-[#38B2AC] hover:bg-teal-400 text-[#0B0E14] font-semibold text-xs rounded cursor-pointer whitespace-nowrap"
              >
                Watch Ad (+300c)
              </button>
            </div>
            <div className="bg-[#121926] border border-slate-800 rounded-md p-5 text-xs text-slate-400 leading-relaxed">
              Earn coins cleanly through gameplay: complete missions, steal all secondary valuables, maintain Perfect Stealth (zero detections), claim Daily Login rewards, and unlock Syndicate Achievements.
            </div>
          </div>
        )}
      </div>

      {showAd && (
        <RewardedAdModal
          rewardLabel="+300 Vault Coins"
          onDecline={() => setShowAd(false)}
          onRewardEarned={() => {
            onRewardedCoinGrant(300);
            setShowAd(false);
          }}
        />
      )}
    </div>
  );
};

interface AchievementsViewProps {
  save: SaveData;
  canClaimDaily: boolean;
  onClaimDaily: () => void;
  onClaimAchievement: (id: string) => void;
  onBack: () => void;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  save,
  canClaimDaily,
  onClaimDaily,
  onClaimAchievement,
  onBack,
}) => {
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
          <h1 className="font-display text-2xl font-bold tracking-wide text-slate-100">
            Achievements &amp; Daily Rewards
          </h1>
        </div>
        <div className="font-mono-nums text-sm font-semibold text-[#E5A93C]">
          {save.coins.toLocaleString()} Coins
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-6 max-w-5xl w-full mx-auto space-y-6">
        {/* Daily Login Streak */}
        <div className="bg-[#121926] border border-slate-800 rounded-md p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Daily Syndicate Stipend</h2>
              <p className="text-xs text-slate-400">Current Streak: Day {save.dailyStreak} / 7</p>
            </div>
            <button
              type="button"
              disabled={!canClaimDaily}
              onClick={onClaimDaily}
              className={`px-4 py-2 text-xs font-semibold rounded ${
                canClaimDaily
                  ? 'bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {canClaimDaily ? 'Claim Today’s Bonus' : 'Claimed Today'}
            </button>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {DAILY_REWARDS.map((amt, i) => {
              const reached = i < save.dailyStreak;
              return (
                <div
                  key={i}
                  className={`p-2.5 rounded border text-center ${
                    reached ? 'bg-[#1D283A] border-[#E5A93C]/50 text-[#E5A93C]' : 'bg-[#0B0E14] border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="text-[10px]">Day {i + 1}</div>
                  <div className="font-mono-nums text-xs font-bold mt-0.5">{amt}c</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Achievements List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ACHIEVEMENTS.map((ach) => {
            const earned = ach.check(save);
            const claimed = save.claimedAchievements.includes(ach.id);
            return (
              <div key={ach.id} className="bg-[#121926] border border-slate-800 rounded-md p-4 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">{ach.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{ach.description}</p>
                </div>
                <button
                  type="button"
                  disabled={!earned || claimed}
                  onClick={() => onClaimAchievement(ach.id)}
                  className={`px-3.5 py-2 rounded text-xs font-semibold shrink-0 whitespace-nowrap ${
                    claimed
                      ? 'bg-emerald-950/60 text-emerald-400 cursor-default'
                      : earned
                        ? 'bg-[#E5A93C] hover:bg-amber-400 text-[#0B0E14] cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {claimed ? 'Claimed' : `+${ach.rewardCoins}c`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface SettingsViewProps {
  save: SaveData;
  onUpdateSettings: (patch: Partial<SaveData['settings']>) => void;
  onImportSave: (json: string) => boolean;
  onResetSave: () => void;
  onBack: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  save,
  onUpdateSettings,
  onImportSave,
  onResetSave,
  onBack,
}) => {
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const handleCopySave = () => {
    const json = exportSaveJson(save);
    navigator.clipboard?.writeText(json).catch(() => {});
    setImportText(json);
    setStatusMsg('Cloud-ready save JSON generated below.');
  };

  const handleImport = () => {
    const ok = onImportSave(importText);
    setStatusMsg(ok ? 'Save data restored successfully.' : 'Invalid save JSON format.');
  };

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
          <h1 className="font-display text-2xl font-bold tracking-wide text-slate-100">
            Settings &amp; Privacy
          </h1>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-6 max-w-3xl w-full mx-auto space-y-5">
        {/* Audio Controls */}
        <div className="bg-[#121926] border border-slate-800 rounded-md p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">Dynamic Audio</h2>
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="music-vol" className="text-slate-300">Stealth Music Volume</label>
            <input
              id="music-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={save.settings.musicVolume}
              onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
              className="w-44 accent-[#E5A93C]"
            />
          </div>
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="sfx-vol" className="text-slate-300">Sound Effects Volume</label>
            <input
              id="sfx-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={save.settings.sfxVolume}
              onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
              className="w-44 accent-[#E5A93C]"
            />
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-300">Mute All Audio</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ muted: !save.settings.muted })}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs font-semibold cursor-pointer"
            >
              {save.settings.muted ? 'Muted' : 'Active'}
            </button>
          </div>
        </div>

        {/* Controls & Sandbox Access */}
        <div className="bg-[#121926] border border-slate-800 rounded-md p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">Controls &amp; Sandbox Mode</h2>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-300">Landscape Touch Controls</span>
            <div className="flex gap-1">
              {(['auto', 'on', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateSettings({ touchControls: mode })}
                  className={`px-3 py-1 text-xs rounded capitalize cursor-pointer ${
                    save.settings.touchControls === mode ? 'bg-[#E5A93C] text-[#0B0E14] font-semibold' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <div>
              <div className="text-slate-200">Sandbox Chapter Explorer (Unlock All 100 Levels)</div>
              <div className="text-xs text-slate-400">Play any chapter and mission immediately for testing or replay.</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ sandboxUnlockAll: !save.settings.sandboxUnlockAll })}
              className={`px-3.5 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                save.settings.sandboxUnlockAll ? 'bg-[#38B2AC] text-[#0B0E14]' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {save.settings.sandboxUnlockAll ? 'Unlocked' : 'Progression'}
            </button>
          </div>
        </div>

        {/* Cloud-Save-Ready Export/Import & AdMob Privacy */}
        <div className="bg-[#121926] border border-slate-800 rounded-md p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">Save Data &amp; AdMob Privacy</h2>
          <p className="text-xs text-slate-400">
            Leo Studios — Shadow Heist stores progress locally in cloud-ready JSON format. Rewarded ads are strictly optional and follow Google Play consent rules.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopySave}
              className="px-3.5 py-1.5 bg-[#1B2433] hover:bg-[#233044] text-xs font-semibold rounded cursor-pointer"
            >
              Export Save JSON
            </button>
            <button
              type="button"
              onClick={handleImport}
              className="px-3.5 py-1.5 bg-[#1B2433] hover:bg-[#233044] text-xs font-semibold rounded cursor-pointer"
            >
              Import Save JSON
            </button>
            <button
              type="button"
              onClick={onResetSave}
              className="px-3.5 py-1.5 bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 text-xs font-semibold rounded cursor-pointer"
            >
              Reset Campaign
            </button>
          </div>
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste exported save JSON here to restore..."
            rows={3}
            className="w-full bg-[#0B0E14] border border-slate-800 rounded p-2.5 text-xs font-mono text-slate-300"
          />
          {statusMsg && <div className="text-xs text-[#38B2AC]">{statusMsg}</div>}
        </div>
      </div>
    </div>
  );
};
