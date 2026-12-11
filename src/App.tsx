import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AchievementsView, ArmoryView, SettingsView } from './components/ArmoryAndMetaViews';
import { ChaptersView, MissionBriefingView } from './components/ChaptersAndBriefing';
import { GameView } from './components/GameView';
import { HideoutView } from './components/HideoutView';
import { TitleScreen } from './components/TitleScreen';
import { SoundManager } from './game/audio';
import { createInitialSaveData } from './game/catalog';
import {
  applyRunToSave,
  canClaimDailyReward,
  claimAchievementReward,
  claimDailyReward,
  importSaveJson,
  loadSaveData,
  persistSaveData,
  purchaseHideoutUpgrade,
  purchaseOrUpgradeGadget,
  purchaseOrUpgradeWeapon,
} from './game/rules';
import { AppScreen, GadgetId, RunSummary, SaveData, WeaponId } from './game/types';
import { useOnlineStatus } from './hooks/usePWAInstall';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<AppScreen>(autostart ? 'playing' : 'title');
  const [activeLevel, setActiveLevel] = useState<number>(() => (autostart ? 1 : loadSaveData().highestUnlockedLevel));
  const [toast, setToast] = useState<string>('');
  const soundRef = useRef<SoundManager | null>(null);
  const isOnline = useOnlineStatus();

  if (!soundRef.current) {
    soundRef.current = new SoundManager();
  }

  useEffect(() => {
    persistSaveData(save);
    soundRef.current?.configure(save.settings);
  }, [save]);

  useEffect(() => {
    if (screen !== 'playing') {
      document.body.dataset.state = 'title';
    }
  }, [screen]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2800);
  }, []);

  const today = getTodayIso();
  const dailyAvailable = canClaimDailyReward(save, today);

  const handleStartDirect = useCallback((levelNumber: number) => {
    setActiveLevel(levelNumber);
    document.body.dataset.state = 'playing';
    setScreen('playing');
  }, []);

  const handleOpenBriefing = useCallback((levelNumber: number) => {
    setActiveLevel(levelNumber);
    setScreen('briefing');
  }, []);

  const handleClaimDaily = useCallback(() => {
    const res = claimDailyReward(save, today);
    if (res) {
      setSave(res.save);
      soundRef.current?.play('loot', 0.8);
      showToast(`Daily Reward Claimed: +${res.reward} Coins (Day ${res.save.dailyStreak})`);
    }
  }, [save, today, showToast]);

  const handleMissionComplete = useCallback((summary: RunSummary, targetItemName: string) => {
    setSave((prev) => applyRunToSave(prev, summary, targetItemName));
  }, []);

  const handleDoubleCoinsAd = useCallback((bonusCoins: number) => {
    setSave((prev) => ({ ...prev, coins: prev.coins + bonusCoins }));
    showToast(`Rewarded Ad Bonus: +${bonusCoins.toLocaleString()} Coins`);
  }, [showToast]);

  const handleStoryDismissed = useCallback((chapterId: number) => {
    setSave((prev) =>
      prev.seenChapterIntros.includes(chapterId)
        ? prev
        : { ...prev, seenChapterIntros: [...prev.seenChapterIntros, chapterId] }
    );
  }, []);

  const handleToggleEquipGadget = useCallback((id: GadgetId) => {
    setSave((prev) => {
      if (prev.equippedGadgets.includes(id)) {
        if (prev.equippedGadgets.length <= 1) return prev;
        return { ...prev, equippedGadgets: prev.equippedGadgets.filter((g) => g !== id) };
      }
      const next = [...prev.equippedGadgets, id];
      if (next.length > 4) next.shift();
      return { ...prev, equippedGadgets: next };
    });
  }, []);

  const chapterOfActive = Math.ceil(activeLevel / 10);
  const shouldShowStory = !autostart && activeLevel % 10 === 1 && !save.seenChapterIntros.includes(chapterOfActive);

  return (
    <div className="w-full h-full bg-[#0B0E14] text-slate-100 relative overflow-hidden">
      {screen === 'title' && (
        <TitleScreen
          save={save}
          canClaimDaily={dailyAvailable}
          onStartMission={handleStartDirect}
          onNewGame={() => {
            const fresh = createInitialSaveData();
            setSave(fresh);
            setActiveLevel(1);
            setScreen('briefing');
          }}
          onOpenChapters={() => setScreen('chapters')}
          onOpenHideout={() => setScreen('hideout')}
          onOpenArmory={() => setScreen('armory')}
          onOpenAchievements={() => setScreen('achievements')}
          onOpenSettings={() => setScreen('settings')}
          onClaimDaily={handleClaimDaily}
        />
      )}

      {screen === 'chapters' && (
        <ChaptersView
          save={save}
          onSelectMission={handleOpenBriefing}
          onToggleUnlockAll={() =>
            setSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, sandboxUnlockAll: !prev.settings.sandboxUnlockAll },
            }))
          }
          onBack={() => setScreen('title')}
        />
      )}

      {screen === 'briefing' && (
        <MissionBriefingView
          levelNumber={activeLevel}
          save={save}
          onDeploy={() => handleStartDirect(activeLevel)}
          onOpenArmory={() => setScreen('armory')}
          onBack={() => setScreen('chapters')}
        />
      )}

      {screen === 'playing' && (
        <GameView
          levelNumber={activeLevel}
          save={save}
          sound={soundRef.current}
          showStoryIntro={shouldShowStory}
          onStoryDismissed={handleStoryDismissed}
          onToggleMute={() =>
            setSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, muted: !prev.settings.muted },
            }))
          }
          onMissionComplete={handleMissionComplete}
          onDoubleCoinsAd={handleDoubleCoinsAd}
          onNextMission={(nextLvl) => handleStartDirect(nextLvl)}
          onExitToHideout={() => setScreen('hideout')}
          onExitToTitle={() => setScreen('title')}
        />
      )}

      {screen === 'hideout' && (
        <HideoutView
          save={save}
          onUpgradeHideout={(upgId) => {
            const next = purchaseHideoutUpgrade(save, upgId);
            if (next) {
              setSave(next);
              soundRef.current?.play('hack_success', 0.8);
              showToast('Hideout security upgraded!');
            }
          }}
          onOpenChapters={() => setScreen('chapters')}
          onOpenArmory={() => setScreen('armory')}
          onOpenAchievements={() => setScreen('achievements')}
          onStartTraining={() => handleStartDirect(1)}
          onBack={() => setScreen('title')}
        />
      )}

      {screen === 'armory' && (
        <ArmoryView
          save={save}
          onBuyOrUpgradeGadget={(id) => {
            const next = purchaseOrUpgradeGadget(save, id);
            if (next) {
              setSave(next);
              soundRef.current?.play('loot', 0.8);
              showToast('Gadget updated in Armory.');
            }
          }}
          onToggleEquipGadget={handleToggleEquipGadget}
          onBuyOrUpgradeWeapon={(id: WeaponId) => {
            const next = purchaseOrUpgradeWeapon(save, id);
            if (next) {
              setSave(next);
              soundRef.current?.play('loot', 0.8);
              showToast('Weapon upgraded & ready.');
            }
          }}
          onEquipWeapon={(id) => setSave((prev) => ({ ...prev, equippedWeapon: id }))}
          onRewardedCoinGrant={(amt) => {
            setSave((prev) => ({ ...prev, coins: prev.coins + amt }));
            soundRef.current?.play('loot', 0.9);
            showToast(`+${amt} Vault Coins added!`);
          }}
          onBack={() => setScreen('title')}
        />
      )}

      {screen === 'achievements' && (
        <AchievementsView
          save={save}
          canClaimDaily={dailyAvailable}
          onClaimDaily={handleClaimDaily}
          onClaimAchievement={(id) => {
            const next = claimAchievementReward(save, id);
            if (next) {
              setSave(next);
              soundRef.current?.play('victory', 0.85);
              showToast('Achievement reward claimed!');
            }
          }}
          onBack={() => setScreen('title')}
        />
      )}

      {screen === 'settings' && (
        <SettingsView
          save={save}
          onUpdateSettings={(patch) =>
            setSave((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
          }
          onImportSave={(json) => {
            const parsed = importSaveJson(json);
            if (parsed) {
              setSave(parsed);
              return true;
            }
            return false;
          }}
          onResetSave={() => {
            setSave(createInitialSaveData());
            showToast('Campaign progress reset.');
          }}
          onBack={() => setScreen('title')}
        />
      )}

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 bg-[#1B2433] border border-[#E5A93C]/60 text-amber-200 text-xs font-medium px-3.5 py-2 rounded shadow-lg">
          Offline Mode — Playing from local cached game files
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#121926] border border-[#E5A93C]/60 text-slate-100 text-xs font-medium px-4 py-2 rounded shadow-xl pointer-events-none"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
