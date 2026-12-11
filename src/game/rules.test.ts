import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, computeHideoutSecurityRating, createInitialSaveData, GADGETS, WEAPONS } from './catalog';
import { generateMissionBlueprint } from './levelGenerator';
import {
  applyRunToSave,
  claimAchievementReward,
  claimDailyReward,
  computeAlarmStageFromAlertScore,
  computeDetectionRate,
  computePlayerNoiseRadius,
  evaluateRunSummary,
  exportSaveJson,
  importSaveJson,
  isPointInVisionCone,
  purchaseHideoutUpgrade,
  purchaseOrUpgradeGadget,
  purchaseOrUpgradeWeapon,
  shouldNoticePeripheralPresence,
} from './rules';
import { StealthEngine } from './engine';

test('all 10 chapters and 100 missions generate unique, valid, playable architectural blueprints', () => {
  assert.equal(CHAPTERS.length, 10);
  const seenSignatures = new Set<string>();

  for (let lvl = 1; lvl <= 100; lvl++) {
    const bp = generateMissionBlueprint(lvl);
    assert.equal(bp.levelNumber, lvl);
    assert.equal(bp.chapterId, Math.ceil(lvl / 10));
    assert.ok(bp.floors.length >= 4, `Level ${lvl} should have exterior + interior floors`);
    assert.ok(bp.exits.length >= 3, `Level ${lvl} should have multiple escape routes`);
    assert.ok(bp.loot.some((l) => l.primary), `Level ${lvl} must have a primary target`);
    assert.ok(bp.enemies.length >= 2, `Level ${lvl} should have patrolling enemies`);
    assert.ok(bp.devices.some((d) => d.type === 'terminal'), `Level ${lvl} must have hackable terminals`);
    assert.ok(bp.spawn.x > 0 && bp.spawn.x < bp.worldWidth);

    const sig = `${bp.title}|${bp.worldWidth}|${bp.numFloors}|${bp.enemies.length}|${bp.devices.length}|${bp.loot[0].x}`;
    seenSignatures.add(sig);
  }

  assert.ok(seenSignatures.size >= 95, `Expected distinct blueprints across 100 missions, got ${seenSignatures.size}`);
});

test('vision cone, hearing noise, and 6-stage alarm progression math behave accurately', () => {
  assert.equal(
    isPointInVisionCone({
      originX: 100,
      originY: 100,
      targetX: 200,
      targetY: 100,
      facingAngle: 0,
      halfAngle: 0.45,
      maxRange: 180,
    }),
    true
  );

  // Behind guard should not be seen
  assert.equal(
    isPointInVisionCone({
      originX: 100,
      originY: 100,
      targetX: 40,
      targetY: 100,
      facingAngle: 0,
      halfAngle: 0.45,
      maxRange: 180,
    }),
    false
  );

  // Crouching generates far less noise than running
  const crouchNoise = computePlayerNoiseRadius({ speedX: 90, crouching: true, inAir: false, landingImpact: false, motionDefenseLevel: 0 });
  const runNoise = computePlayerNoiseRadius({ speedX: 220, crouching: false, inAir: false, landingImpact: false, motionDefenseLevel: 0 });
  assert.ok(crouchNoise < runNoise);

  // All 6 alarm stages reachable
  assert.equal(computeAlarmStageFromAlertScore(0), 0);
  assert.equal(computeAlarmStageFromAlertScore(15), 1);
  assert.equal(computeAlarmStageFromAlertScore(40), 2);
  assert.equal(computeAlarmStageFromAlertScore(65), 3);
  assert.equal(computeAlarmStageFromAlertScore(85), 4);
  assert.equal(computeAlarmStageFromAlertScore(105), 5);
  assert.equal(computeAlarmStageFromAlertScore(130), 6);
});

test('stealth engine survives first 5 seconds without player input and handles movement + hacking + victory', () => {
  const save = createInitialSaveData();
  const bp = generateMissionBlueprint(1);
  const summaries: Array<ReturnType<typeof evaluateRunSummary>> = [];
  const engine = new StealthEngine(bp, save, {
    onMissionEnd: (summary) => {
      summaries.push(summary);
    },
  });

  const idleInput = {
    left: false,
    right: false,
    up: false,
    down: false,
    crouch: false,
    sprint: false,
    jumpHeld: false,
    jumpJustPressed: false,
    interactJustPressed: false,
    attackJustPressed: false,
    gadgetJustPressed: null,
  };

  for (let i = 0; i < 300; i++) {
    engine.step(1 / 60, idleInput);
  }
  assert.equal(engine.finished, false, 'Player should survive 5 seconds idle at safe exterior spawn');
  assert.equal(engine.player.hp, 100);
  assert.equal(engine.alarmStage, 0);

  // Hack terminal and verify linked devices are bypassed
  const term = engine.blueprint.devices.find((d) => d.type === 'terminal')!;
  engine.completeHacking(term.id, true);
  assert.equal(term.hacked, true);
  assert.equal(engine.hacksCompleted, 1);

  // Collect primary loot and move to West Getaway Van exit
  const primary = engine.blueprint.loot.find((l) => l.primary)!;
  primary.collected = true;
  const westExit = engine.blueprint.exits[0];
  engine.player.x = westExit.x + 12;
  engine.player.y = westExit.y + 12;
  engine.step(1 / 60, idleInput);

  assert.equal(engine.finished, true);
  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].victory, true);
  assert.equal(summaries[0].stars, 3);
});

