import { CHAPTERS } from './catalog';
import {
  EnemyEntity,
  EnemyType,
  ExitPoint,
  FloorSpan,
  HidingSpot,
  LootItem,
  MissionBlueprint,
  Rect,
  SecurityDevice,
  VentTube,
  VerticalConnector,
} from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CHAPTER_1_MISSIONS: Array<{
  title: string;
  codename: string;
  location: string;
  target: string;
  briefing: string;
  optional: string;
}> = [
  {
    title: 'Midnight Flat',
    codename: 'VELVET KEY',
    location: '42B Mercer Apartments',
    target: 'Sapphire Signet Ring',
    briefing: 'A corrupt customs clerk stashed a sapphire signet upstairs. Slip past the lone night watchman via the fire escape or main stairwell and vanish down the alley.',
    optional: 'Finish without triggering any suspicion',
  },
  {
    title: 'Pawnshop Backroom',
    codename: 'BRASS LATCH',
    location: 'Harbor Loan & Exchange',
    target: 'Antwerp Ruby Brooch',
    briefing: 'Two floors of dusty antiques and one freshly wired CCTV camera over the safe. Kill the lobby terminal or slip through the upper service vent.',
    optional: 'Steal all secondary jewelry boxes',
  },
  {
    title: 'Tailor’s Ledger',
    codename: 'SILK THREAD',
    location: 'Bespoke Row Loft',
    target: 'Encrypted Client Ledger',
    briefing: 'Smugglers use the penthouse tailor shop as a dead-drop. Climb the outer window ledge to reach the roof hatch or pick the alley door.',
    optional: 'Zero guards neutralized (Pure Ghost)',
  },
  {
    title: 'Corner Jeweler',
    codename: 'GLASS CUTTER',
    location: 'Vance & Sons Gemstones',
    target: 'Canary Cut Diamond',
    briefing: 'A boutique jewelry parlor with sweeping CCTV and an electronic display vault. Use hiding cabinets to time guard rounds.',
    optional: 'Hack at least 1 security terminal',
  },
  {
    title: 'Dockside Office',
    codename: 'LOW TIDE',
    location: 'Pier 9 Shipping Depot',
    target: 'Harbor Manifest Gold',
    briefing: 'A three-story brick warehouse with a basement boiler tunnel. Bypass the ground lobby entirely through the lower storm grating.',
    optional: 'Extract via the rooftop fire escape',
  },
  {
    title: 'Penthouse Collector',
    codename: 'IVORY TOWER',
    location: 'Alder Court Residence',
    target: 'Imperial Jade Figurine',
    briefing: 'An art speculator keeps his prize jade locked behind a card door and twin cameras. Rewire the light switch to plunge the gallery into shadow.',
    optional: 'Collect all valuables under 90 seconds',
  },
  {
    title: 'Clockmaker’s Safe',
    codename: 'DEAD TICK',
    location: 'Chronos Watch Atelier',
    target: 'Platinum Tourbillon',
    briefing: 'Tight rooms with patrolling guards and a basement storage vault. Use your distraction chime to draw the floor guard away from the elevator.',
    optional: 'Leave every camera untouched',
  },
  {
    title: 'Auction Preview',
    codename: 'GAVEL DROP',
    location: 'Old Harbor Gallery',
    target: 'Gilded Crown Tiara',
    briefing: 'Tomorrow’s auction lots sit guarded behind reinforced doors and overlapping vision cones. Scout the ceiling vent above the main showroom.',
    optional: 'Achieve Perfect Stealth (0 alerts)',
  },
  {
    title: 'Broker’s Annex',
    codename: 'COLD INK',
    location: 'Harbor Trust Sub-Branch',
    target: 'Bearer Bond Folio',
    briefing: 'A small neighborhood credit vault with an alarm panel near the stairwell. Cut the terminal power before cracking the vault door.',
    optional: 'Disable the main security terminal',
  },
  {
    title: 'Meridian Vault Zero',
    codename: 'FIRST LEGEND',
    location: 'Harbor Crown Jewelers HQ',
    target: 'Meridian Master Ledger & Star Diamond',
    briefing: 'Chapter 1 Finale. Four levels of patrols, dual CCTV corridors, and your first glimpse of Meridian Security’s true operation. Choose rooftop, basement, or front-door hack.',
    optional: 'Steal both the Star Diamond and every gold bar',
  },
];

const ADJECTIVES = [
  'Obsidian', 'Velvet', 'Crimson', 'Silent', 'Gilded', 'Hollow', 'Sovereign', 'Midnight', 'Phantom', 'Iron',
  'Glass', 'Noir', 'Amber', 'Cobalt', 'Shadow', 'Shattered', 'Apex', 'Cipher', 'Eclipse', 'Silver',
];

const NOUNS = [
  'Ledger', 'Vault', 'Crown', 'Spire', 'Atrium', 'Archive', 'Relic', 'Diamond', 'Circuit', 'Sanctum',
  'Gallery', 'Exchange', 'Citadel', 'Protocol', 'Chalice', 'Cipher', 'Annex', 'Core', 'Pavilion', 'Manifest',
];

