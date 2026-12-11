export type AppScreen =
  | 'title'
  | 'chapters'
  | 'briefing'
  | 'playing'
  | 'hideout'
  | 'armory'
  | 'achievements'
  | 'settings';

export type PlayOverlay =
  | 'none'
  | 'paused'
  | 'hacking'
  | 'lockpick'
  | 'victory'
  | 'failed'
  | 'story'
  | 'ad_reward';

export type AlarmStage = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const ALARM_STAGE_LABELS: Record<AlarmStage, string> = {
  0: 'Undetected',
  1: 'Suspicion',
  2: 'Investigation',
  3: 'Security Alert',
  4: 'Police Notified',
  5: 'Police Arrived',
  6: 'Full Lockdown',
};

export type EnemyType =
  | 'guard'
  | 'experienced_guard'
  | 'supervisor'
  | 'technician'
  | 'dog'
  | 'drone'
  | 'armed_response'
  | 'police'
  | 'elite';

export type EnemyState =
  | 'patrol'
  | 'suspicious'
  | 'investigate'
  | 'alert'
  | 'chase'
  | 'repair'
  | 'stunned'
  | 'knocked_out';

export type SecurityDeviceType =
  | 'camera'
  | 'motion_detector'
  | 'laser'
  | 'pressure_sensor'
  | 'electronic_door'
  | 'biometric_door'
  | 'locked_door'
  | 'terminal'
  | 'light_switch'
  | 'alarm_panel';

export type HideoutRoomId =
  | 'operations'
  | 'mission_table'
  | 'trophy_room'
  | 'weapon_storage'
  | 'gadget_lab'
  | 'hacking_station'
  | 'upgrade_workshop'
  | 'security_monitoring'
  | 'training_area'
  | 'vehicle_bay'
  | 'collection_display';

export type GadgetId =
  | 'lockpick'
  | 'flashlight'
  | 'distraction_coin'
  | 'camera_jammer'
  | 'emp_device'
  | 'hacking_tablet'
  | 'door_bypass'
  | 'noise_generator'
  | 'remote_decoy'
  | 'smoke_bomb'
  | 'motion_detector_scanner'
  | 'recon_drone'
  | 'laser_goggles'
  | 'digital_disguise';

export type WeaponId =
  | 'takedown_gloves'
  | 'stun_gun'
  | 'tranquilizer'
  | 'suppressed_pistol'
  | 'arc_disruptor';

export interface GadgetDefinition {
  id: GadgetId;
  name: string;
  role: string;
  description: string;
  cost: number;
  unlockChapter: number;
  maxLevel: number;
  baseCooldown: number;
  baseCharges: number;
  upgradeCostBase: number;
  upgradeBenefit: string;
  starter?: boolean;
  keyHint?: string;
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  role: string;
  description: string;
  cost: number;
  unlockChapter: number;
  maxLevel: number;
  upgradeCostBase: number;
  nonLethal: boolean;
  baseStats: {
    accuracy: number;
    range: number;
    reload: number;
    noiseReduction: number;
    capacity: number;
    effectiveness: number;
  };
}

export interface HideoutUpgradeDef {
  id: string;
  name: string;
  room: HideoutRoomId;
  description: string;
  maxLevel: number;
  baseCost: number;
  securityRatingPerLevel: number;
  bonusText: string;
}