test('economy, gadget/weapon/hideout upgrades, daily rewards, achievements, and save export/import work', () => {
  let save = createInitialSaveData();
  save.coins = 3000;

  assert.equal(GADGETS.length, 14);
  assert.equal(WEAPONS.length, 5);

  // Unlock camera jammer & upgrade it
  const afterGadget = purchaseOrUpgradeGadget(save, 'camera_jammer');
  assert.ok(afterGadget);
  assert.ok(afterGadget!.unlockedGadgets.includes('camera_jammer'));
  assert.equal(afterGadget!.gadgetLevels.camera_jammer, 1);

  const afterGadgetUpgrade = purchaseOrUpgradeGadget(afterGadget!, 'camera_jammer');
  assert.ok(afterGadgetUpgrade);
  assert.equal(afterGadgetUpgrade!.gadgetLevels.camera_jammer, 2);

  // Unlock stun gun
  const afterWeapon = purchaseOrUpgradeWeapon(afterGadgetUpgrade!, 'stun_gun');
  assert.ok(afterWeapon);
  assert.equal(afterWeapon!.equippedWeapon, 'stun_gun');

  // Upgrade hideout security
  const beforeRating = computeHideoutSecurityRating(afterWeapon!);
  const afterHideout = purchaseHideoutUpgrade(afterWeapon!, 'booby_traps');
  assert.ok(afterHideout);
  assert.ok(computeHideoutSecurityRating(afterHideout!) > beforeRating);

  // Daily reward only claims once per day
  const daily1 = claimDailyReward(afterHideout!, '2026-12-11');
  assert.ok(daily1);
  assert.equal(claimDailyReward(daily1!.save, '2026-12-11'), null);

  // Apply mission victory & claim First Score achievement
  const bp = generateMissionBlueprint(1);
  const summary = evaluateRunSummary({
    blueprint: bp,
    victory: true,
    timeSeconds: 45,
    detections: 0,
    alarmStageMax: 0,
    lootCollected: bp.loot.length,
    totalLoot: bp.loot.length,
    lootValue: 900,
    takedowns: 1,
    hacksCompleted: 1,
    usedRooftopExit: false,
    save: daily1!.save,
  });
  const afterRun = applyRunToSave(daily1!.save, summary, bp.targetItemName);
  assert.equal(afterRun.highestUnlockedLevel, 2);
  assert.ok(afterRun.collectedTrophies.includes(bp.targetItemName));

  const afterAch = claimAchievementReward(afterRun, 'first_heist');
  assert.ok(afterAch);
  assert.ok(afterAch!.claimedAchievements.includes('first_heist'));

  // Cloud-ready JSON export/import roundtrip
  const json = exportSaveJson(afterAch!);
  const reimported = importSaveJson(json);
  assert.ok(reimported);
  assert.equal(reimported!.coins, afterAch!.coins);
  assert.equal(reimported!.highestUnlockedLevel, 2);
});

test('intuitive guard AI reacts rapidly to vision, peripheral presence, lights out, and fallen teammates', () => {
  // Pure detection rate & peripheral awareness checks
  const closeRate = computeDetectionRate({
    dist: 60,
    maxRange: 220,
    crouching: false,
    inDark: false,
    movingFast: false,
    alreadyAlert: false,
  });
  const crouchedDarkRate = computeDetectionRate({
    dist: 170,
    maxRange: 220,
    crouching: true,
    inDark: true,
    movingFast: false,
    alreadyAlert: false,
  });
  assert.ok(closeRate > crouchedDarkRate * 2, 'Close standing intruder should be spotted far faster than crouched stealth');

  assert.equal(
    shouldNoticePeripheralPresence({
      dist: 48,
      sameFloor: true,
      playerCrouching: false,
      playerSpeed: 120,
      concealed: false,
      enemyHearing: 175,
    }),
    true
  );
  assert.equal(
    shouldNoticePeripheralPresence({
      dist: 48,
      sameFloor: true,
      playerCrouching: true,
      playerSpeed: 80,
      concealed: false,
      enemyHearing: 175,
    }),
    false
  );

  // Live engine AI reactions: entering in front of a guard rapidly triggers chase + callout
  const save = createInitialSaveData();
  const bp = generateMissionBlueprint(1);
  const engine = new StealthEngine(bp, save);
  const idleInput = {
    left: false,
    right: false,
    up: false,
    down: false,
    crouch: false,
    sprint: false,
    jumpHeld: false,
    jumpJustPressed: false,
    interactJustPressed: false,
    attackJustPressed: false,
    gadgetJustPressed: null,
  };

  // Unlock front door and place player inside lobby directly in front of guard 0
  const frontDoor = engine.blueprint.devices.find((d) => d.type === 'locked_door' && d.floor === 0)!;
  frontDoor.locked = false;
  frontDoor.active = false;
  const guard0 = engine.blueprint.enemies[0];
  guard0.facing = -1;
  engine.player.x = guard0.x - 70;
  engine.player.y = guard0.y;

  // Within ~0.45s (28 frames), guard must lock on and enter chase
  for (let i = 0; i < 32; i++) {
    engine.step(1 / 60, idleInput);
  }
  assert.equal(guard0.state, 'chase', 'Guard should quickly enter chase when player enters in front of them');
  assert.ok(guard0.calloutText && guard0.calloutText.length > 0, 'Guard should display a tactical callout');

  // Lights-out reaction on a fresh engine instance
  const engine2 = new StealthEngine(generateMissionBlueprint(1), save);
  const light0 = engine2.blueprint.devices.find((d) => d.type === 'light_switch' && d.floor === 0)!;
  const lobbyGuard = engine2.blueprint.enemies.find((e) => e.floor === 0)!;
  engine2.player.x = light0.x;
  engine2.player.y = light0.y;
  engine2.toggleCrosslinkDevice(light0.id);
  assert.equal(light0.active, false);
  assert.equal(lobbyGuard.state, 'investigate', 'Guard should investigate when floor lights are killed');
  assert.equal(lobbyGuard.calloutText, 'LIGHTS OUT?!');
});