const TARGET_ITEMS: Array<{ name: string; kind: LootItem['kind'] }> = [
  { name: 'Sovereign Blue Diamond', kind: 'diamond' },
  { name: 'Imperial Emerald Tiara', kind: 'jewel' },
  { name: 'Bullion Reserve Ingot', kind: 'gold' },
  { name: 'Meridian Black Dossier', kind: 'document' },
  { name: 'Gilded Astrolabe Relic', kind: 'artifact' },
  { name: 'Blood Ruby Pendant', kind: 'jewel' },
  { name: 'Prototype Cipher Core', kind: 'document' },
  { name: 'Obsidian Sun Mask', kind: 'artifact' },
  { name: 'Carat-90 Solitaire', kind: 'diamond' },
  { name: 'Treasury Bearer Plates', kind: 'gold' },
];

const ROOM_LABELS_BY_STYLE: Record<string, string[]> = {
  apartment: ['Lobby', 'Parlor', 'Study', 'Safe Room', 'Master Suite', 'Attic Loft'],
  office: ['Reception', 'Accounting', 'Server Closet', 'Executive Suite', 'Mailroom', 'Conference Hall'],
  jewelry: ['Showroom', 'Vault Annex', 'Appraisal Room', 'Security Desk', 'Display Atrium', 'Curator Office'],
  bank: ['Main Teller Hall', 'Deposit Boxes', 'Security Hub', 'Bullion Vault', 'Audit Office', 'Director Suite'],
  museum: ['Sculpture Wing', 'Curator Office', 'Relic Rotunda', 'Restoration Lab', 'Archive Vault', 'Gallery East'],
  skyscraper: ['Sky Lobby', 'Server Array', 'R&D Lab', 'Boardroom', 'Data Control', 'Executive Floor'],
  black_vault: ['Checkpoint', 'Kennel Corridor', 'Optics Control', 'Black Vault Core', 'Armory Annex', 'Watch Deck'],
  government: ['Security Screening', 'Records Bureau', 'Command Center', 'Classified Safe', 'Briefing Room', 'Commissioner Office'],
  lab: ['Decontamination', 'Bio-Optics Bay', 'AI Core', 'Cryo Vault', 'Power Control', 'Research Deck'],
  final_vault: ['Grand Atrium', 'Laser Gauntlet', 'Meridian Command', 'Sovereign Diamond Core', 'Penthouse Hall', 'Apex Vault'],
};

function makeEnemyStats(type: EnemyType, chapterId: number): Omit<
  EnemyEntity,
  'id' | 'x' | 'y' | 'vx' | 'vy' | 'facing' | 'patrolMinX' | 'patrolMaxX' | 'floor' | 'state' | 'suspicion' | 'stateTimer' | 'investigateX' | 'investigateY' | 'hitFlash' | 'koProgress' | 'walkPhase' | 'attackWindup' | 'attackCooldown'
> {
  const scale = 1 + (chapterId - 1) * 0.04;
  switch (type) {
    case 'guard':
      return { type, w: 26, h: 48, visionRange: Math.round(225 * scale), visionAngle: 0.48, hearingRange: 175, scentRange: 0, speed: 78, hp: 100, maxHp: 100 };
    case 'experienced_guard':
      return { type, w: 26, h: 48, visionRange: Math.round(255 * scale), visionAngle: 0.52, hearingRange: 205, scentRange: 0, speed: 88, hp: 115, maxHp: 115 };
    case 'supervisor':
      return { type, w: 28, h: 50, visionRange: Math.round(265 * scale), visionAngle: 0.54, hearingRange: 215, scentRange: 0, speed: 84, hp: 120, maxHp: 120 };
    case 'technician':
      return { type, w: 26, h: 48, visionRange: Math.round(205 * scale), visionAngle: 0.45, hearingRange: 175, scentRange: 0, speed: 84, hp: 90, maxHp: 90 };
    case 'dog':
      return { type, w: 34, h: 26, visionRange: 175, visionAngle: 0.56, hearingRange: 245, scentRange: 112, speed: 132, hp: 80, maxHp: 80 };
    case 'drone':
      return { type, w: 30, h: 22, visionRange: Math.round(235 * scale), visionAngle: 0.65, hearingRange: 140, scentRange: 0, speed: 102, hp: 75, maxHp: 75 };
    case 'armed_response':
      return { type, w: 28, h: 50, visionRange: Math.round(270 * scale), visionAngle: 0.52, hearingRange: 215, scentRange: 0, speed: 96, hp: 145, maxHp: 145 };
    case 'police':
      return { type, w: 28, h: 50, visionRange: Math.round(265 * scale), visionAngle: 0.54, hearingRange: 225, scentRange: 0, speed: 104, hp: 130, maxHp: 130 };
    case 'elite':
      return { type, w: 28, h: 52, visionRange: Math.round(295 * scale), visionAngle: 0.58, hearingRange: 240, scentRange: 54, speed: 110, hp: 160, maxHp: 160 };
  }
}

