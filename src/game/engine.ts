import { GADGETS, WEAPONS } from './catalog';
import {
  computeAlarmStageFromAlertScore,
  computeDetectionRate,
  computePlayerNoiseRadius,
  evaluateRunSummary,
  isPointInVisionCone,
  shouldNoticePeripheralPresence,
} from './rules';
import {
  AlarmStage,
  EnemyEntity,
  GadgetId,
  MissionBlueprint,
  RunSummary,
  SaveData,
  SecurityDevice,
  VerticalConnector,
} from './types';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'smoke' | 'ripple' | 'dust' | 'gold' | 'blood' | 'emp';
}

export interface Projectile {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromEnemy: boolean;
  nonLethal: boolean;
  damage: number;
  life: number;
}

export interface DecoyObject {
  x: number;
  y: number;
  kind: 'coin' | 'noise_gen' | 'holo' | 'smoke';
  radius: number;
  timer: number;
  maxTimer: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  crouching: boolean;
  climbing: boolean;
  inVent: boolean;
  hidingSpotId: string | null;
  hp: number;
  maxHp: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  scaleX: number;
  scaleY: number;
  walkPhase: number;
  noiseRadius: number;
  flashlightOn: boolean;
  disguiseTimer: number;
  laserPhaseTimer: number;
  sonarTimer: number;
  hitFlash: number;
  attackCooldown: number;
  weaponAmmo: number;
  maxWeaponAmmo: number;
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  crouch: boolean;
  sprint: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  interactJustPressed: boolean;
  attackJustPressed: boolean;
  gadgetJustPressed: GadgetId | null;
}

export interface InteractionPrompt {
  label: string;
  key: string;
  x: number;
  y: number;
  kind: 'loot' | 'door' | 'terminal' | 'hide' | 'light' | 'takedown' | 'exit' | 'elevator' | 'vent';
  targetId: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  alarmStage: AlarmStage;
  alertScore: number;
  lootCollected: number;
  totalLoot: number;
  hasPrimaryLoot: boolean;
  timeSeconds: number;
  detections: number;
  crosslinkMode: boolean;
  hiding: boolean;
  inVent: boolean;
  crouching: boolean;
  weaponAmmo: number;
  maxWeaponAmmo: number;
  gadgetCharges: Record<string, number>;
  gadgetCooldowns: Record<string, number>;
  activePrompt: InteractionPrompt | null;
  statusBanner: string;
  policeEta: number;
}

export interface EngineCallbacks {
  onSound?: (event: string, intensity?: number) => void;
  onRequestHacking?: (device: SecurityDevice) => void;
  onRequestLockpick?: (device: SecurityDevice) => void;
  onMissionEnd?: (summary: RunSummary) => void;
}

const MAX_PARTICLES = 180;
const GRAVITY = 960;

export class StealthEngine {
  public blueprint: MissionBlueprint;
  public save: SaveData;
  public player: PlayerState;
  public camera = { x: 0, y: 0, shakeTrauma: 0 };
  public crosslinkMode = false;
  public elapsed = 0;
  public hitstop = 0;
  public alertScore = 0;
  public alarmStage: AlarmStage = 0;
  public alarmStageMax: AlarmStage = 0;
  public detections = 0;
  public takedowns = 0;
  public hacksCompleted = 0;
  public policeSpawned = false;
  public policeEta = 0;
  public statusBanner = '';
  public statusBannerTimer = 0;
  public finished = false;
  public activePrompt: InteractionPrompt | null = null;

  public gadgetCharges: Record<string, number> = {};
  public gadgetCooldowns: Record<string, number> = {};
  public particles: Particle[] = [];
  public particleCursor = 0;
  public projectiles: Projectile[] = [];
  public decoys: DecoyObject[] = [];
  public callbacks: EngineCallbacks;
  private attackTokensInUse = 0;
  private noticedOpenDoors = new Set<string>();
  private rainDrops: Array<{ x: number; y: number; len: number; speed: number }> = [];