export interface ChapterDefinition {
  id: number;
  title: string;
  subtitle: string;
  setting: string;
  themeColor: string;
  accentColor: string;
  storySpeaker: string;
  storyRole: string;
  storyIntro: string;
  storyTwist: string;
  securityIntroduced: string[];
  enemiesIntroduced: string[];
  completionBonus: number;
  environmentStyle:
    | 'apartment'
    | 'office'
    | 'jewelry'
    | 'bank'
    | 'museum'
    | 'skyscraper'
    | 'black_vault'
    | 'government'
    | 'lab'
    | 'final_vault';
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FloorSpan {
  floor: number;
  x: number;
  y: number;
  w: number;
  roomName: string;
  lit: boolean;
  isBasement?: boolean;
  isRoof?: boolean;
  isTunnel?: boolean;
  isVault?: boolean;
  isSecret?: boolean;
}

export interface VerticalConnector {
  id: string;
  type: 'stairs' | 'ladder' | 'elevator' | 'vent_shaft' | 'rooftop_hatch' | 'window_climb';
  x: number;
  yTop: number;
  yBottom: number;
  w: number;
  currentY?: number;
  targetY?: number;
  powered: boolean;
  circuitId?: string;
}

export interface VentTube {
  id: string;
  x1: number;
  x2: number;
  y: number;
  entryLeft: boolean;
  entryRight: boolean;
}

export interface HidingSpot {
  id: string;
  type: 'cabinet' | 'shadow' | 'crate' | 'alcove';
  x: number;
  y: number;
  w: number;
  h: number;
  floor: number;
}

export interface SecurityDevice {
  id: string;
  type: SecurityDeviceType;
  x: number;
  y: number;
  w: number;
  h: number;
  floor: number;
  active: boolean;
  disabledTimer: number;
  hacked: boolean;
  locked: boolean;
  circuitId: string;
  linkedIds: string[];
  angle?: number;
  sweepMin?: number;
  sweepMax?: number;
  sweepSpeed?: number;
  sweepDir?: number;
  range?: number;
  difficulty: number;
  label: string;
}

export interface LootItem {
  id: string;
  name: string;
  kind: 'diamond' | 'jewel' | 'gold' | 'document' | 'artifact';
  value: number;
  primary: boolean;
  x: number;
  y: number;
  floor: number;
  collected: boolean;
  requiresLockpick?: boolean;
  alertIfMissing?: boolean;
}

export interface ExitPoint {
  id: string;
  label: string;
  type: 'street' | 'rooftop' | 'tunnel' | 'heli_zip';
  x: number;
  y: number;
  w: number;
  h: number;
  lockedOnLockdown?: boolean;
}

export interface EnemyEntity {
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  patrolMinX: number;
  patrolMaxX: number;
  floor: number;
  state: EnemyState;
  suspicion: number; // 0..100
  stateTimer: number;
  investigateX: number;
  investigateY: number;
  visionRange: number;
  visionAngle: number; // half angle in radians
  hearingRange: number;
  scentRange: number;
  speed: number;
  hp: number;
  maxHp: number;
  attackWindup: number;
  attackCooldown: number;
  hitFlash: number;
  koProgress: number;
  walkPhase: number;
  isPoliceReinforcement?: boolean;
  calloutText?: string;
  calloutTimer?: number;
  patrolPauseTimer?: number;
  searchSweepCount?: number;
  searchSweepTimer?: number;
  sawPlayerHideId?: string | null;
  alertMemoryTimer?: number;
  koReported?: boolean;
}

export interface MissionBlueprint {
  levelNumber: number; // 1..100
  chapterId: number; // 1..10
  missionIndex: number; // 1..10
  title: string;
  codename: string;
  locationName: string;
  briefing: string;
  optionalObjective: string;
  targetItemName: string;
  approachHints: string[];
  worldWidth: number;
  worldHeight: number;
  floorHeight: number;
  numFloors: number;
  hasBasement: boolean;
  spawn: { x: number; y: number };
  floors: FloorSpan[];
  walls: Rect[];
  connectors: VerticalConnector[];
  vents: VentTube[];
  hidingSpots: HidingSpot[];
  devices: SecurityDevice[];
  loot: LootItem[];
  exits: ExitPoint[];
  enemies: EnemyEntity[];
  baseRewardCoins: number;
  parTimeSeconds: number;
  isHideoutDefense?: boolean;
}

export interface MissionRecord {
  completed: boolean;
  stars: 0 | 1 | 2 | 3;
  bestTime: number;
  bestScore: number;
  ghostCleared: boolean;
  lootCollected: number;
  totalLoot: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  check: (save: SaveData) => boolean;
}

export interface SaveData {
  version: number;
  coins: number;
  highestUnlockedLevel: number;
  missionRecords: Record<number, MissionRecord>;
  unlockedGadgets: GadgetId[];
  gadgetLevels: Record<GadgetId, number>;
  equippedGadgets: GadgetId[];
  unlockedWeapons: WeaponId[];
  weaponLevels: Record<WeaponId, number>;
  equippedWeapon: WeaponId;
  hideoutUpgrades: Record<string, number>;
  collectedTrophies: string[];
  claimedAchievements: string[];
  dailyStreak: number;
  lastDailyClaimDate: string;
  totalStealthTakedowns: number;
  totalHacksCompleted: number;
  totalLootValue: number;
  perfectStealthCount: number;
  seenChapterIntros: number[];
  settings: {
    musicVolume: number;
    sfxVolume: number;
    muted: boolean;
    touchControls: 'auto' | 'on' | 'off';
    sandboxUnlockAll: boolean;
    adConsentAccepted: boolean;
  };
}

export interface RunSummary {
  levelNumber: number;
  missionTitle: string;
  victory: boolean;
  failReason?: string;
  timeSeconds: number;
  detections: number;
  alarmStageMax: AlarmStage;
  lootCollected: number;
  totalLoot: number;
  lootValue: number;
  optionalDone: boolean;
  perfectStealth: boolean;
  stars: 0 | 1 | 2 | 3;
  baseCoins: number;
  stealthBonus: number;
  totalCoinsEarned: number;
  doubledByAd?: boolean;
  takedowns: number;
  hacksCompleted: number;
}