export function getMissionMetadata(levelNumber: number): {
  levelNumber: number;
  chapterId: number;
  missionIndex: number;
  title: string;
  codename: string;
  locationName: string;
  targetItemName: string;
  briefing: string;
  optionalObjective: string;
  baseRewardCoins: number;
  isHideoutDefense: boolean;
} {
  const clamped = Math.max(1, Math.min(100, Math.floor(levelNumber)));
  const chapterId = Math.ceil(clamped / 10);
  const missionIndex = ((clamped - 1) % 10) + 1;
  const chapter = CHAPTERS[chapterId - 1];

  if (chapterId === 1) {
    const m = CHAPTER_1_MISSIONS[missionIndex - 1];
    return {
      levelNumber: clamped,
      chapterId,
      missionIndex,
      title: m.title,
      codename: m.codename,
      locationName: m.location,
      targetItemName: m.target,
      briefing: m.briefing,
      optionalObjective: m.optional,
      baseRewardCoins: 180 + missionIndex * 35,
      isHideoutDefense: false,
    };
  }

  const rng = mulberry32(clamped * 7919 + 1337);
  const adj = ADJECTIVES[(clamped * 3 + Math.floor(rng() * 5)) % ADJECTIVES.length];
  const noun = NOUNS[(clamped * 5 + Math.floor(rng() * 7)) % NOUNS.length];
  const targetObj = TARGET_ITEMS[(clamped + chapterId) % TARGET_ITEMS.length];

  const isHideoutDefense = clamped === 50 || clamped === 80;
  const isFinal = clamped === 100;

  const title = isFinal
    ? 'The Sovereign Star'
    : isHideoutDefense
      ? 'Bunker Breach Emergency'
      : missionIndex === 10
        ? `${chapter.title}: Finale`
        : `${adj} ${noun}`;

  const locationName = isFinal
    ? 'Apex Spire Sovereign Vault'
    : isHideoutDefense
      ? 'Underground Thief Hideout — Perimeter'
      : `${chapter.setting} — Block ${String.fromCharCode(64 + missionIndex)}${chapterId}`;

  const targetItemName = isFinal
    ? 'The Sovereign Star Diamond'
    : isHideoutDefense
      ? 'Syndicate Master Drive'
      : `${adj} ${targetObj.name}`;

  const briefing = isFinal
    ? 'Every circuit in Apex Spire converges on the Sovereign Star Vault. Combine rooftop entry, Crosslink rewiring, and pure ghost movement to pull off the heist of the century.'
    : isHideoutDefense
      ? 'EMERGENCY: Meridian strike teams breached the outer rail-yard tunnel! Secure the Syndicate Master Drive, rewire the bunker traps, and extract via the emergency escape tunnel.'
      : `Infiltrate ${locationName} in ${chapter.setting}. Multiple routes exist: scale exterior ledges to the rooftop hatch, slip through underground service conduits, or hack the security terminal to neutralize ${chapter.securityIntroduced[0].toLowerCase()}.`;

  const optionals = [
    'Complete with zero detections (Perfect Stealth)',
    'Collect every secondary valuable in the building',
    'Hack the central security network terminal',
    'Escape via the rooftop extraction point',
    'Complete under par time without triggering Alert Stage 3',
  ];

  return {
    levelNumber: clamped,
    chapterId,
    missionIndex,
    title,
    codename: `${adj.toUpperCase()} ${String(clamped).padStart(2, '0')}`,
    locationName,
    targetItemName,
    briefing,
    optionalObjective: optionals[(clamped + missionIndex) % optionals.length],
    baseRewardCoins: Math.round(220 + clamped * 18 + (missionIndex === 10 ? 250 : 0)),
    isHideoutDefense,
  };
}