  constructor(blueprint: MissionBlueprint, save: SaveData, callbacks: EngineCallbacks = {}) {
    // Deep-clone mutable arrays from blueprint
    this.blueprint = JSON.parse(JSON.stringify(blueprint)) as MissionBlueprint;
    this.save = save;
    this.callbacks = callbacks;

    const weaponDef = WEAPONS.find((w) => w.id === save.equippedWeapon) || WEAPONS[0];
    const weaponLvl = Math.max(1, save.weaponLevels[weaponDef.id] || 1);
    const maxAmmo = weaponDef.baseStats.capacity >= 99 ? 99 : weaponDef.baseStats.capacity + (weaponLvl - 1);

    this.player = {
      x: this.blueprint.spawn.x,
      y: this.blueprint.spawn.y,
      vx: 0,
      vy: 0,
      w: 24,
      h: 48,
      facing: 1,
      grounded: true,
      crouching: false,
      climbing: false,
      inVent: false,
      hidingSpotId: null,
      hp: 100,
      maxHp: 100,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      scaleX: 1,
      scaleY: 1,
      walkPhase: 0,
      noiseRadius: 0,
      flashlightOn: false,
      disguiseTimer: 0,
      laserPhaseTimer: 0,
      sonarTimer: 0,
      hitFlash: 0,
      attackCooldown: 0,
      weaponAmmo: maxAmmo,
      maxWeaponAmmo: maxAmmo,
    };

    const laserBonusCharges = Math.floor((save.hideoutUpgrades['bunker_lasers'] || 0) / 2);
    for (const g of GADGETS) {
      const lvl = save.gadgetLevels[g.id] || 0;
      const bonus = g.baseCharges >= 99 ? 0 : Math.max(0, lvl - 1) + laserBonusCharges;
      this.gadgetCharges[g.id] = g.baseCharges >= 99 ? 99 : g.baseCharges + bonus;
      this.gadgetCooldowns[g.id] = 0;
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 3,
        color: '#E5A93C',
        kind: 'spark',
      });
    }

    for (let i = 0; i < 65; i++) {
      this.rainDrops.push({
        x: (i * 197) % Math.max(1200, this.blueprint.worldWidth),
        y: (i * 113) % Math.max(700, this.blueprint.worldHeight),
        len: 14 + (i % 12),
        speed: 440 + (i % 5) * 65,
      });
    }

    this.camera.x = Math.max(0, this.player.x - 360);
    this.camera.y = Math.max(0, this.player.y - 320);
    this.showBanner(`Target: ${this.blueprint.targetItemName}`);
  }

  public getRainDrops() {
    return this.rainDrops;
  }

  public showBanner(msg: string, duration = 3.2): void {
    this.statusBanner = msg;
    this.statusBannerTimer = duration;
  }

  public spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    kind: Particle['kind'] = 'spark',
    speed = 110
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const angle = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.6;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = kind === 'ripple' || kind === 'emp' ? 0 : Math.cos(angle) * spd;
      p.vy = kind === 'ripple' || kind === 'emp' ? 0 : Math.sin(angle) * spd - (kind === 'smoke' ? 24 : 30);
      p.maxLife = kind === 'smoke' ? 1.4 : kind === 'ripple' || kind === 'emp' ? 0.55 : 0.45 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.size = kind === 'smoke' ? 20 : kind === 'ripple' ? 16 : kind === 'emp' ? 26 : 3 + Math.random() * 3;
      p.color = color;
      p.kind = kind;
    }
  }

  private setEnemyCallout(enemy: EnemyEntity, text: string, duration = 2.2): void {
    enemy.calloutText = text;
    enemy.calloutTimer = duration;
  }

  public emitSoundEvent(x: number, y: number, radius: number, hostile = false, reason = 'NOISE?'): void {
    if (radius < 20) return;
    this.spawnParticles(x, y, 1, hostile ? '#E0474C' : '#38B2AC', 'ripple', 0);
    for (const enemy of this.blueprint.enemies) {
      if (enemy.state === 'knocked_out' || enemy.state === 'stunned') continue;
      const ex = enemy.x + enemy.w / 2;
      const ey = enemy.y + enemy.h / 2;
      const dist = Math.hypot(ex - x, ey - y);
      // Sounds travel best on the same floor; attenuated slightly across adjacent floors
      const verticalDelta = Math.abs(ey - y);
      const effectiveHearing = verticalDelta > 95 ? enemy.hearingRange * 0.45 : enemy.hearingRange * 0.85;
      if (dist <= radius + effectiveHearing) {
        enemy.investigateX = x;
        enemy.investigateY = y;
        enemy.facing = x >= ex ? 1 : -1;
        enemy.alertMemoryTimer = Math.max(enemy.alertMemoryTimer ?? 0, 10);
        if (enemy.state === 'patrol') {
          enemy.state = hostile ? 'investigate' : 'suspicious';
          enemy.suspicion = Math.max(enemy.suspicion, hostile ? 68 : 42);
          enemy.stateTimer = hostile ? 7.5 : 0.65;
          enemy.searchSweepCount = 0;
          this.setEnemyCallout(enemy, hostile ? 'WHAT WAS THAT?!' : reason, 2.2);
          this.raiseAlert(hostile ? 16 : 6);
        } else if (enemy.state === 'suspicious' || enemy.state === 'investigate') {
          enemy.state = 'investigate';
          enemy.suspicion = Math.max(enemy.suspicion, hostile ? 75 : 52);
          enemy.stateTimer = 7.5;
          enemy.searchSweepCount = 0;
          this.setEnemyCallout(enemy, hostile ? 'MOVING IN!' : 'CHECKING...', 2.0);
        } else if (enemy.state === 'chase') {
          enemy.stateTimer = Math.max(enemy.stateTimer, 5.5);
        }
      }
    }
  }

  public raiseAlert(amount: number): void {
    const prevStage = this.alarmStage;
    this.alertScore = Math.min(140, this.alertScore + amount);
    this.alarmStage = computeAlarmStageFromAlertScore(this.alertScore);
    if (this.alarmStage > this.alarmStageMax) {
      this.alarmStageMax = this.alarmStage;
    }
    if (this.alarmStage > prevStage) {
      if (this.alarmStage === 3) {
        this.detections++;
        this.showBanner('SECURITY ALERT! Guards sweeping building.');
        this.callbacks.onSound?.('alarm', 0.9);
      } else if (this.alarmStage === 4) {
        const camSlowdown = 1 + (this.save.hideoutUpgrades['bunker_cameras'] || 0) * 0.12;
        this.policeEta = Math.round(14 * camSlowdown);
        this.showBanner(`POLICE NOTIFIED — Arrival in ${this.policeEta}s!`);
        this.callbacks.onSound?.('siren', 0.8);
      } else if (this.alarmStage === 5 && !this.policeSpawned) {
        this.spawnPoliceReinforcements();
      } else if (this.alarmStage === 6) {
        this.showBanner('FULL LOCKDOWN — Rear exits sealed!');
        this.callbacks.onSound?.('alarm', 1);
      }
    }
  }

  private spawnPoliceReinforcements(): void {
    this.policeSpawned = true;
    this.showBanner('POLICE ARRIVED — Escape via rooftop or west alley!');
    this.callbacks.onSound?.('siren', 1);
    const groundY = this.blueprint.spawn.y + 48;
    const positions = [this.blueprint.worldWidth - 150, 260];
    positions.forEach((px, idx) => {
      this.blueprint.enemies.push({
        id: `police_reinf_${idx}`,
        type: 'police',
        x: px,
        y: groundY - 50,
        vx: 0,
        vy: 0,
        w: 28,
        h: 50,
        facing: idx === 0 ? -1 : 1,
        patrolMinX: 160,
        patrolMaxX: this.blueprint.worldWidth - 160,
        floor: 0,
        state: 'investigate',
        suspicion: 85,
        stateTimer: 12,
        investigateX: this.player.x,
        investigateY: this.player.y,
        visionRange: 255,
        visionAngle: 0.52,
        hearingRange: 210,
        scentRange: 0,
        speed: 102,
        hp: 130,
        maxHp: 130,
        attackWindup: 0,
        attackCooldown: 0,
        hitFlash: 0,
        koProgress: 0,
        walkPhase: 0,
        isPoliceReinforcement: true,
      });
    });
  }

  public completeHacking(deviceId: string, success: boolean): void {
    const dev = this.blueprint.devices.find((d) => d.id === deviceId);
    if (!dev) return;
    if (!success) {
      this.raiseAlert(22);
      this.showBanner('Hack tripped intrusion sensor!');
      this.callbacks.onSound?.('alarm', 0.6);
      return;
    }

    dev.hacked = true;
    this.hacksCompleted++;
    this.callbacks.onSound?.('hack_success', 0.9);
    this.spawnParticles(dev.x + dev.w / 2, dev.y + dev.h / 2, 16, '#38B2AC', 'spark', 120);

    if (dev.type === 'terminal') {
      let affected = 0;
      for (const linkedId of dev.linkedIds) {
        const target = this.blueprint.devices.find((d) => d.id === linkedId);
        if (!target) continue;
        affected++;
        if (target.type === 'electronic_door' || target.type === 'biometric_door' || target.type === 'locked_door') {
          target.locked = false;
          target.active = false;
          target.hacked = true;
        } else {
          target.active = false;
          target.hacked = true;
          target.disabledTimer = 28;
        }
      }
      // Also calm alarm stage down by 1 if below lockdown
      if (this.alarmStage >= 2 && this.alarmStage <= 4) {
        this.alertScore = Math.max(0, this.alertScore - 35);
        this.alarmStage = computeAlarmStageFromAlertScore(this.alertScore);
      }
      this.showBanner(`Circuit ${dev.circuitId} bypassed (${affected} devices overridden)`);
    } else if (dev.type === 'electronic_door' || dev.type === 'biometric_door') {
      dev.locked = false;
      dev.active = false;
      this.showBanner(`${dev.label} unlocked.`);
    }
  }

  public completeLockpick(deviceId: string, success: boolean): void {
    const dev = this.blueprint.devices.find((d) => d.id === deviceId);
    if (!dev) return;
    if (!success) {
      this.emitSoundEvent(dev.x, dev.y, 145, false);
      this.showBanner('Lockpick snapped — noise alerted nearby guards!');
      this.callbacks.onSound?.('lock_fail', 0.7);
      return;
    }
    dev.locked = false;
    dev.active = false;
    this.hacksCompleted++;
    this.callbacks.onSound?.('lock_open', 0.85);
    this.spawnParticles(dev.x + dev.w / 2, dev.y + dev.h / 2, 10, '#E5A93C', 'spark', 90);
    // Subtle latch click draws a guard standing right beside the door
    this.emitSoundEvent(dev.x + dev.w / 2, dev.y + dev.h / 2, 75, false, 'DOOR CLICK?');
    this.showBanner(`${dev.label} picked silently.`);
  }

  public toggleCrosslinkDevice(deviceId: string): boolean {
    const dev = this.blueprint.devices.find((d) => d.id === deviceId);
    if (!dev) return false;

    const hasTablet = this.save.unlockedGadgets.includes('hacking_tablet');
    const dist = Math.hypot(this.player.x - dev.x, this.player.y - dev.y);
    const parentTerminalHacked = this.blueprint.devices.some(
      (t) => t.type === 'terminal' && t.hacked && t.linkedIds.includes(dev.id)
    );

    if (!parentTerminalHacked && !hasTablet && dist > 150) {
      this.showBanner('Move closer, hack linked Terminal, or unlock Hacking Tablet.');
      return false;
    }

    if (dev.type === 'light_switch') {
      dev.active = !dev.active;
      for (const fl of this.blueprint.floors) {
        if (fl.floor === dev.floor) fl.lit = dev.active;
      }
      this.callbacks.onSound?.('click', 0.6);
      this.showBanner(`Floor ${dev.floor + 1} lights ${dev.active ? 'ON' : 'OFF'}`);
      if (!dev.active) {
        // Guards on this floor immediately notice the blackout and go check the switch!
        for (const e of this.blueprint.enemies) {
          if (e.state === 'knocked_out' || e.state === 'stunned' || e.state === 'chase') continue;
          if (e.floor === dev.floor && e.type !== 'drone') {
            e.state = 'investigate';
            e.investigateX = dev.x + dev.w / 2;
            e.investigateY = dev.y + dev.h;
            e.suspicion = Math.max(e.suspicion, 48);
            e.stateTimer = 8.5;
            e.searchSweepCount = 0;
            e.alertMemoryTimer = Math.max(e.alertMemoryTimer ?? 0, 12);
            this.setEnemyCallout(e, 'LIGHTS OUT?!', 2.6);
          }
        }
        this.raiseAlert(8);
      }
      return true;
    }

    if (dev.type === 'camera' || dev.type === 'laser' || dev.type === 'motion_detector' || dev.type === 'pressure_sensor') {
      if (hasTablet && this.gadgetCharges['hacking_tablet'] > 0 && !parentTerminalHacked) {
        this.gadgetCharges['hacking_tablet']--;
      } else if (!parentTerminalHacked && dist > 150) {
        return false;
      }
      dev.active = !dev.active;
      dev.disabledTimer = dev.active ? 0 : 18 + (this.save.gadgetLevels['hacking_tablet'] || 1) * 3;
      this.callbacks.onSound?.('hack_success', 0.7);
      this.spawnParticles(dev.x + dev.w / 2, dev.y + dev.h / 2, 10, '#38B2AC', 'spark', 90);
      this.showBanner(`${dev.label} ${dev.active ? 're-armed' : 'disabled remotely'}`);
      return true;
    }

    if (dev.type === 'electronic_door' || dev.type === 'biometric_door') {
      if (parentTerminalHacked || (hasTablet && this.gadgetCharges['hacking_tablet'] > 0)) {
        if (!parentTerminalHacked && hasTablet) this.gadgetCharges['hacking_tablet']--;
        dev.locked = !dev.locked;
        dev.active = dev.locked;
        this.callbacks.onSound?.('lock_open', 0.8);
        this.showBanner(`${dev.label} ${dev.locked ? 'sealed' : 'opened via Crosslink'}`);
        return true;
      }
    }

    if (dev.type === 'terminal' && dist <= 130) {
      this.crosslinkMode = false;
      this.callbacks.onRequestHacking?.(dev);
      return true;
    }

    return false;
  }

  public useGadget(gadgetId: GadgetId): boolean {
    if (!this.save.unlockedGadgets.includes(gadgetId)) return false;
    if ((this.gadgetCooldowns[gadgetId] || 0) > 0) return false;
    const def = GADGETS.find((g) => g.id === gadgetId);
    if (!def) return false;
    const charges = this.gadgetCharges[gadgetId] ?? 0;
    if (charges <= 0) {
      this.showBanner(`${def.name}: Out of charges`);
      return false;
    }

    const lvl = Math.max(1, this.save.gadgetLevels[gadgetId] || 1);
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;

    if (gadgetId === 'flashlight') {
      this.player.flashlightOn = !this.player.flashlightOn;
      this.callbacks.onSound?.('click', 0.5);
      this.showBanner(`UV Flashlight ${this.player.flashlightOn ? 'ON' : 'OFF'}`);
      return true;
    }

    if (gadgetId === 'hacking_tablet') {
      this.crosslinkMode = !this.crosslinkMode;
      this.callbacks.onSound?.('click', 0.6);
      this.showBanner(this.crosslinkMode ? 'Crosslink Tablet Active — Click devices to toggle' : 'Crosslink Closed');
      return true;
    }

    if (gadgetId === 'lockpick') {
      const door = this.findNearestLockedDoor(75);
      if (door) {
        this.callbacks.onRequestLockpick?.(door);
        return true;
      }
      this.showBanner('Stand next to a locked door to pick it.');
      return false;
    }

    if (charges < 99) this.gadgetCharges[gadgetId] = charges - 1;
    this.gadgetCooldowns[gadgetId] = Math.max(1.5, def.baseCooldown - (lvl - 1) * 0.7);

    switch (gadgetId) {
      case 'distraction_coin': {
        const tx = px + this.player.facing * 140;
        const ty = this.player.y + this.player.h - 4;
        this.decoys.push({ x: tx, y: ty, kind: 'coin', radius: 190 + lvl * 30, timer: 4.5, maxTimer: 4.5 });
        this.emitSoundEvent(tx, ty, 190 + lvl * 30, false);
        this.callbacks.onSound?.('coin_clink', 0.75);
        this.showBanner('Distraction chime tossed!');
        break;
      }
      case 'noise_generator': {
        const tx = px + this.player.facing * 95;
        const ty = this.player.y + this.player.h - 4;
        this.decoys.push({ x: tx, y: ty, kind: 'noise_gen', radius: 260 + lvl * 40, timer: 8 + lvl * 2, maxTimer: 8 + lvl * 2 });
        this.emitSoundEvent(tx, ty, 260 + lvl * 40, false);
        this.callbacks.onSound?.('coin_clink', 0.85);
        this.showBanner('Sonic Noise Generator deployed!');
        break;
      }
      case 'camera_jammer': {
        let jammed = 0;
        for (const d of this.blueprint.devices) {
          if (d.type === 'camera' && Math.hypot(d.x - px, d.y - py) <= 320 + lvl * 40) {
            d.active = false;
            d.disabledTimer = 10 + lvl * 3;
            jammed++;
            this.spawnParticles(d.x + d.w / 2, d.y + d.h / 2, 10, '#38B2AC', 'spark', 80);
          }
        }
        this.callbacks.onSound?.('emp', 0.7);
        this.showBanner(jammed > 0 ? `Jammed ${jammed} CCTV camera(s)` : 'No CCTV in jammer range');
        break;
      }
      case 'emp_device': {
        const radius = 230 + lvl * 35;
        this.spawnParticles(px, py, 1, '#38B2AC', 'emp', 0);
        this.camera.shakeTrauma = Math.min(1, this.camera.shakeTrauma + 0.35);
        for (const d of this.blueprint.devices) {
          if (['camera', 'laser', 'motion_detector', 'pressure_sensor'].includes(d.type)) {
            if (Math.hypot(d.x - px, d.y - py) <= radius) {
              d.active = false;
              d.disabledTimer = 10 + lvl * 2.5;
            }
          }
        }
        for (const e of this.blueprint.enemies) {
          if (e.type === 'drone' && Math.hypot(e.x - px, e.y - py) <= radius) {
            e.state = 'stunned';
            e.stateTimer = 8 + lvl * 2;
            e.hitFlash = 0.25;
          }
        }
        this.callbacks.onSound?.('emp', 0.95);
        this.showBanner('EMP Pulse discharged — local electronics dark!');
        break;
      }
      case 'smoke_bomb': {
        this.decoys.push({ x: px, y: py, kind: 'smoke', radius: 110 + lvl * 18, timer: 6 + lvl * 2, maxTimer: 6 + lvl * 2 });
        this.spawnParticles(px, py, 22, '#94A3B8', 'smoke', 70);
        this.callbacks.onSound?.('smoke', 0.8);
        this.showBanner('Shadow Smoke deployed — vision broken!');
        break;
      }
      case 'door_bypass': {
        const door = this.findNearestLockedDoor(95);
        if (door) {
          door.locked = false;
          door.active = false;
          this.hacksCompleted++;
          this.spawnParticles(door.x + door.w / 2, door.y + door.h / 2, 14, '#38B2AC', 'spark', 100);
          this.callbacks.onSound?.('lock_open', 0.9);
          this.showBanner(`${door.label} bypassed silently!`);
        } else {
          this.gadgetCharges[gadgetId]++;
          this.showBanner('Move beside an electronic or biometric door.');
        }
        break;
      }
      case 'laser_goggles': {
        this.player.laserPhaseTimer = 7 + lvl * 2.5;
        this.callbacks.onSound?.('hack_success', 0.65);
        this.showBanner('Laser Optics active — beams phased!');
        break;
      }
      case 'motion_detector_scanner': {
        this.player.sonarTimer = 8 + lvl * 3;
        this.callbacks.onSound?.('click', 0.7);
        this.showBanner('Architectural Sonar active!');
        break;
      }
      case 'remote_decoy': {
        const tx = px + this.player.facing * 120;
        this.decoys.push({ x: tx, y: this.player.y + this.player.h, kind: 'holo', radius: 240, timer: 8 + lvl * 3, maxTimer: 8 + lvl * 3 });
        this.emitSoundEvent(tx, this.player.y, 220, false);
        this.callbacks.onSound?.('hack_success', 0.7);
        this.showBanner('Holographic Decoy projected!');
        break;
      }
      case 'recon_drone': {
        this.player.sonarTimer = 9 + lvl * 2;
        const nearestCam = this.blueprint.devices
          .filter((d) => d.type === 'camera' && d.active)
          .sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py))[0];
        if (nearestCam) {
          nearestCam.active = false;
          nearestCam.disabledTimer = 9 + lvl * 2;
        }
        this.callbacks.onSound?.('emp', 0.65);
        this.showBanner('Recon Drone scanned building & blinded nearest CCTV!');
        break;
      }
      case 'digital_disguise': {
        this.player.disguiseTimer = 6 + lvl * 1.5;
        this.callbacks.onSound?.('hack_success', 0.8);
        this.showBanner('Digital Disguise engaged — signature cloaked!');
        break;
      }
    }
    return true;
  }

  private findNearestLockedDoor(maxDist: number): SecurityDevice | null {
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;
    let best: SecurityDevice | null = null;
    let bestDist = maxDist;
    for (const d of this.blueprint.devices) {
      if ((d.type === 'locked_door' || d.type === 'electronic_door' || d.type === 'biometric_door') && d.locked) {
        const dist = Math.hypot(d.x + d.w / 2 - px, d.y + d.h / 2 - py);
        if (dist < bestDist) {
          bestDist = dist;
          best = d;
        }
      }
    }
    return best;
  }

  public step(rawDt: number, input: InputSnapshot): void {
    if (this.finished) return;
    const dt = Math.min(rawDt, 0.05);

    // Always decay camera trauma, hit flashes, and particles even during hitstop
    this.camera.shakeTrauma = Math.max(0, this.camera.shakeTrauma - dt * 1.8);
    if (this.statusBannerTimer > 0) this.statusBannerTimer -= dt;
    if (this.player.hitFlash > 0) this.player.hitFlash -= dt;
    this.updateParticles(dt);
    this.updateRain(dt);

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }

    // Slow time slightly while planning in Crosslink schematic view
    const simDt = this.crosslinkMode ? dt * 0.22 : dt;
    this.elapsed += simDt;

    // Cooldowns & timers
    for (const key of Object.keys(this.gadgetCooldowns)) {
      if (this.gadgetCooldowns[key] > 0) {
        this.gadgetCooldowns[key] = Math.max(0, this.gadgetCooldowns[key] - simDt);
      }
    }
    if (this.player.disguiseTimer > 0) this.player.disguiseTimer = Math.max(0, this.player.disguiseTimer - simDt);
    if (this.player.laserPhaseTimer > 0) this.player.laserPhaseTimer = Math.max(0, this.player.laserPhaseTimer - simDt);
    if (this.player.sonarTimer > 0) this.player.sonarTimer = Math.max(0, this.player.sonarTimer - simDt);
    if (this.player.attackCooldown > 0) this.player.attackCooldown = Math.max(0, this.player.attackCooldown - simDt);

    if (input.gadgetJustPressed) {
      this.useGadget(input.gadgetJustPressed);
    }

    this.updateDecoys(simDt);
    this.updatePlayer(simDt, input);
    this.updateDevices(simDt);
    this.updateEnemies(simDt);
    this.updateProjectiles(simDt);
    this.updateAlarmDecay(simDt);
    this.computeActivePrompt();

    if (input.interactJustPressed) {
      this.triggerInteraction();
    }
    if (input.attackJustPressed) {
      this.triggerWeaponOrTakedown();
    }

    // Smooth camera follow
    const targetCamX = this.player.x + this.player.w / 2 - 480;
    const targetCamY = this.player.y + this.player.h / 2 - 280;
    this.camera.x += (targetCamX - this.camera.x) * Math.min(1, dt * 7);
    this.camera.y += (targetCamY - this.camera.y) * Math.min(1, dt * 7);
  }

  private updateRain(dt: number): void {
    for (const r of this.rainDrops) {
      r.x -= dt * 75;
      r.y += dt * r.speed;
      if (r.y > this.blueprint.worldHeight) {
        r.y = -20;
        r.x = (r.x + this.blueprint.worldWidth + 120) % this.blueprint.worldWidth;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.kind === 'ripple' || p.kind === 'emp') {
        p.size += dt * (p.kind === 'emp' ? 420 : 210);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'spark' || p.kind === 'gold') p.vy += 260 * dt;
        if (p.kind === 'smoke') p.size += dt * 16;
      }
    }
  }

  private updateDecoys(dt: number): void {
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i];
      d.timer -= dt;
      if (d.kind === 'noise_gen' && Math.floor(d.timer * 2) !== Math.floor((d.timer + dt) * 2)) {
        this.emitSoundEvent(d.x, d.y, d.radius, false);
      }
      if (d.timer <= 0) this.decoys.splice(i, 1);
    }
  }

  private findOverlappingConnector(): VerticalConnector | null {
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;
    for (const c of this.blueprint.connectors) {
      if (px >= c.x - 10 && px <= c.x + c.w + 10 && py >= c.yTop - 28 && py <= c.yBottom + 16) {
        return c;
      }
    }
    return null;
  }

  private updatePlayer(dt: number, input: InputSnapshot): void {
    const p = this.player;

    // Squash & stretch recovery
    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

    // If hiding inside a cabinet, moving left/right or pressing interact exits
    if (p.hidingSpotId) {
      p.vx = 0;
      p.vy = 0;
      p.noiseRadius = 0;
      if (input.left || input.right || input.jumpJustPressed) {
        p.hidingSpotId = null;
        this.callbacks.onSound?.('click', 0.4);
      }
      return;
    }

    // Vent crawling mode
    if (p.inVent) {
      const vent = this.blueprint.vents.find(
        (v) => p.x + p.w / 2 >= v.x1 - 24 && p.x + p.w / 2 <= v.x2 + 24 && Math.abs(p.y - v.y) < 36
      );
      if (!vent || input.down || input.jumpJustPressed) {
        p.inVent = false;
        p.h = 48;
      } else {
        const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        p.vx = move * 145;
        p.vy = 0;
        p.x = Math.max(vent.x1, Math.min(vent.x2 - p.w, p.x + p.vx * dt));
        p.y = vent.y;
        if (move !== 0) p.facing = move > 0 ? 1 : -1;
        p.noiseRadius = 14;
        return;
      }
    }

    // Crouch handling
    const wantsCrouch = input.crouch || (input.down && !this.findOverlappingConnector());
    if (wantsCrouch !== p.crouching) {
      const bottomY = p.y + p.h;
      p.crouching = wantsCrouch;
      p.h = p.crouching ? 30 : 48;
      p.y = bottomY - p.h;
    }

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0) p.facing = moveDir > 0 ? 1 : -1;

    // Check vertical connector climbing (stairs, ladders, elevators, roof hatch, exterior ledges)
    const conn = this.findOverlappingConnector();
    if (conn && (input.up || input.down)) {
      p.climbing = true;
      p.grounded = false;
    }
    if (!conn) {
      p.climbing = false;
    }

    if (p.climbing && conn) {
      const climbSpeed = conn.type === 'elevator' ? 210 : 175;
      p.vy = ((input.down ? 1 : 0) - (input.up ? 1 : 0)) * climbSpeed;
      p.vx = moveDir * 115;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Clamp to connector vertical span
      const minY = conn.yTop - p.h;
      const maxY = conn.yBottom - p.h;
      if (p.y <= minY) {
        p.y = minY;
        if (input.up) {
          p.climbing = false;
          p.grounded = true;
        }
      }
      if (p.y >= maxY) {
        p.y = maxY;
        p.climbing = false;
        p.grounded = true;
      }
      if (conn.type === 'elevator') {
        conn.currentY = p.y + p.h;
      }
      p.noiseRadius = 26;
      return;
    }

    // Horizontal acceleration
    const targetSpeed = p.crouching ? 96 : input.sprint ? 235 : 165;
    const accel = p.grounded ? 14 : 8;
    p.vx += (moveDir * targetSpeed - p.vx) * Math.min(1, dt * accel);
    if (Math.abs(p.vx) < 2 && moveDir === 0) p.vx = 0;

    // Coyote time & jump buffer
    if (p.grounded) {
      p.coyoteTimer = 0.11;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (input.jumpJustPressed) {
      p.jumpBufferTimer = 0.12;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = -425;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.scaleX = 0.85;
      p.scaleY = 1.18;
      this.spawnParticles(p.x + p.w / 2, p.y + p.h, 5, '#64748B', 'dust', 65);
      this.callbacks.onSound?.('jump', 0.5);
    }

    // Variable jump height cut
    if (!input.jumpHeld && p.vy < -150) {
      p.vy *= 0.65;
    }

    // Gravity
    p.vy = Math.min(620, p.vy + GRAVITY * dt);

    // Move X & resolve solid walls + locked doors
    const nextX = Math.max(12, Math.min(this.blueprint.worldWidth - p.w - 12, p.x + p.vx * dt));
    let blockedX = false;

    for (const wall of this.blueprint.walls) {
      if (this.rectsOverlap(nextX, p.y + 4, p.w, p.h - 8, wall.x, wall.y, wall.w, wall.h)) {
        blockedX = true;
        break;
      }
    }
    if (!blockedX) {
      for (const dev of this.blueprint.devices) {
        if ((dev.type === 'locked_door' || dev.type === 'electronic_door' || dev.type === 'biometric_door') && dev.locked) {
          if (this.rectsOverlap(nextX, p.y + 4, p.w, p.h - 8, dev.x, dev.y, dev.w, dev.h)) {
            blockedX = true;
            break;
          }
        }
      }
    }

    if (!blockedX) {
      p.x = nextX;
    } else {
      p.vx = 0;
    }

    // Move Y & resolve floor spans (one-way architectural floors from above)
    const prevBottom = p.y + p.h;
    const nextY = p.y + p.vy * dt;
    const nextBottom = nextY + p.h;
    const wasGrounded = p.grounded;
    let landed = false;

    if (p.vy >= 0) {
      for (const span of this.blueprint.floors) {
        const horizOverlap = p.x + p.w - 4 > span.x && p.x + 4 < span.x + span.w;
        if (horizOverlap && prevBottom <= span.y + 10 && nextBottom >= span.y) {
          p.y = span.y - p.h;
          const impact = !wasGrounded && p.vy > 280;
          p.vy = 0;
          p.grounded = true;
          landed = true;
          if (impact) {
            p.scaleX = 1.22;
            p.scaleY = 0.78;
            this.spawnParticles(p.x + p.w / 2, span.y, 6, '#94A3B8', 'dust', 75);
            this.callbacks.onSound?.('land', 0.65);
            const r = computePlayerNoiseRadius({
              speedX: p.vx,
              crouching: p.crouching,
              inAir: false,
              landingImpact: true,
              motionDefenseLevel: this.save.hideoutUpgrades['motion_defense'] || 0,
            });
            this.emitSoundEvent(p.x + p.w / 2, span.y, r, false);
          }
          break;
        }
      }
    }

    if (!landed) {
      p.y = Math.min(this.blueprint.worldHeight - p.h - 8, nextY);
      p.grounded = false;
    }

    // Walk cycle sync to horizontal displacement
    if (p.grounded && Math.abs(p.vx) > 12) {
      const prevSin = Math.sin(p.walkPhase);
      p.walkPhase += Math.abs(p.vx) * dt * 0.085;
      const curSin = Math.sin(p.walkPhase);
      if (prevSin < 0 && curSin >= 0 && !p.crouching) {
        this.callbacks.onSound?.('footstep', Math.abs(p.vx) > 195 ? 0.55 : 0.25);
      }
    }

    // Continuous movement noise radius (walking near guards is now genuinely audible!)
    p.noiseRadius = computePlayerNoiseRadius({
      speedX: p.vx,
      crouching: p.crouching,
      inAir: !p.grounded,
      landingImpact: false,
      motionDefenseLevel: this.save.hideoutUpgrades['motion_defense'] || 0,
    });
    if (p.noiseRadius >= 75 && Math.floor(this.elapsed * 3) !== Math.floor((this.elapsed - dt) * 3)) {
      this.emitSoundEvent(
        p.x + p.w / 2,
        p.y + p.h,
        p.noiseRadius,
        false,
        p.noiseRadius >= 140 ? 'RUNNING!' : 'FOOTSTEPS?'
      );
    }

    // Check auto-pickup for nearby loot or allow E interaction
    for (const item of this.blueprint.loot) {
      if (item.collected) continue;
      if (Math.hypot(p.x + p.w / 2 - item.x, p.y + p.h / 2 - item.y) < 34) {
        item.collected = true;
        this.spawnParticles(item.x, item.y, 14, '#E5A93C', 'gold', 110);
        this.callbacks.onSound?.('loot', item.primary ? 1 : 0.75);
        this.showBanner(
          item.primary
            ? `STOLEN: ${item.name}! Reach any extraction exit!`
            : `Looted ${item.name} (+$${item.value})`
        );
      }
    }

    // Check extraction when primary loot is collected
    const hasPrimary = this.blueprint.loot.some((l) => l.primary && l.collected);
    if (hasPrimary) {
      for (const exit of this.blueprint.exits) {
        if (exit.lockedOnLockdown && this.alarmStage >= 6) continue;
        if (this.rectsOverlap(p.x, p.y, p.w, p.h, exit.x, exit.y, exit.w, exit.h)) {
          this.finishMission(true, undefined, exit.type === 'rooftop');
          return;
        }
      }
    }
  }

  private isPlayerConcealed(): boolean {
    const p = this.player;
    if (p.hidingSpotId || p.inVent || p.disguiseTimer > 0) return true;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    for (const d of this.decoys) {
      if (d.kind === 'smoke' && Math.hypot(px - d.x, py - d.y) <= d.radius) return true;
    }
    return false;
  }

  private isPlayerInDarkness(): boolean {
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h;
    for (const fl of this.blueprint.floors) {
      if (px >= fl.x && px <= fl.x + fl.w && Math.abs(py - fl.y) < 28) {
        return !fl.lit;
      }
    }
    return true;
  }

  private updateDevices(dt: number): void {
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;
    const concealed = this.isPlayerConcealed();

    for (const dev of this.blueprint.devices) {
      if (dev.disabledTimer > 0) {
        dev.disabledTimer -= dt;
        if (dev.disabledTimer <= 0 && !dev.hacked) {
          dev.active = true;
        }
      }

      if (!dev.active) continue;

      if (dev.type === 'camera') {
        const min = dev.sweepMin ?? Math.PI * 0.25;
        const max = dev.sweepMax ?? Math.PI * 0.75;
        const spd = dev.sweepSpeed ?? 0.5;
        dev.angle = (dev.angle ?? Math.PI * 0.5) + spd * (dev.sweepDir ?? 1) * dt;
        if (dev.angle >= max) {
          dev.angle = max;
          dev.sweepDir = -1;
        } else if (dev.angle <= min) {
          dev.angle = min;
          dev.sweepDir = 1;
        }

        if (!concealed) {
          const seen = isPointInVisionCone({
            originX: dev.x + dev.w / 2,
            originY: dev.y + dev.h,
            targetX: px,
            targetY: py,
            facingAngle: dev.angle,
            halfAngle: 0.28,
            maxRange: (dev.range ?? 170) * (this.player.crouching ? 0.85 : 1),
          });
          if (seen && !this.lineBlockedByWall(dev.x + dev.w / 2, dev.y + dev.h, px, py)) {
            this.raiseAlert(34 * dt);
            if (this.alarmStage >= 2) {
              this.emitSoundEvent(px, py, 260, true);
            }
          }
        }
      } else if (dev.type === 'laser') {
        if (!this.player.inVent && this.player.laserPhaseTimer <= 0) {
          if (this.rectsOverlap(this.player.x, this.player.y, this.player.w, this.player.h, dev.x, dev.y, dev.w, dev.h)) {
            this.raiseAlert(42);
            this.damagePlayer(18, 'Tripped Security Laser Grid');
            this.emitSoundEvent(px, py, 300, true);
            dev.disabledTimer = 1.6;
            dev.active = false;
          }
        }
      } else if (dev.type === 'motion_detector') {
        if (!concealed && !this.player.crouching && Math.abs(this.player.vx) > 90) {
          const dist = Math.hypot(px - (dev.x + dev.w / 2), py - (dev.y + dev.h));
          if (dist < (dev.range ?? 92)) {
            this.raiseAlert(28 * dt);
            this.showBanner('Motion Detector tripped — crouch to move slowly!');
          }
        }
      } else if (dev.type === 'pressure_sensor') {
        if (this.player.grounded && this.rectsOverlap(this.player.x, this.player.y + this.player.h - 6, this.player.w, 8, dev.x, dev.y, dev.w, dev.h)) {
          this.raiseAlert(26);
          this.emitSoundEvent(px, py, 240, true);
          this.showBanner('Pressure plate triggered — jump over plates!');
          dev.active = false;
          dev.disabledTimer = 3.5;
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    const concealed = this.isPlayerConcealed();
    const inDark = this.isPlayerInDarkness();
    const playerSpeed = Math.abs(p.vx);

    this.attackTokensInUse = 0;

    for (const e of this.blueprint.enemies) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if ((e.calloutTimer ?? 0) > 0) e.calloutTimer = Math.max(0, (e.calloutTimer ?? 0) - dt);
      if ((e.alertMemoryTimer ?? 0) > 0) e.alertMemoryTimer = Math.max(0, (e.alertMemoryTimer ?? 0) - dt);

      if (e.state === 'knocked_out') {
        e.koProgress = Math.min(1, e.koProgress + dt * 3.5);
        continue;
      }

      if (e.state === 'stunned') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'investigate';
          e.suspicion = 65;
          e.stateTimer = 6.5;
          e.searchSweepCount = 0;
          e.alertMemoryTimer = 14;
          this.setEnemyCallout(e, 'WHO HIT ME?!', 2.4);
          this.raiseAlert(14);
        }
        continue;
      }

      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      const ex = e.x + e.w / 2;
      const ey = e.y + (e.type === 'dog' ? 12 : 16);
      const sameFloor = Math.abs(e.y + e.h - (p.y + p.h)) < 76 || e.type === 'drone';
      const distToPlayer = Math.hypot(px - ex, py - ey);
      const heightened = (e.alertMemoryTimer ?? 0) > 0 || this.alarmStage >= 3;

      // Check Vision + Peripheral Sense + Dog Scent
      let seesPlayer = false;
      const darkMult = inDark && e.type !== 'elite' && e.type !== 'drone' ? 0.68 : 1;
      const crouchMult = p.crouching ? 0.84 : 1;
      const alertMult = heightened ? 1.18 : 1;
      const effVision = e.visionRange * darkMult * crouchMult * alertMult;
      const effAngle = heightened ? Math.min(0.85, e.visionAngle * 1.15) : e.visionAngle;

      if (!concealed && sameFloor) {
        const facingAngle = e.facing === 1 ? 0 : Math.PI;
        if (
          isPointInVisionCone({
            originX: ex,
            originY: ey,
            targetX: px,
            targetY: py,
            facingAngle,
            halfAngle: effAngle,
            maxRange: effVision,
          }) &&
          !this.lineBlockedByWall(ex, ey, px, py)
        ) {
          seesPlayer = true;
        }
      }

      // Intuitive close-quarters / peripheral awareness (guards feel/hear someone right behind or beside them!)
      if (
        !seesPlayer &&
        shouldNoticePeripheralPresence({
          dist: distToPlayer,
          sameFloor,
          playerCrouching: p.crouching,
          playerSpeed,
          concealed,
          enemyHearing: e.hearingRange,
        }) &&
        !this.lineBlockedByWall(ex, ey, px, py)
      ) {
        e.facing = px >= ex ? 1 : -1;
        e.investigateX = px;
        e.investigateY = py;
        e.suspicion = Math.max(e.suspicion, 52);
        e.alertMemoryTimer = Math.max(e.alertMemoryTimer ?? 0, 10);
        if (e.state === 'patrol') {
          e.state = 'suspicious';
          e.stateTimer = 0.45;
          this.setEnemyCallout(e, "WHO'S THERE?!", 2.1);
          this.callbacks.onSound?.('click', 0.6);
          this.raiseAlert(8);
        }
        seesPlayer = true;
      }

      // Guard dog & Elite scent detection works even if hiding in cabinet!
      if (e.scentRange > 0 && !p.inVent && distToPlayer <= e.scentRange && sameFloor) {
        seesPlayer = true;
        if (p.hidingSpotId && distToPlayer < e.scentRange * 0.78) {
          p.hidingSpotId = null;
          this.setEnemyCallout(e, 'FOUND YOU!', 2.2);
          this.showBanner('Guard dog sniffed out your hiding spot!');
        }
      }

      // If this guard saw the player duck into a cabinet, march straight there and pull them out!
      if (e.sawPlayerHideId) {
        const spot = this.blueprint.hidingSpots.find((s) => s.id === e.sawPlayerHideId);
        if (!spot || p.hidingSpotId !== e.sawPlayerHideId) {
          e.sawPlayerHideId = null;
        } else {
          e.investigateX = spot.x + spot.w / 2;
          e.investigateY = spot.y + spot.h;
          if (Math.abs(e.investigateX - ex) < 34 && sameFloor) {
            p.hidingSpotId = null;
            e.sawPlayerHideId = null;
            e.state = 'chase';
            e.suspicion = 100;
            e.stateTimer = 7;
            this.setEnemyCallout(e, 'GET OUT!', 2.2);
            this.showBanner('Guard saw you hide and pulled you out!');
            this.raiseAlert(25);
            this.callbacks.onSound?.('spotted', 0.9);
            seesPlayer = true;
          }
        }
      }

      // Environmental intuition: spot unconscious teammates ("MAN DOWN!")
      if (!seesPlayer && e.state !== 'chase') {
        const facingAngle = e.facing === 1 ? 0 : Math.PI;
        const fallenAlly = this.blueprint.enemies.find(
          (ally) =>
            ally.id !== e.id &&
            ally.state === 'knocked_out' &&
            !ally.koReported &&
            Math.abs(ally.y + ally.h - (e.y + e.h)) < 70 &&
            isPointInVisionCone({
              originX: ex,
              originY: ey,
              targetX: ally.x + ally.w / 2,
              targetY: ally.y + ally.h / 2,
              facingAngle,
              halfAngle: effAngle,
              maxRange: effVision * 0.95,
            }) &&
            !this.lineBlockedByWall(ex, ey, ally.x + ally.w / 2, ally.y + ally.h / 2)
        );
        if (fallenAlly) {
          fallenAlly.koReported = true;
          e.state = 'investigate';
          e.suspicion = 80;
          e.stateTimer = 9;
          e.searchSweepCount = 0;
          e.investigateX = fallenAlly.x + fallenAlly.w / 2;
          e.investigateY = fallenAlly.y + fallenAlly.h;
          e.alertMemoryTimer = 18;
          this.setEnemyCallout(e, 'MAN DOWN!', 2.8);
          this.raiseAlert(24);
          this.callbacks.onSound?.('spotted', 0.85);
          this.alertNearbyGuards(ex, ey, e.investigateX, e.investigateY, 440);
          this.showBanner('Guard discovered an unconscious teammate!');
        }
      }

      // Environmental intuition: notice a breached/unlocked security door in sight
      if (!seesPlayer && e.state === 'patrol') {
        const facingAngle = e.facing === 1 ? 0 : Math.PI;
        const breachedDoor = this.blueprint.devices.find(
          (d) =>
            (d.type === 'locked_door' || d.type === 'electronic_door' || d.type === 'biometric_door') &&
            !d.locked &&
            !this.noticedOpenDoors.has(d.id) &&
            d.floor === e.floor &&
            isPointInVisionCone({
              originX: ex,
              originY: ey,
              targetX: d.x + d.w / 2,
              targetY: d.y + d.h / 2,
              facingAngle,
              halfAngle: effAngle,
              maxRange: effVision * 0.9,
            }) &&
            !this.lineBlockedByWall(ex, ey, d.x + d.w / 2, d.y + d.h / 2)
        );
        if (breachedDoor) {
          this.noticedOpenDoors.add(breachedDoor.id);
          e.state = 'investigate';
          e.suspicion = Math.max(e.suspicion, 52);
          e.stateTimer = 7.5;
          e.searchSweepCount = 0;
          e.investigateX = breachedDoor.x + breachedDoor.w / 2;
          e.investigateY = breachedDoor.y + breachedDoor.h;
          e.alertMemoryTimer = 12;
          this.setEnemyCallout(e, "DOOR'S OPEN?!", 2.4);
          this.raiseAlert(12);
          this.showBanner(`Guard noticed ${breachedDoor.label} was breached!`);
        }
      }

      // Check Holographic Decoy attraction
      const activeHolo = this.decoys.find((d) => d.kind === 'holo' && Math.hypot(d.x - ex, d.y - ey) < e.visionRange);
      if (activeHolo && !seesPlayer) {
        e.investigateX = activeHolo.x;
        e.investigateY = activeHolo.y;
        e.state = 'investigate';
        e.stateTimer = 4.5;
        this.setEnemyCallout(e, 'HOLD IT!', 1.8);
      }

      // Technician checks disabled cameras on same floor
      if (e.type === 'technician' && !seesPlayer && e.state === 'patrol') {
        const brokenCam = this.blueprint.devices.find(
          (d) => d.type === 'camera' && !d.active && d.floor === e.floor && Math.abs(d.x - ex) < 300
        );
        if (brokenCam) {
          e.investigateX = brokenCam.x;
          e.state = 'repair';
          e.stateTimer = 4.5;
          this.setEnemyCallout(e, 'CAM OFFLINE', 2.2);
        }
      }

      // Notice stolen primary/alert loot
      if (!seesPlayer && e.state !== 'chase') {
        const missingLoot = this.blueprint.loot.find(
          (l) => l.collected && l.alertIfMissing && l.floor === e.floor && Math.abs(l.x - ex) < 150
        );
        if (missingLoot) {
          missingLoot.alertIfMissing = false;
          e.state = 'investigate';
          e.suspicion = 78;
          e.stateTimer = 8;
          e.searchSweepCount = 0;
          e.investigateX = missingLoot.x;
          e.investigateY = missingLoot.y;
          e.alertMemoryTimer = 18;
          this.setEnemyCallout(e, 'IT IS GONE!!', 2.6);
          this.raiseAlert(24);
          this.alertNearbyGuards(ex, ey, missingLoot.x, missingLoot.y, 460);
          this.showBanner('Guard noticed missing valuables — sweeping building!');
        }
      }

      // Vision Suspicion & Escalation Logic
      if (seesPlayer) {
        const rate = computeDetectionRate({
          dist: distToPlayer,
          maxRange: effVision,
          crouching: p.crouching,
          inDark,
          movingFast: playerSpeed > 180 || !p.grounded,
          alreadyAlert: heightened || e.state === 'suspicious' || e.state === 'investigate' || e.state === 'chase',
        });
        const prevSusp = e.suspicion;
        e.suspicion = Math.min(100, e.suspicion + rate * dt);
        e.investigateX = px;
        e.investigateY = p.y + p.h;
        e.alertMemoryTimer = 14;

        if (e.suspicion >= 68) {
          if (e.state !== 'chase') {
            this.raiseAlert(26);
            this.callbacks.onSound?.('spotted', 0.9);
            const radioRange = e.type === 'supervisor' || e.type === 'elite' || e.type === 'police' ? 540 : 360;
            this.setEnemyCallout(e, e.type === 'dog' ? 'BARK!' : 'INTRUDER!', 2.4);
            this.alertNearbyGuards(ex, ey, px, p.y + p.h, radioRange);
          }
          e.state = 'chase';
          e.stateTimer = 6.5;
        } else if (e.suspicion >= 18) {
          if (e.state === 'patrol' || prevSusp < 18) {
            this.setEnemyCallout(e, e.type === 'dog' ? 'GRRR?' : 'HUH?!', 1.8);
          }
          if (e.state !== 'chase') {
            e.state = e.suspicion >= 42 ? 'investigate' : 'suspicious';
            e.stateTimer = e.state === 'investigate' ? 6.5 : 0.55;
            e.searchSweepCount = 0;
          }
          this.raiseAlert(16 * dt);
        }
      } else {
        // Slower suspicion decay when recently alerted so guards stay sharp
        const decayRate = heightened ? 10 : 15;
        e.suspicion = Math.max(0, e.suspicion - decayRate * dt);
        if (e.state === 'suspicious') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            // Proactively walk over to check what triggered suspicion instead of going oblivious!
            e.state = 'investigate';
            e.stateTimer = 6.5;
            e.searchSweepCount = 0;
            this.setEnemyCallout(e, 'CHECKING...', 1.8);
          }
        } else if (e.state === 'chase') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'investigate';
            e.stateTimer = 6.0;
            e.searchSweepCount = 0;
            e.attackWindup = 0;
            this.setEnemyCallout(e, 'SEARCHING...', 2.2);
          }
        } else if (e.state === 'investigate') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.searchSweepCount = 0;
            this.setEnemyCallout(e, 'ALL CLEAR', 1.5);
          }
        }
      }

      // Movement & Tactical Execution
      if (e.state === 'patrol') {
        if ((e.patrolPauseTimer ?? 0) > 0) {
          e.patrolPauseTimer = Math.max(0, (e.patrolPauseTimer ?? 0) - dt);
          e.vx = 0;
          if (e.patrolPauseTimer <= 0) {
            e.facing = e.facing === 1 ? -1 : 1;
          }
        } else {
          const targetX = e.facing === 1 ? e.patrolMaxX : e.patrolMinX;
          const dir = targetX > e.x ? 1 : -1;
          const patrolBoost = heightened ? 0.96 : 0.78;
          e.vx = dir * e.speed * patrolBoost;
          const nextEX = e.x + e.vx * dt;
          if (this.enemyBlockedByWallOrDoor(nextEX, e) || Math.abs(e.x - targetX) < 8) {
            e.vx = 0;
            e.patrolPauseTimer = heightened ? 0.45 : 0.85;
          } else {
            e.x = nextEX;
          }
        }
      } else if (e.state === 'suspicious') {
        e.facing = e.investigateX >= ex ? 1 : -1;
        e.vx = 0;
      } else if (e.state === 'investigate') {
        const movedVert = this.tryEnemyFloorTransition(e, e.investigateY, dt);
        if (!movedVert) {
          const dx = e.investigateX - ex;
          if (Math.abs(dx) > 18) {
            const dir: 1 | -1 = dx > 0 ? 1 : -1;
            e.facing = dir;
            e.vx = dir * e.speed * 1.12;
            const nextEX = Math.max(40, Math.min(this.blueprint.worldWidth - e.w - 40, e.x + e.vx * dt));
            if (!this.enemyBlockedByWallOrDoor(nextEX, e)) {
              e.x = nextEX;
            } else {
              // Blocked by wall/locked door — inspect here and sweep
              e.investigateX = ex;
              e.vx = 0;
            }
          } else {
            e.vx = 0;
            // If standing next to a switched-off light switch on this floor, restore lights!
            const offLight = this.blueprint.devices.find(
              (d) => d.type === 'light_switch' && !d.active && d.floor === e.floor && Math.abs(d.x + d.w / 2 - ex) < 42
            );
            if (offLight) {
              offLight.active = true;
              for (const fl of this.blueprint.floors) {
                if (fl.floor === offLight.floor) fl.lit = true;
              }
              this.setEnemyCallout(e, 'LIGHTS BACK ON', 2.0);
              this.callbacks.onSound?.('click', 0.5);
            }
            // Perform a 2-direction look-around sweep before giving up
            e.searchSweepTimer = (e.searchSweepTimer ?? 0) + dt;
            if (e.searchSweepTimer >= 0.95) {
              e.searchSweepTimer = 0;
              e.searchSweepCount = (e.searchSweepCount ?? 0) + 1;
              e.facing = e.facing === 1 ? -1 : 1;
              if (e.searchSweepCount === 1) {
                this.setEnemyCallout(e, 'ANYONE HERE?', 1.6);
              }
              if (e.searchSweepCount >= 2) {
                e.state = 'patrol';
                e.searchSweepCount = 0;
              }
            }
          }
        }
      } else if (e.state === 'repair') {
        const dir = e.investigateX > ex ? 1 : -1;
        e.facing = dir;
        if (Math.abs(e.investigateX - ex) > 20) {
          e.vx = dir * e.speed * 0.95;
          const nextEX = e.x + e.vx * dt;
          if (!this.enemyBlockedByWallOrDoor(nextEX, e)) e.x = nextEX;
        } else {
          e.vx = 0;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            const cam = this.blueprint.devices.find((d) => d.type === 'camera' && !d.active && Math.abs(d.x - ex) < 55);
            if (cam) {
              cam.active = true;
              cam.hacked = false;
              cam.disabledTimer = 0;
              this.setEnemyCallout(e, 'CAM FIXED', 2.0);
              this.showBanner('Technician repaired a CCTV camera!');
            }
            e.state = 'patrol';
          }
        }
      } else if (e.state === 'chase') {
        const chaseTargetX = seesPlayer ? px : e.investigateX;
        const chaseTargetY = seesPlayer ? p.y + p.h : e.investigateY;
        const movedVert = this.tryEnemyFloorTransition(e, chaseTargetY, dt);

        if (!movedVert) {
          const dir: 1 | -1 = chaseTargetX > ex ? 1 : -1;
          e.facing = dir;
          const rangedType = e.type === 'armed_response' || e.type === 'police' || e.type === 'elite' || e.type === 'drone';
          const stopDist = seesPlayer ? (rangedType ? 145 : 26) : 14;
          const distToTarget = Math.abs(chaseTargetX - ex);

          if (distToTarget > stopDist) {
            e.vx = dir * e.speed * 1.38;
            const nextEX = Math.max(24, Math.min(this.blueprint.worldWidth - e.w - 24, e.x + e.vx * dt));
            if (!this.enemyBlockedByWallOrDoor(nextEX, e)) {
              e.x = nextEX;
            } else {
              e.vx = 0;
            }
          } else {
            e.vx = 0;
          }
        }

        // Telegraphed attack with crowd token pool (max 3 simultaneous attackers)
        const rangedType = e.type === 'armed_response' || e.type === 'police' || e.type === 'elite' || e.type === 'drone';
        if (seesPlayer && e.attackCooldown <= 0 && this.attackTokensInUse < 3) {
          const inRange = rangedType ? distToPlayer <= 255 : distToPlayer <= 44;
          if (inRange) {
            this.attackTokensInUse++;
            e.attackWindup += dt;
            const windupDuration = rangedType ? 0.5 : 0.32;
            if (e.attackWindup >= windupDuration) {
              e.attackWindup = 0;
              e.attackCooldown = rangedType ? 1.4 : 0.95;
              if (rangedType) {
                const ang = Math.atan2(py - ey, px - ex);
                this.projectiles.push({
                  active: true,
                  x: ex,
                  y: ey,
                  vx: Math.cos(ang) * 460,
                  vy: Math.sin(ang) * 460,
                  fromEnemy: true,
                  nonLethal: false,
                  damage: e.type === 'elite' ? 32 : 24,
                  life: 1.2,
                });
                this.callbacks.onSound?.('shot', 0.8);
              } else {
                this.damagePlayer(e.type === 'dog' ? 28 : 25, `Caught by ${e.type.replace('_', ' ')}`);
              }
            }
          } else {
            e.attackWindup = Math.max(0, e.attackWindup - dt * 2);
          }
        } else {
          e.attackWindup = Math.max(0, e.attackWindup - dt * 2);
        }
      }

      if (Math.abs(e.vx) > 6) {
        e.walkPhase += Math.abs(e.vx) * dt * 0.08;
      }
    }
  }

  private tryEnemyFloorTransition(e: EnemyEntity, targetBottomY: number, dt: number): boolean {
    const curBottomY = e.y + e.h;
    const dy = targetBottomY - curBottomY;
    if (Math.abs(dy) < 76) return false;

    // Drones fly smoothly toward target floor altitude
    if (e.type === 'drone') {
      const stepY = Math.sign(dy) * Math.min(Math.abs(dy), e.speed * 0.85 * dt);
      e.y += stepY;
      return false;
    }

    // Humanoid guards can climb stairs/elevators when hunting or investigating on another floor
    const ex = e.x + e.w / 2;
    const usable = this.blueprint.connectors.find(
      (c) =>
        (c.type === 'stairs' || c.type === 'elevator') &&
        Math.abs(c.x + c.w / 2 - ex) < 38 &&
        ((dy < 0 && c.yBottom >= curBottomY - 18 && c.yTop < curBottomY - 40) ||
          (dy > 0 && c.yTop <= curBottomY + 18 && c.yBottom > curBottomY + 40))
    );
    if (!usable) return false;

    const climbSpeed = e.speed * 1.15;
    if (dy < 0) {
      e.y = Math.max(usable.yTop - e.h, e.y - climbSpeed * dt);
      if (e.y <= usable.yTop - e.h + 2) {
        e.y = usable.yTop - e.h;
        e.floor += 1;
      }
    } else {
      e.y = Math.min(usable.yBottom - e.h, e.y + climbSpeed * dt);
      if (e.y >= usable.yBottom - e.h - 2) {
        e.y = usable.yBottom - e.h;
        e.floor -= 1;
      }
    }
    e.vx = 0;
    return true;
  }

  private alertNearbyGuards(fromX: number, fromY: number, targetX: number, targetY: number, radius = 420): void {
    for (const other of this.blueprint.enemies) {
      if (other.state === 'knocked_out' || other.state === 'stunned' || other.state === 'chase') continue;
      if (Math.hypot(other.x - fromX, other.y - fromY) < radius) {
        other.state = 'investigate';
        other.investigateX = targetX;
        other.investigateY = targetY;
        other.stateTimer = 8.5;
        other.searchSweepCount = 0;
        other.suspicion = Math.max(other.suspicion, 68);
        other.alertMemoryTimer = 16;
        this.setEnemyCallout(other, 'ON MY WAY!', 2.2);
      }
    }
  }

  private enemyBlockedByWallOrDoor(nextX: number, e: EnemyEntity): boolean {
    if (e.type === 'drone') return false;
    for (const w of this.blueprint.walls) {
      if (this.rectsOverlap(nextX, e.y + 4, e.w, e.h - 8, w.x, w.y, w.w, w.h)) return true;
    }
    for (const d of this.blueprint.devices) {
      if ((d.type === 'locked_door' || d.type === 'electronic_door' || d.type === 'biometric_door') && d.locked) {
        if (this.rectsOverlap(nextX, e.y + 4, e.w, e.h - 8, d.x, d.y, d.w, d.h)) return true;
      }
    }
    return false;
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Wall impact
      let hitWall = false;
      for (const w of this.blueprint.walls) {
        if (pr.x >= w.x && pr.x <= w.x + w.w && pr.y >= w.y && pr.y <= w.y + w.h) {
          hitWall = true;
          this.spawnParticles(pr.x, pr.y, 6, '#CBD5E1', 'spark', 90);
          break;
        }
      }
      if (hitWall) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromEnemy) {
        if (!p.hidingSpotId && pr.x >= p.x && pr.x <= p.x + p.w && pr.y >= p.y && pr.y <= p.y + p.h) {
          this.damagePlayer(pr.damage, 'Neutralized by armed security');
          this.projectiles.splice(i, 1);
        }
      } else {
        // Player projectile hits enemy or camera
        let consumed = false;
        for (const e of this.blueprint.enemies) {
          if (e.state === 'knocked_out') continue;
          if (pr.x >= e.x && pr.x <= e.x + e.w && pr.y >= e.y && pr.y <= e.y + e.h) {
            e.hp -= pr.damage;
            e.hitFlash = 0.14;
            this.hitstop = 0.04;
            this.camera.shakeTrauma = Math.min(1, this.camera.shakeTrauma + 0.28);
            this.spawnParticles(pr.x, pr.y, 12, pr.nonLethal ? '#38B2AC' : '#E5A93C', 'spark', 130);
            if (e.hp <= 0 || pr.nonLethal) {
              e.state = 'knocked_out';
              this.takedowns++;
              this.callbacks.onSound?.('takedown', 0.8);
            } else {
              e.state = 'chase';
              e.suspicion = 100;
              e.stateTimer = 7;
            }
            consumed = true;
            break;
          }
        }
        if (!consumed) {
          for (const d of this.blueprint.devices) {
            if (d.type === 'camera' && d.active && Math.hypot(pr.x - (d.x + d.w / 2), pr.y - (d.y + d.h / 2)) < 20) {
              d.active = false;
              d.disabledTimer = 25;
              this.spawnParticles(d.x + d.w / 2, d.y + d.h / 2, 12, '#E5A93C', 'spark', 110);
              this.callbacks.onSound?.('emp', 0.65);
              this.showBanner(`${d.label} disabled!`);
              consumed = true;
              break;
            }
          }
        }
        if (consumed) this.projectiles.splice(i, 1);
      }
    }
  }

  private damagePlayer(amount: number, reason: string): void {
    this.player.hp = Math.max(0, this.player.hp - amount);
    this.player.hitFlash = 0.18;
    this.hitstop = 0.05;
    this.camera.shakeTrauma = Math.min(1, this.camera.shakeTrauma + 0.55);
    this.spawnParticles(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, 14, '#E0474C', 'spark', 150);
    this.callbacks.onSound?.('hurt', 0.9);

    if (this.player.hp <= 0) {
      this.finishMission(false, reason, false);
    }
  }

  private updateAlarmDecay(dt: number): void {
    const anyChasing = this.blueprint.enemies.some((e) => e.state === 'chase');
    if (this.alarmStage === 4 && this.policeEta > 0) {
      this.policeEta = Math.max(0, this.policeEta - dt);
      if (this.policeEta <= 0 && !this.policeSpawned) {
        this.alertScore = Math.max(this.alertScore, 100);
        this.alarmStage = 5;
        this.alarmStageMax = Math.max(this.alarmStageMax, 5) as AlarmStage;
        this.spawnPoliceReinforcements();
      }
    }
    if (!anyChasing && this.alertScore > 0 && this.alarmStage < 5) {
      this.alertScore = Math.max(0, this.alertScore - 3.2 * dt);
      this.alarmStage = computeAlarmStageFromAlertScore(this.alertScore);
    }
  }

  private computeActivePrompt(): void {
    const p = this.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    if (p.hidingSpotId) {
      this.activePrompt = { label: 'Exit Hiding', key: 'E', x: px, y: p.y - 14, kind: 'hide', targetId: p.hidingSpotId };
      return;
    }

    // 1. Stealth Takedown check
    const takedownTarget = this.findTakedownTarget();
    if (takedownTarget) {
      this.activePrompt = {
        label: 'Stealth Takedown',
        key: 'F',
        x: takedownTarget.x + takedownTarget.w / 2,
        y: takedownTarget.y - 12,
        kind: 'takedown',
        targetId: takedownTarget.id,
      };
      return;
    }

    // 2. Security Devices (Doors, Terminals, Light Switches)
    for (const dev of this.blueprint.devices) {
      const dist = Math.hypot(dev.x + dev.w / 2 - px, dev.y + dev.h / 2 - py);
      if (dist > 64) continue;
      if (dev.type === 'terminal' && !dev.hacked) {
        this.activePrompt = { label: `Hack ${dev.label}`, key: 'E', x: dev.x + dev.w / 2, y: dev.y - 12, kind: 'terminal', targetId: dev.id };
        return;
      }
      if ((dev.type === 'locked_door' || dev.type === 'electronic_door' || dev.type === 'biometric_door') && dev.locked) {
        const verb = dev.type === 'locked_door' ? 'Pick Lock' : 'Hack Lock';
        this.activePrompt = { label: `${verb}: ${dev.label}`, key: 'E', x: dev.x + dev.w / 2, y: dev.y - 10, kind: 'door', targetId: dev.id };
        return;
      }
      if (dev.type === 'light_switch') {
        this.activePrompt = {
          label: dev.active ? 'Kill Lights' : 'Restore Lights',
          key: 'E',
          x: dev.x + dev.w / 2,
          y: dev.y - 10,
          kind: 'light',
          targetId: dev.id,
        };
        return;
      }
    }

    // 3. Ceiling Vent entry
    for (const v of this.blueprint.vents) {
      const nearLeft = Math.hypot(px - v.x1, py - (v.y + 42)) < 48;
      const nearRight = Math.hypot(px - v.x2, py - (v.y + 42)) < 48;
      if (nearLeft || nearRight) {
        this.activePrompt = { label: 'Enter Vent Duct', key: 'E', x: px, y: v.y - 8, kind: 'vent', targetId: v.id };
        return;
      }
    }

    // 4. Hiding Spot
    for (const h of this.blueprint.hidingSpots) {
      if (Math.hypot(h.x + h.w / 2 - px, h.y + h.h / 2 - py) < 44) {
        this.activePrompt = {
          label: h.type === 'cabinet' ? 'Hide in Cabinet' : 'Slip into Shadow',
          key: 'E',
          x: h.x + h.w / 2,
          y: h.y - 10,
          kind: 'hide',
          targetId: h.id,
        };
        return;
      }
    }

    this.activePrompt = null;
  }

  private findTakedownTarget(): EnemyEntity | null {
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;
    for (const e of this.blueprint.enemies) {
      if (e.state === 'knocked_out' || e.type === 'drone') continue;
      const dist = Math.hypot(e.x + e.w / 2 - px, e.y + e.h / 2 - py);
      if (dist <= 52) return e;
    }
    return null;
  }

  public triggerInteraction(): void {
    const prompt = this.activePrompt;
    if (!prompt) return;

    if (prompt.kind === 'hide') {
      if (this.player.hidingSpotId) {
        this.player.hidingSpotId = null;
      } else {
        const spot = this.blueprint.hidingSpots.find((s) => s.id === prompt.targetId);
        if (spot) {
          const px = this.player.x + this.player.w / 2;
          const py = this.player.y + this.player.h / 2;
          // If an awake guard directly sees the player slip into a hiding spot, they remember and check it!
          for (const e of this.blueprint.enemies) {
            if (e.state === 'knocked_out' || e.state === 'stunned') continue;
            const ex = e.x + e.w / 2;
            const ey = e.y + 16;
            const sameFloor = Math.abs(e.y + e.h - (this.player.y + this.player.h)) < 76;
            if (
              sameFloor &&
              isPointInVisionCone({
                originX: ex,
                originY: ey,
                targetX: px,
                targetY: py,
                facingAngle: e.facing === 1 ? 0 : Math.PI,
                halfAngle: e.visionAngle * 1.15,
                maxRange: e.visionRange,
              }) &&
              !this.lineBlockedByWall(ex, ey, px, py)
            ) {
              e.sawPlayerHideId = spot.id;
              e.state = 'investigate';
              e.investigateX = spot.x + spot.w / 2;
              e.investigateY = spot.y + spot.h;
              e.stateTimer = 7;
              e.suspicion = Math.max(e.suspicion, 72);
              this.setEnemyCallout(e, 'SAW YOU HIDE!', 2.4);
            }
          }
          this.player.hidingSpotId = spot.id;
          this.player.x = spot.x + (spot.w - this.player.w) / 2;
          this.player.vx = 0;
          this.callbacks.onSound?.('click', 0.4);
        }
      }
      return;
    }

    if (prompt.kind === 'vent') {
      const vent = this.blueprint.vents.find((v) => v.id === prompt.targetId);
      if (vent) {
        this.player.inVent = true;
        this.player.h = 26;
        this.player.y = vent.y;
        this.callbacks.onSound?.('click', 0.45);
        this.showBanner('Inside Ceiling Vent — press Down or Jump to drop');
      }
      return;
    }

    if (prompt.kind === 'light') {
      this.toggleCrosslinkDevice(prompt.targetId);
      return;
    }

    if (prompt.kind === 'terminal') {
      const dev = this.blueprint.devices.find((d) => d.id === prompt.targetId);
      if (dev) this.callbacks.onRequestHacking?.(dev);
      return;
    }

    if (prompt.kind === 'door') {
      const dev = this.blueprint.devices.find((d) => d.id === prompt.targetId);
      if (!dev) return;
      if (dev.type === 'locked_door') {
        this.callbacks.onRequestLockpick?.(dev);
      } else {
        this.callbacks.onRequestHacking?.(dev);
      }
      return;
    }

    if (prompt.kind === 'takedown') {
      this.triggerWeaponOrTakedown();
    }
  }

  public triggerWeaponOrTakedown(): void {
    if (this.player.attackCooldown > 0 || this.player.hidingSpotId) return;

    // Prioritize silent close-quarters stealth takedown if beside an enemy
    const closeEnemy = this.findTakedownTarget();
    if (closeEnemy) {
      closeEnemy.state = 'knocked_out';
      closeEnemy.hp = 0;
      closeEnemy.hitFlash = 0.16;
      this.takedowns++;
      this.player.attackCooldown = 0.55;
      this.hitstop = 0.055;
      this.camera.shakeTrauma = Math.min(1, this.camera.shakeTrauma + 0.35);
      this.spawnParticles(closeEnemy.x + closeEnemy.w / 2, closeEnemy.y + 18, 14, '#E5A93C', 'spark', 125);
      this.callbacks.onSound?.('takedown', 0.9);
      this.showBanner('Silent Takedown!');
      return;
    }

    const weaponDef = WEAPONS.find((w) => w.id === this.save.equippedWeapon) || WEAPONS[0];
    if (weaponDef.id === 'takedown_gloves') {
      this.showBanner('Get close behind a guard for Silent Takedown.');
      return;
    }

    if (this.player.weaponAmmo <= 0) {
      this.showBanner(`${weaponDef.name}: Empty`);
      return;
    }

    const lvl = Math.max(1, this.save.weaponLevels[weaponDef.id] || 1);
    this.player.weaponAmmo--;
    this.player.attackCooldown = Math.max(0.32, 0.8 - lvl * 0.07);

    const px = this.player.x + this.player.w / 2 + this.player.facing * 12;
    const py = this.player.y + 18;
    const speed = 560;
    const damage = weaponDef.baseStats.effectiveness + lvl * 12;

    this.projectiles.push({
      active: true,
      x: px,
      y: py,
      vx: this.player.facing * speed,
      vy: 0,
      fromEnemy: false,
      nonLethal: weaponDef.nonLethal,
      damage,
      life: weaponDef.baseStats.range / speed,
    });

    const noise = Math.max(0, 140 - (weaponDef.baseStats.noiseReduction + lvl * 4));
    if (noise > 25) this.emitSoundEvent(px, py, noise * 2.1, true);
    this.callbacks.onSound?.(weaponDef.nonLethal ? 'stun_fire' : 'shot', 0.7);
  }

  public grantFieldRetry(): void {
    this.finished = false;
    this.player.hp = this.player.maxHp;
    this.player.x = this.blueprint.spawn.x;
    this.player.y = this.blueprint.spawn.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.alertScore = Math.min(this.alertScore, 20);
    this.alarmStage = computeAlarmStageFromAlertScore(this.alertScore);
    for (const e of this.blueprint.enemies) {
      if (e.state === 'chase') {
        e.state = 'patrol';
        e.suspicion = 0;
      }
    }
    this.showBanner('Field Retry Activated — Back in the shadows!');
  }

  private finishMission(victory: boolean, failReason: string | undefined, usedRooftopExit: boolean): void {
    if (this.finished) return;
    this.finished = true;

    const lootCollected = this.blueprint.loot.filter((l) => l.collected).length;
    const lootValue = this.blueprint.loot.filter((l) => l.collected).reduce((acc, l) => acc + l.value, 0);

    const summary = evaluateRunSummary({
      blueprint: this.blueprint,
      victory,
      failReason,
      timeSeconds: this.elapsed,
      detections: this.detections,
      alarmStageMax: this.alarmStageMax,
      lootCollected,
      totalLoot: this.blueprint.loot.length,
      lootValue,
      takedowns: this.takedowns,
      hacksCompleted: this.hacksCompleted,
      usedRooftopExit,
      save: this.save,
    });

    this.callbacks.onSound?.(victory ? 'victory' : 'defeat', 1);
    this.callbacks.onMissionEnd?.(summary);
  }

  private lineBlockedByWall(x1: number, y1: number, x2: number, y2: number): boolean {
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      for (const w of this.blueprint.walls) {
        if (sx >= w.x && sx <= w.x + w.w && sy >= w.y && sy <= w.y + w.h) return true;
      }
      for (const d of this.blueprint.devices) {
        if ((d.type === 'locked_door' || d.type === 'electronic_door' || d.type === 'biometric_door') && d.locked) {
          if (sx >= d.x && sx <= d.x + d.w && sy >= d.y && sy <= d.y + d.h) return true;
        }
      }
    }
    return false;
  }

  private rectsOverlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  public getHudSnapshot(): HudSnapshot {
    const lootCollected = this.blueprint.loot.filter((l) => l.collected).length;
    const hasPrimaryLoot = this.blueprint.loot.some((l) => l.primary && l.collected);
    return {
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      alarmStage: this.alarmStage,
      alertScore: Math.round(this.alertScore),
      lootCollected,
      totalLoot: this.blueprint.loot.length,
      hasPrimaryLoot,
      timeSeconds: Math.floor(this.elapsed),
      detections: this.detections,
      crosslinkMode: this.crosslinkMode,
      hiding: Boolean(this.player.hidingSpotId),
      inVent: this.player.inVent,
      crouching: this.player.crouching,
      weaponAmmo: this.player.weaponAmmo,
      maxWeaponAmmo: this.player.maxWeaponAmmo,
      gadgetCharges: { ...this.gadgetCharges },
      gadgetCooldowns: { ...this.gadgetCooldowns },
      activePrompt: this.activePrompt,
      statusBanner: this.statusBannerTimer > 0 ? this.statusBanner : '',
      policeEta: Math.ceil(this.policeEta),
    };
  }
}
