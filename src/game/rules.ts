import {
  ACHIEVEMENTS,
  createInitialSaveData,
  DAILY_REWARDS,
  GADGETS,
  getGadgetUpgradeCost,
  getHideoutUpgradeCost,
  getWeaponUpgradeCost,
  HIDEOUT_UPGRADES,
  WEAPONS,
} from './catalog';
import { AlarmStage, GadgetId, MissionBlueprint, RunSummary, SaveData, WeaponId } from './types';

export const SAVE_STORAGE_KEY = 'shadow_heist_leo_studios_save_v1';

export function loadSaveData(): SaveData {
  try {
    if (typeof localStorage === 'undefined') return createInitialSaveData();
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = createInitialSaveData();
    return {
      ...base,
      ...parsed,
      gadgetLevels: { ...base.gadgetLevels, ...(parsed.gadgetLevels || {}) },
      weaponLevels: { ...base.weaponLevels, ...(parsed.weaponLevels || {}) },
      hideoutUpgrades: { ...base.hideoutUpgrades, ...(parsed.hideoutUpgrades || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return createInitialSaveData();
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
    }
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function exportSaveJson(save: SaveData): string {
  return JSON.stringify(save, null, 2);
}

export function importSaveJson(raw: string): SaveData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (typeof parsed.coins !== 'number' || typeof parsed.highestUnlockedLevel !== 'number') {
      return null;
    }
    const base = createInitialSaveData();
    return {
      ...base,
      ...parsed,
      gadgetLevels: { ...base.gadgetLevels, ...(parsed.gadgetLevels || {}) },
      weaponLevels: { ...base.weaponLevels, ...(parsed.weaponLevels || {}) },
      hideoutUpgrades: { ...base.hideoutUpgrades, ...(parsed.hideoutUpgrades || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return null;
  }
}

export function isPointInVisionCone(params: {
  originX: number;
  originY: number;
  targetX: number;
  targetY: number;
  facingAngle: number;
  halfAngle: number;
  maxRange: number;
}): boolean {
  const dx = params.targetX - params.originX;
  const dy = params.targetY - params.originY;
  const distSq = dx * dx + dy * dy;
  if (distSq > params.maxRange * params.maxRange) return false;
  if (distSq < 16) return true;
  const angleToTarget = Math.atan2(dy, dx);
  let diff = angleToTarget - params.facingAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= params.halfAngle;
}

export function computePlayerNoiseRadius(params: {
  speedX: number;
  crouching: boolean;
  inAir: boolean;
  landingImpact: boolean;
  motionDefenseLevel: number;
}): number {
  const damp = Math.max(0.55, 1 - params.motionDefenseLevel * 0.08);
  if (params.landingImpact) return Math.round(155 * damp);
  if (params.inAir) return 0;
  const absSpeed = Math.abs(params.speedX);
  if (absSpeed < 12) return 0;
  if (params.crouching) return Math.round(28 * damp);
  if (absSpeed > 195) return Math.round(175 * damp); // Running / Sprinting
  return Math.round(96 * damp); // Standing walk (audible to nearby guards)
}

export function computeDetectionRate(params: {
  dist: number;
  maxRange: number;
  crouching: boolean;
  inDark: boolean;
  movingFast: boolean;
  alreadyAlert: boolean;
}): number {
  const distRatio = Math.max(0, Math.min(1, params.dist / Math.max(1, params.maxRange)));
  // Close proximity snaps suspicion rapidly; mid-range reacts in ~0.55s; edge of cone ~0.95s
  let baseRate = params.dist < 85 ? 250 : 95 + (1 - distRatio) * 115;
  if (params.movingFast) baseRate *= 1.35;
  if (params.alreadyAlert) baseRate *= 1.4;
  if (params.crouching && params.inDark) {
    baseRate *= 0.72;
  } else if (params.crouching) {
    baseRate *= 0.86;
  }
  return Math.round(baseRate);
}

export function shouldNoticePeripheralPresence(params: {
  dist: number;
  sameFloor: boolean;
  playerCrouching: boolean;
  playerSpeed: number;
  concealed: boolean;
  enemyHearing: number;
}): boolean {
  if (!params.sameFloor || params.concealed) return false;
  // Brushing right up against a guard's back always triggers a turn
  if (params.dist <= 26) return true;
  // Standing or walking close behind/beside a guard is intuitively noticed
  if (!params.playerCrouching && params.dist <= 62) return true;
  // Running close to a guard triggers immediate reaction regardless of facing
  if (!params.playerCrouching && params.playerSpeed > 180 && params.dist <= Math.min(130, params.enemyHearing * 0.75)) {
    return true;
  }
  return false;
}

export function computeAlarmStageFromAlertScore(score: number): AlarmStage {
  if (score <= 0) return 0;
  if (score < 25) return 1; // Suspicion
  if (score < 50) return 2; // Investigation
  if (score < 75) return 3; // Security Alert
  if (score < 95) return 4; // Police Notification
  if (score < 120) return 5; // Police Arrival
  return 6; // Full Lockdown
}

export function evaluateRunSummary(params: {
  blueprint: MissionBlueprint;
  victory: boolean;
  failReason?: string;
  timeSeconds: number;
  detections: number;
  alarmStageMax: AlarmStage;
  lootCollected: number;
  totalLoot: number;
  lootValue: number;
  takedowns: number;
  hacksCompleted: number;
  usedRooftopExit: boolean;
  save: SaveData;
}): RunSummary {
  const {
    blueprint,
    victory,
    failReason,
    timeSeconds,
    detections,
    alarmStageMax,
    lootCollected,
    totalLoot,
    lootValue,
    takedowns,
    hacksCompleted,
    save,
  } = params;

  const perfectStealth = victory && detections === 0 && alarmStageMax <= 1;
  const optionalDone =
    victory &&
    (perfectStealth ||
      lootCollected === totalLoot ||
      hacksCompleted >= 1 ||
      (params.usedRooftopExit && timeSeconds <= blueprint.parTimeSeconds));

  let stars: 0 | 1 | 2 | 3 = 0;
  if (victory) {
    stars = 1;
    if (lootCollected >= Math.max(2, Math.ceil(totalLoot * 0.6)) || timeSeconds <= blueprint.parTimeSeconds) {
      stars = 2;
    }
    if (perfectStealth || (detections <= 1 && lootCollected === totalLoot)) {
      stars = 3;
    }
  }

  const entranceLevel = save.hideoutUpgrades['hidden_entrance'] || 0;
  const payoutMultiplier = 1 + entranceLevel * 0.05;

  const baseCoins = victory ? Math.round((blueprint.baseRewardCoins + lootValue * 0.35) * payoutMultiplier) : Math.round(lootValue * 0.1);
  const stealthBonus = victory
    ? (perfectStealth ? Math.round(blueprint.baseRewardCoins * 0.55) : detections === 0 ? Math.round(blueprint.baseRewardCoins * 0.25) : 0) +
      (optionalDone ? 100 : 0)
    : 0;

  return {
    levelNumber: blueprint.levelNumber,
    missionTitle: blueprint.title,
    victory,
    failReason,
    timeSeconds: Math.round(timeSeconds),
    detections,
    alarmStageMax,
    lootCollected,
    totalLoot,
    lootValue,
    optionalDone,
    perfectStealth,
    stars,
    baseCoins,
    stealthBonus,
    totalCoinsEarned: baseCoins + stealthBonus,
    takedowns,
    hacksCompleted,
  };
}

export function applyRunToSave(save: SaveData, summary: RunSummary, targetItemName: string): SaveData {
  const next: SaveData = {
    ...save,
    coins: save.coins + summary.totalCoinsEarned,
    missionRecords: { ...save.missionRecords },
    collectedTrophies: [...save.collectedTrophies],
    totalStealthTakedowns: save.totalStealthTakedowns + summary.takedowns,
    totalHacksCompleted: save.totalHacksCompleted + summary.hacksCompleted,
    totalLootValue: save.totalLootValue + (summary.victory ? summary.lootValue : 0),
    perfectStealthCount: save.perfectStealthCount + (summary.perfectStealth ? 1 : 0),
  };

  if (summary.victory) {
    const prev = save.missionRecords[summary.levelNumber];
    next.missionRecords[summary.levelNumber] = {
      completed: true,
      stars: Math.max(prev?.stars || 0, summary.stars) as 0 | 1 | 2 | 3,
      bestTime: prev?.bestTime ? Math.min(prev.bestTime, summary.timeSeconds) : summary.timeSeconds,
      bestScore: Math.max(prev?.bestScore || 0, summary.totalCoinsEarned),
      ghostCleared: Boolean(prev?.ghostCleared || summary.perfectStealth),
      lootCollected: Math.max(prev?.lootCollected || 0, summary.lootCollected),
      totalLoot: summary.totalLoot,
    };

    if (summary.levelNumber >= save.highestUnlockedLevel && summary.levelNumber < 100) {
      next.highestUnlockedLevel = summary.levelNumber + 1;
    }

    if (!next.collectedTrophies.includes(targetItemName)) {
      next.collectedTrophies.push(targetItemName);
    }
  }

  return next;
}

export function purchaseOrUpgradeGadget(save: SaveData, gadgetId: GadgetId): SaveData | null {
  const def = GADGETS.find((g) => g.id === gadgetId);
  if (!def) return null;
  const unlocked = save.unlockedGadgets.includes(gadgetId);
  const currentLevel = save.gadgetLevels[gadgetId] || 0;

  if (!unlocked) {
    if (save.coins < def.cost) return null;
    const equipped = save.equippedGadgets.length < 4 ? [...save.equippedGadgets, gadgetId] : [...save.equippedGadgets];
    return {
      ...save,
      coins: save.coins - def.cost,
      unlockedGadgets: [...save.unlockedGadgets, gadgetId],
      gadgetLevels: { ...save.gadgetLevels, [gadgetId]: 1 },
      equippedGadgets: equipped,
    };
  }

  if (currentLevel >= def.maxLevel) return null;
  const cost = getGadgetUpgradeCost(def, currentLevel);
  if (save.coins < cost) return null;
  return {
    ...save,
    coins: save.coins - cost,
    gadgetLevels: { ...save.gadgetLevels, [gadgetId]: currentLevel + 1 },
  };
}

export function purchaseOrUpgradeWeapon(save: SaveData, weaponId: WeaponId): SaveData | null {
  const def = WEAPONS.find((w) => w.id === weaponId);
  if (!def) return null;
  const unlocked = save.unlockedWeapons.includes(weaponId);
  const currentLevel = save.weaponLevels[weaponId] || 0;

  if (!unlocked) {
    if (save.coins < def.cost) return null;
    return {
      ...save,
      coins: save.coins - def.cost,
      unlockedWeapons: [...save.unlockedWeapons, weaponId],
      weaponLevels: { ...save.weaponLevels, [weaponId]: 1 },
      equippedWeapon: weaponId,
    };
  }

  if (currentLevel >= def.maxLevel) return null;
  const cost = getWeaponUpgradeCost(def, currentLevel);
  if (save.coins < cost) return null;
  return {
    ...save,
    coins: save.coins - cost,
    weaponLevels: { ...save.weaponLevels, [weaponId]: currentLevel + 1 },
  };
}

export function purchaseHideoutUpgrade(save: SaveData, upgradeId: string): SaveData | null {
  const def = HIDEOUT_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return null;
  const currentLevel = save.hideoutUpgrades[upgradeId] || 0;
  if (currentLevel >= def.maxLevel) return null;
  const cost = getHideoutUpgradeCost(def, currentLevel);
  if (save.coins < cost) return null;
  return {
    ...save,
    coins: save.coins - cost,
    hideoutUpgrades: { ...save.hideoutUpgrades, [upgradeId]: currentLevel + 1 },
  };
}

export function canClaimDailyReward(save: SaveData, todayIsoDate: string): boolean {
  return save.lastDailyClaimDate !== todayIsoDate;
}

export function claimDailyReward(save: SaveData, todayIsoDate: string): { save: SaveData; reward: number } | null {
  if (!canClaimDailyReward(save, todayIsoDate)) return null;
  const nextStreak = (save.dailyStreak % DAILY_REWARDS.length) + 1;
  const reward = DAILY_REWARDS[nextStreak - 1];
  return {
    reward,
    save: {
      ...save,
      coins: save.coins + reward,
      dailyStreak: nextStreak,
      lastDailyClaimDate: todayIsoDate,
    },
  };
}

export function claimAchievementReward(save: SaveData, achievementId: string): SaveData | null {
  const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!def) return null;
  if (save.claimedAchievements.includes(achievementId)) return null;
  if (!def.check(save)) return null;
  return {
    ...save,
    coins: save.coins + def.rewardCoins,
    claimedAchievements: [...save.claimedAchievements, achievementId],
  };
}