export function generateMissionBlueprint(levelNumber: number): MissionBlueprint {
  const meta = getMissionMetadata(levelNumber);
  const chapter = CHAPTERS[meta.chapterId - 1];
  const rng = mulberry32(meta.levelNumber * 2654435761);

  const floorHeight = 132;
  // Scale building floors & width with chapter and mission index, keeping every layout distinct
  const baseFloors = meta.levelNumber === 1 ? 2 : meta.levelNumber <= 4 ? 3 : Math.min(5, 3 + Math.floor((meta.chapterId + 1) / 3) + (meta.missionIndex >= 8 ? 1 : 0));
  const hasBasement = meta.levelNumber >= 3 && (meta.levelNumber >= 5 || meta.missionIndex % 2 === 1);
  const numFloors = baseFloors + (hasBasement ? 1 : 0);

  // Exterior left alley + building interior + exterior right alley
  const buildingWidth = 1040 + (meta.chapterId - 1) * 75 + ((meta.missionIndex * 97) % 240);
  const leftMargin = 220;
  const rightMargin = 220;
  const worldWidth = leftMargin + buildingWidth + rightMargin;

  // Compute Y coordinates: floor 0 is street/ground, positive floors go UP, floor -1 is basement
  const roofPadding = 160;
  const basementPadding = hasBasement ? floorHeight + 50 : 60;
  const groundY = roofPadding + baseFloors * floorHeight;
  const worldHeight = groundY + basementPadding;

  const floorY = (f: number) => groundY - f * floorHeight; // surface Y where feet stand

  const buildingLeft = leftMargin;
  const buildingRight = leftMargin + buildingWidth;

  const floors: FloorSpan[] = [];
  const walls: Rect[] = [];
  const connectors: VerticalConnector[] = [];
  const vents: VentTube[] = [];
  const hidingSpots: HidingSpot[] = [];
  const devices: SecurityDevice[] = [];
  const loot: LootItem[] = [];
  const exits: ExitPoint[] = [];
  const enemies: EnemyEntity[] = [];

  const roomPool = ROOM_LABELS_BY_STYLE[chapter.environmentStyle] || ROOM_LABELS_BY_STYLE.apartment;

  // Ground exterior street spans
  floors.push({
    floor: 0,
    x: 0,
    y: groundY,
    w: buildingLeft,
    roomName: 'West Alley (Entry)',
    lit: false,
  });
  floors.push({
    floor: 0,
    x: buildingRight,
    y: groundY,
    w: rightMargin,
    roomName: 'East Alley (Escape)',
    lit: false,
  });

  // Interior building floors (0 to baseFloors - 1)
  const floorStart = hasBasement ? -1 : 0;
  for (let f = floorStart; f < baseFloors; f++) {
    const y = floorY(f);
    const segments = 2 + Math.floor(rng() * 2); // 2 or 3 rooms per floor
    const segW = buildingWidth / segments;
    for (let s = 0; s < segments; s++) {
      const rx = buildingLeft + s * segW;
      const isVault = f === (hasBasement && meta.missionIndex % 3 === 0 ? -1 : baseFloors - 1) && s === segments - 1;
      const roomName =
        f === -1
          ? s === 0
            ? 'Maintenance Tunnel'
            : isVault
              ? 'Subterranean Vault'
              : 'Utility Conduit'
          : isVault
            ? 'Target Vault'
            : roomPool[(f * 3 + s + meta.levelNumber) % roomPool.length];
      floors.push({
        floor: f,
        x: rx,
        y,
        w: segW,
        roomName,
        lit: f >= 0 && (s + f + meta.levelNumber) % 3 !== 0,
        isBasement: f === -1,
        isTunnel: f === -1 && s === 0,
        isVault,
      });
    }
  }

  // Rooftop span (f = baseFloors)
  const roofY = floorY(baseFloors);
  floors.push({
    floor: baseFloors,
    x: buildingLeft - 16,
    y: roofY,
    w: buildingWidth + 32,
    roomName: 'Rooftop Deck',
    lit: false,
    isRoof: true,
  });

  // Building outer walls with entry doors on floor 0 and climbable exterior windows/ledges
  const wallThickness = 14;
  // Left & right exterior walls per floor (above door height on floor 0)
  for (let f = 0; f < baseFloors; f++) {
    const yTop = floorY(f + 1);
    const yBot = floorY(f);
    if (f === 0) {
      // Top transom wall above ground entry doors (door height 76px)
      walls.push({ x: buildingLeft - wallThickness / 2, y: yTop, w: wallThickness, h: floorHeight - 76 });
      walls.push({ x: buildingRight - wallThickness / 2, y: yTop, w: wallThickness, h: floorHeight - 76 });
    } else {
      // Upper floor exterior walls (climbable from outside via fire escape / ledge)
      walls.push({ x: buildingLeft - wallThickness / 2, y: yTop, w: wallThickness, h: floorHeight });
      walls.push({ x: buildingRight - wallThickness / 2, y: yTop, w: wallThickness, h: floorHeight });
    }
  }

  // Exterior climbable fire-escape / drainpipe on West wall -> Rooftop (always provides rooftop infiltration route!)
  connectors.push({
    id: 'ext_ladder_west',
    type: 'ladder',
    x: buildingLeft - 38,
    yTop: roofY,
    yBottom: groundY,
    w: 28,
    powered: true,
  });

  // Optional East exterior climbable pipe on larger buildings
  if (meta.levelNumber >= 2) {
    connectors.push({
      id: 'ext_ladder_east',
      type: 'window_climb',
      x: buildingRight + 12,
      yTop: roofY,
      yBottom: groundY,
      w: 26,
      powered: true,
    });
  }

  // Rooftop skylight hatch down to top floor (classic sandbox roof entry!)
  const hatchX = buildingLeft + Math.round(buildingWidth * (0.28 + rng() * 0.42));
  connectors.push({
    id: 'roof_hatch',
    type: 'rooftop_hatch',
    x: hatchX,
    yTop: roofY,
    yBottom: floorY(baseFloors - 1),
    w: 44,
    powered: true,
  });

  // Basement storm tunnel access from West Alley (when basement exists)
  if (hasBasement) {
    connectors.push({
      id: 'basement_grate_west',
      type: 'ladder',
      x: buildingLeft - 88,
      yTop: groundY,
      yBottom: floorY(-1),
      w: 32,
      powered: true,
    });
    // Tunnel floor connecting West grate to basement interior
    floors.push({
      floor: -1,
      x: buildingLeft - 110,
      y: floorY(-1),
      w: 110,
      roomName: 'Storm Drain Access',
      lit: false,
      isBasement: true,
      isTunnel: true,
    });
  }

  // Interior vertical connectors: Stairwell(s) + Elevator (Chapter 2+) + Vent Shafts
  const stairX = buildingLeft + Math.round(buildingWidth * (0.18 + rng() * 0.16));
  const secondConnectorX = buildingLeft + Math.round(buildingWidth * (0.64 + rng() * 0.16));

  for (let f = floorStart; f < baseFloors - 1; f++) {
    connectors.push({
      id: `stairs_${f}`,
      type: 'stairs',
      x: stairX + ((f % 2) * 26),
      yTop: floorY(f + 1),
      yBottom: floorY(f),
      w: 48,
      powered: true,
    });
  }

  // Elevator or secondary ladder/vent shaft
  const useElevator = meta.chapterId >= 2 || meta.missionIndex >= 6;
  if (useElevator) {
    connectors.push({
      id: 'main_elevator',
      type: 'elevator',
      x: secondConnectorX,
      yTop: floorY(baseFloors - 1),
      yBottom: floorY(floorStart),
      w: 54,
      currentY: floorY(0),
      targetY: floorY(0),
      powered: true,
      circuitId: 'C_ELEV',
    });
  } else {
    for (let f = floorStart; f < baseFloors - 1; f++) {
      connectors.push({
        id: `vent_shaft_${f}`,
        type: 'vent_shaft',
        x: secondConnectorX,
        yTop: floorY(f + 1),
        yBottom: floorY(f),
        w: 38,
        powered: true,
      });
    }
  }

  // Horizontal ceiling ventilation ducts on alternating floors (sandbox stealth bypass!)
  for (let f = Math.max(0, floorStart); f < baseFloors; f++) {
    if (f === 0 && meta.levelNumber === 1) continue;
    const vx1 = buildingLeft + 70 + Math.round(rng() * 120);
    const vx2 = buildingRight - 90 - Math.round(rng() * 120);
    if (vx2 - vx1 > 220) {
      vents.push({
        id: `vent_${f}`,
        x1: vx1,
        x2: vx2,
        y: floorY(f) - floorHeight + 24,
        entryLeft: true,
        entryRight: true,
      });
    }
  }

  // Hiding spots (cabinets & dark shadow alcoves) on every floor
  let spotIdx = 0;
  for (let f = floorStart; f < baseFloors; f++) {
    const spotsOnFloor = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < spotsOnFloor; i++) {
      const sx = buildingLeft + 90 + Math.round(((i + 0.35 + rng() * 0.3) / spotsOnFloor) * (buildingWidth - 180));
      hidingSpots.push({
        id: `hide_${spotIdx++}`,
        type: i % 2 === 0 ? 'cabinet' : 'shadow',
        x: sx,
        y: floorY(f) - 58,
        w: 38,
        h: 58,
        floor: f,
      });
    }
  }

  // Security Devices & Interconnected Circuits
  let devId = 0;
  const nextDevId = (prefix: string) => `${prefix}_${devId++}`;

  // Ground Left Entry Door (Locked or Electronic)
  const frontDoorId = nextDevId('door');
  const frontDoorType = meta.chapterId >= 2 ? 'electronic_door' : 'locked_door';
  devices.push({
    id: frontDoorId,
    type: frontDoorType,
    x: buildingLeft - 8,
    y: groundY - 76,
    w: 16,
    h: 76,
    floor: 0,
    active: true,
    disabledTimer: 0,
    hacked: false,
    locked: true,
    circuitId: 'C_ALPHA',
    linkedIds: [],
    difficulty: Math.min(5, Math.ceil(meta.chapterId / 2)),
    label: frontDoorType === 'electronic_door' ? 'Main Electronic Entry' : 'Front Deadbolt',
  });

  // Ground Right Back Door
  const backDoorId = nextDevId('door');
  devices.push({
    id: backDoorId,
    type: meta.chapterId >= 4 ? 'biometric_door' : 'locked_door',
    x: buildingRight - 8,
    y: groundY - 76,
    w: 16,
    h: 76,
    floor: 0,
    active: true,
    disabledTimer: 0,
    hacked: false,
    locked: true,
    circuitId: 'C_BETA',
    linkedIds: [],
    difficulty: Math.min(5, Math.ceil((meta.chapterId + 1) / 2)),
    label: meta.chapterId >= 4 ? 'Biometric Rear Exit' : 'Rear Service Door',
  });

  // Determine Target Vault Floor (either top floor or basement vault)
  const vaultFloor = hasBasement && meta.missionIndex % 3 === 0 ? -1 : baseFloors - 1;
  const vaultX = buildingRight - 140;

  // Vault Security Door protecting the main target
  const vaultDoorId = nextDevId('vault_door');
  const vaultDoorX = buildingRight - 270;
  const vaultDoorType: SecurityDevice['type'] =
    meta.chapterId >= 4 ? 'biometric_door' : meta.chapterId >= 2 || meta.missionIndex >= 4 ? 'electronic_door' : 'locked_door';
  devices.push({
    id: vaultDoorId,
    type: vaultDoorType,
    x: vaultDoorX,
    y: floorY(vaultFloor) - 78,
    w: 18,
    h: 78,
    floor: vaultFloor,
    active: true,
    disabledTimer: 0,
    hacked: false,
    locked: true,
    circuitId: 'C_VAULT',
    linkedIds: [],
    difficulty: Math.min(5, Math.ceil((meta.chapterId + 2) / 2)),
    label: 'Vault Security Door',
  });
  // Partition wall above vault door
  walls.push({
    x: vaultDoorX + 2,
    y: floorY(vaultFloor + 1),
    w: 14,
    h: floorHeight - 78,
  });

  // Security Cameras (introduce from Mission 1 onwards, scaling cleanly)
  const camCount = meta.levelNumber === 1 ? 1 : Math.min(8, 1 + Math.floor(meta.chapterId * 0.7) + Math.floor(meta.missionIndex / 3));
  const cameraIds: string[] = [];
  for (let i = 0; i < camCount; i++) {
    const f = i === 0 ? Math.max(0, baseFloors - 1) : floorStart + ((i + meta.levelNumber) % numFloors);
    const cx = buildingLeft + 150 + Math.round(((i + 0.5) / camCount) * (buildingWidth - 300));
    const id = nextDevId('cam');
    const circuit = i % 2 === 0 ? 'C_ALPHA' : 'C_VAULT';
    cameraIds.push(id);
    devices.push({
      id,
      type: 'camera',
      x: cx,
      y: floorY(f) - floorHeight + 14,
      w: 22,
      h: 16,
      floor: f,
      active: true,
      disabledTimer: 0,
      hacked: false,
      locked: false,
      circuitId: circuit,
      linkedIds: [],
      angle: Math.PI * 0.5,
      sweepMin: Math.PI * 0.24,
      sweepMax: Math.PI * 0.76,
      sweepSpeed: 0.45 + meta.chapterId * 0.04,
      sweepDir: i % 2 === 0 ? 1 : -1,
      range: 165 + meta.chapterId * 8,
      difficulty: Math.min(5, Math.ceil(meta.chapterId / 2)),
      label: `CCTV-${i + 1}`,
    });
  }

  // Laser Security Grids (Chapter 3+ or Mission 10+)
  const laserIds: string[] = [];
  if (meta.chapterId >= 3 || meta.levelNumber >= 9) {
    const laserCount = Math.min(5, 1 + Math.floor((meta.chapterId - 1) / 2) + (meta.missionIndex >= 6 ? 1 : 0));
    for (let i = 0; i < laserCount; i++) {
      const f = i === 0 ? vaultFloor : Math.max(0, (i + meta.levelNumber) % baseFloors);
      const lx =
        i === 0
          ? vaultDoorX - 65
          : buildingLeft + 210 + Math.round(((i + 0.3) / laserCount) * (buildingWidth - 440));
      const id = nextDevId('laser');
      laserIds.push(id);
      devices.push({
        id,
        type: 'laser',
        x: lx,
        y: floorY(f) - floorHeight + 12,
        w: 10,
        h: floorHeight - 12,
        floor: f,
        active: true,
        disabledTimer: 0,
        hacked: false,
        locked: false,
        circuitId: i === 0 ? 'C_VAULT' : 'C_BETA',
        linkedIds: [],
        difficulty: Math.min(5, Math.ceil(meta.chapterId / 2)),
        label: `Laser Grid ${i + 1}`,
      });
    }
  }

  // Motion Detectors (Chapter 3+)
  if (meta.chapterId >= 3) {
    const mCount = Math.min(4, Math.floor(meta.chapterId / 2));
    for (let i = 0; i < mCount; i++) {
      const f = (i + 1) % baseFloors;
      const mx = buildingLeft + 260 + Math.round(((i + 0.4) / mCount) * (buildingWidth - 460));
      devices.push({
        id: nextDevId('motion'),
        type: 'motion_detector',
        x: mx,
        y: floorY(f) - floorHeight + 16,
        w: 20,
        h: 14,
        floor: f,
        active: true,
        disabledTimer: 0,
        hacked: false,
        locked: false,
        circuitId: 'C_BETA',
        linkedIds: [],
        range: 92,
        difficulty: Math.min(5, Math.ceil(meta.chapterId / 2)),
        label: `Motion Sensor ${i + 1}`,
      });
    }
  }

  // Pressure Sensors (Chapter 4+)
  if (meta.chapterId >= 4) {
    const pCount = Math.min(3, Math.floor((meta.chapterId - 2) / 2));
    for (let i = 0; i < pCount; i++) {
      const f = i === 0 ? vaultFloor : 0;
      const px = i === 0 ? vaultDoorX + 46 : buildingLeft + 310 + i * 210;
      devices.push({
        id: nextDevId('pressure'),
        type: 'pressure_sensor',
        x: px,
        y: floorY(f) - 6,
        w: 56,
        h: 6,
        floor: f,
        active: true,
        disabledTimer: 0,
        hacked: false,
        locked: false,
        circuitId: 'C_VAULT',
        linkedIds: [],
        difficulty: Math.min(5, Math.ceil(meta.chapterId / 2)),
        label: `Pressure Tile ${i + 1}`,
      });
    }
  }

  // Light Switches (let player darken rooms to shrink guard vision!)
  for (let f = 0; f < baseFloors; f++) {
    devices.push({
      id: nextDevId('light'),
      type: 'light_switch',
      x: buildingLeft + 46 + (f % 2) * 32,
      y: floorY(f) - 52,
      w: 14,
      h: 20,
      floor: f,
      active: true,
      disabledTimer: 0,
      hacked: false,
      locked: false,
      circuitId: f === 0 ? 'C_ALPHA' : 'C_BETA',
      linkedIds: [],
      difficulty: 1,
      label: `Floor ${f + 1} Lights`,
    });
  }

  // Security Control Terminals (Hack to disable linked cameras, lasers, and unlock doors!)
  const alphaTargets = devices.filter((d) => d.circuitId === 'C_ALPHA' && d.type !== 'light_switch').map((d) => d.id);
  const vaultTargets = devices.filter((d) => d.circuitId === 'C_VAULT').map((d) => d.id);
  const betaTargets = devices.filter((d) => d.circuitId === 'C_BETA' && d.type !== 'light_switch').map((d) => d.id);

  // Terminal 1: Lobby / Lower Security Desk (controls Alpha network)
  devices.push({
    id: nextDevId('term'),
    type: 'terminal',
    x: buildingLeft + Math.round(buildingWidth * 0.42),
    y: floorY(0) - 46,
    w: 32,
    h: 46,
    floor: 0,
    active: true,
    disabledTimer: 0,
    hacked: false,
    locked: false,
    circuitId: 'C_ALPHA',
    linkedIds: [...alphaTargets, ...betaTargets],
    difficulty: Math.min(5, Math.max(1, Math.ceil(meta.chapterId / 2))),
    label: 'Security Desk Terminal',
  });

  // Terminal 2: Control Room Terminal (controls Vault network: Vault Door + Lasers + Vault Cameras)
  const ctrlFloor = baseFloors >= 3 ? Math.max(0, baseFloors - 2) : baseFloors - 1;
  devices.push({
    id: nextDevId('term'),
    type: 'terminal',
    x: buildingLeft + Math.round(buildingWidth * 0.25),
    y: floorY(ctrlFloor) - 46,
    w: 32,
    h: 46,
    floor: ctrlFloor,
    active: true,
    disabledTimer: 0,
    hacked: false,
    locked: false,
    circuitId: 'C_VAULT',
    linkedIds: vaultTargets,
    difficulty: Math.min(5, Math.max(1, Math.ceil((meta.chapterId + 1) / 2))),
    label: 'Vault Mainframe Terminal',
  });

  // Primary Objective Loot inside Target Vault
  const primaryValue = 450 + meta.levelNumber * 45;
  loot.push({
    id: 'loot_primary',
    name: meta.targetItemName,
    kind: meta.levelNumber === 100 ? 'diamond' : TARGET_ITEMS[meta.levelNumber % TARGET_ITEMS.length].kind,
    value: primaryValue,
    primary: true,
    x: vaultX,
    y: floorY(vaultFloor) - 26,
    floor: vaultFloor,
    collected: false,
    alertIfMissing: true,
  });

  // Secondary Valuables scattered across rooms, hidden basement/attic corners
  const secCount = 3 + Math.min(4, Math.floor(meta.chapterId / 2) + (meta.missionIndex % 2));
  const secNames: Array<{ name: string; kind: LootItem['kind']; value: number }> = [
    { name: 'Gold Bullion Stack', kind: 'gold', value: 140 + meta.chapterId * 25 },
    { name: 'Uncut Diamond Pouch', kind: 'diamond', value: 180 + meta.chapterId * 30 },
    { name: 'Emerald Cufflinks', kind: 'jewel', value: 120 + meta.chapterId * 20 },
    { name: 'Confidential Ledger', kind: 'document', value: 160 + meta.chapterId * 25 },
    { name: 'Antique Signet Relic', kind: 'artifact', value: 200 + meta.chapterId * 35 },
  ];

  for (let i = 0; i < secCount; i++) {
    const f = floorStart + ((i + 1) % numFloors);
    const lx = buildingLeft + 120 + Math.round(((i + 0.45 + rng() * 0.2) / secCount) * (buildingWidth - 360));
    const template = secNames[(i + meta.levelNumber) % secNames.length];
    loot.push({
      id: `loot_sec_${i}`,
      name: template.name,
      kind: template.kind,
      value: template.value,
      primary: false,
      x: lx,
      y: floorY(f) - 22,
      floor: f,
      collected: false,
      alertIfMissing: i === 0 && meta.chapterId >= 2,
    });
  }

  // Multiple Escape Exits (West Alley Van, East Alley Van, Rooftop Zipline, plus Storm Tunnel if basement)
  exits.push({
    id: 'exit_west',
    label: 'West Getaway Van',
    type: 'street',
    x: 24,
    y: groundY - 76,
    w: 76,
    h: 76,
    lockedOnLockdown: false,
  });
  exits.push({
    id: 'exit_east',
    label: 'East Alley Escape',
    type: 'street',
    x: worldWidth - 102,
    y: groundY - 76,
    w: 76,
    h: 76,
    lockedOnLockdown: true,
  });
  exits.push({
    id: 'exit_roof',
    label: 'Rooftop Zipline',
    type: 'rooftop',
    x: buildingRight - 84,
    y: roofY - 74,
    w: 68,
    h: 74,
    lockedOnLockdown: false,
  });

  // Enemies scaled intelligently by chapter & mission
  const enemyPool: EnemyType[] = ['guard'];
  if (meta.chapterId >= 2 || meta.levelNumber >= 8) enemyPool.push('experienced_guard');
  if (meta.chapterId >= 2) enemyPool.push('technician');
  if (meta.chapterId >= 3) enemyPool.push('supervisor');
  if (meta.chapterId >= 4) enemyPool.push('armed_response');
  if (meta.chapterId >= 6) enemyPool.push('drone');
  if (meta.chapterId >= 7) enemyPool.push('dog', 'elite');
  if (meta.chapterId >= 8) enemyPool.push('police');

  const enemyCount =
    meta.levelNumber === 1
      ? 2
      : meta.levelNumber <= 3
        ? 3
        : Math.min(9, 2 + Math.floor(meta.chapterId * 0.65) + Math.floor(meta.missionIndex / 3));

  for (let i = 0; i < enemyCount; i++) {
    const f = i === 0 ? 0 : floorStart + ((i + meta.levelNumber) % numFloors);
    const chosenType: EnemyType =
      i === 0
        ? 'guard'
        : enemyPool[(i + meta.levelNumber + Math.floor(rng() * enemyPool.length)) % enemyPool.length];
    const stats = makeEnemyStats(chosenType, meta.chapterId);

    const spanStart = i === 0 ? buildingLeft + 70 : buildingLeft + 90;
    const spanEnd = f === vaultFloor ? vaultDoorX - 45 : buildingRight - 90;
    const patrolSpan = Math.max(160, Math.min(360, (spanEnd - spanStart) * 0.55));
    const startX = i === 0 ? spanStart : spanStart + Math.round(rng() * Math.max(20, spanEnd - spanStart - patrolSpan));
    const endX = Math.min(spanEnd, startX + patrolSpan);
    const spawnX = i === 0 ? Math.round(startX + patrolSpan * 0.42) : Math.round((startX + endX) / 2);

    enemies.push({
      id: `enemy_${i}`,
      ...stats,
      x: spawnX,
      y: chosenType === 'drone' ? floorY(f) - 72 : floorY(f) - stats.h,
      vx: 0,
      vy: 0,
      facing: i === 0 ? -1 : i % 2 === 0 ? 1 : -1,
      patrolMinX: startX,
      patrolMaxX: endX,
      floor: f,
      state: 'patrol',
      suspicion: 0,
      stateTimer: 0,
      investigateX: spawnX,
      investigateY: floorY(f),
      attackWindup: 0,
      attackCooldown: 0,
      hitFlash: 0,
      koProgress: 0,
      walkPhase: rng() * Math.PI * 2,
      calloutText: '',
      calloutTimer: 0,
      patrolPauseTimer: 0,
      searchSweepCount: 0,
      searchSweepTimer: 0,
      sawPlayerHideId: null,
      alertMemoryTimer: 0,
      koReported: false,
    });
  }

  // Approach hints tailored to this layout
  const approachHints = [
    'Rooftop: Climb West fire escape to enter via the skylight hatch',
    'Front Breach: Pick or hack the entry door and use cabinets for cover',
    hasBasement
      ? 'Underground: Drop down the West storm grate into the maintenance tunnel'
      : 'Crosslink (Tab): Rewire terminals to cut cameras and vault doors remotely',
  ];

  // Safe exterior spawn well away from enemies so player survives indefinitely without input
  const spawn = { x: 118, y: groundY - 48 };

  return {
    ...meta,
    approachHints,
    worldWidth,
    worldHeight,
    floorHeight,
    numFloors,
    hasBasement,
    spawn,
    floors,
    walls,
    connectors,
    vents,
    hidingSpots,
    devices,
    loot,
    exits,
    enemies,
    parTimeSeconds: 75 + meta.chapterId * 12 + meta.missionIndex * 4,
  };
}
