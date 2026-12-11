import { CHAPTERS } from './catalog';
import { StealthEngine } from './engine';
import { EnemyEntity, LootItem, SecurityDevice } from './types';

export function renderStealthScene(
  ctx: CanvasRenderingContext2D,
  engine: StealthEngine,
  width: number,
  height: number,
  bgImage: HTMLImageElement | null
): void {
  const bp = engine.blueprint;
  const chapter = CHAPTERS[bp.chapterId - 1];
  const p = engine.player;

  // Compute camera with trauma shake
  const shake = engine.camera.shakeTrauma * engine.camera.shakeTrauma * 12;
  const shakeX = shake > 0.1 ? (Math.random() - 0.5) * 2 * shake : 0;
  const shakeY = shake > 0.1 ? (Math.random() - 0.5) * 2 * shake : 0;

  const camX = Math.max(-40, Math.min(Math.max(0, bp.worldWidth - width + 40), engine.camera.x)) + shakeX;
  const minCamY = Math.min(-60, bp.worldHeight - height + 40);
  const maxCamY = Math.max(minCamY, bp.worldHeight - height + 40);
  const camY = Math.max(minCamY, Math.min(maxCamY, engine.camera.y)) + shakeY;

  // 1. Deep Midnight Sky over static backdrop
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = engine.crosslinkMode ? 'rgba(6, 16, 24, 0.85)' : 'rgba(8, 12, 20, 0.62)';
  ctx.fillRect(0, 0, width, height);

  // Subtle distant silhouette towers for depth
  ctx.fillStyle = 'rgba(11, 16, 26, 0.72)';
  for (let i = 0; i < 12; i++) {
    const bx = ((i * 190 - camX * 0.2) % (width + 260)) - 80;
    const bh = 130 + ((i * 73) % 200);
    ctx.fillRect(bx, height - bh, 82 + (i % 3) * 24, bh);
  }

  ctx.save();
  ctx.translate(-Math.round(camX), -Math.round(camY));

  // 2. Building Interior Backdrops & Floors
  const minBuildingX = Math.min(...bp.floors.filter((f) => !f.isRoof && f.x > 100).map((f) => f.x));
  const maxBuildingX = Math.max(...bp.floors.filter((f) => !f.isRoof && f.x + f.w < bp.worldWidth - 100).map((f) => f.x + f.w));
  const topRoofY = Math.min(...bp.floors.map((f) => f.y));
  const bottomY = Math.max(...bp.floors.map((f) => f.y));

  // Main building outer structural shell
  ctx.fillStyle = '#0F1520';
  ctx.fillRect(minBuildingX, topRoofY, maxBuildingX - minBuildingX, bottomY - topRoofY);
  ctx.strokeStyle = '#2B364A';
  ctx.lineWidth = 2;
  ctx.strokeRect(minBuildingX, topRoofY, maxBuildingX - minBuildingX, bottomY - topRoofY);

  // Render individual rooms & floor slabs
  for (const fl of bp.floors) {
    const isInterior = fl.x >= minBuildingX - 10 && fl.x + fl.w <= maxBuildingX + 10 && !fl.isRoof;
    if (isInterior) {
      const roomTop = fl.y - bp.floorHeight;
      if (fl.isVault) {
        ctx.fillStyle = fl.lit ? '#292016' : '#161318';
      } else if (fl.isBasement) {
        ctx.fillStyle = '#0D1219';
      } else if (fl.lit) {
        ctx.fillStyle = '#201F21';
      } else {
        ctx.fillStyle = '#111621';
      }
      ctx.fillRect(fl.x, roomTop, fl.w, bp.floorHeight);

      // Warm ceiling lamp light cone in lit rooms (fast polygon instead of radial gradient)
      if (fl.lit && !engine.crosslinkMode) {
        const lampX = fl.x + fl.w / 2;
        ctx.fillStyle = 'rgba(229, 169, 60, 0.11)';
        ctx.beginPath();
        ctx.moveTo(lampX - 18, roomTop + 6);
        ctx.lineTo(lampX + 18, roomTop + 6);
        ctx.lineTo(lampX + Math.min(fl.w * 0.45, 160), fl.y);
        ctx.lineTo(lampX - Math.min(fl.w * 0.45, 160), fl.y);
        ctx.closePath();
        ctx.fill();

        // Lamp fixture
        ctx.fillStyle = '#E5A93C';
        ctx.fillRect(lampX - 16, roomTop + 2, 32, 4);
      }

      // Subtle architectural window panes or vault steel ribs
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let wx = fl.x + 28; wx < fl.x + fl.w - 30; wx += 74) {
        ctx.strokeRect(wx, roomTop + 26, 42, 48);
      }

      // Subtle architectural room label stenciled on back wall
      ctx.fillStyle = fl.isVault ? 'rgba(229, 169, 60, 0.48)' : 'rgba(148, 163, 184, 0.32)';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(fl.roomName.toUpperCase(), fl.x + 12, roomTop + 20);
    }

    // Floor slab beam
    ctx.fillStyle = fl.isRoof ? '#273244' : fl.isBasement ? '#1E2530' : '#232C3C';
    ctx.fillRect(fl.x, fl.y, fl.w, 12);
    ctx.fillStyle = fl.isVault ? 'rgba(229, 169, 60, 0.55)' : '#394760';
    ctx.fillRect(fl.x, fl.y, fl.w, 2);
  }

  // Street ground earth foundation extending cleanly to the bottom of the screen
  const groundY = bp.spawn.y + 48;
  const earthHeight = Math.max(bp.worldHeight - groundY, height + 240);
  ctx.fillStyle = '#090D14';
  ctx.fillRect(-120, groundY + 12, bp.worldWidth + 240, earthHeight);
  // Subtle sidewalk curb & asphalt markings
  ctx.fillStyle = '#182130';
  ctx.fillRect(-120, groundY + 12, bp.worldWidth + 240, 14);
  ctx.fillStyle = 'rgba(229, 169, 60, 0.25)';
  for (let rx = 20; rx < bp.worldWidth; rx += 96) {
    ctx.fillRect(rx, groundY + 46, 38, 3);
  }

  // 3. Ceiling Ventilation Ducts
  for (const v of bp.vents) {
    ctx.fillStyle = '#18212E';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.fillRect(v.x1, v.y - 4, v.x2 - v.x1, 18);
    ctx.strokeRect(v.x1, v.y - 4, v.x2 - v.x1, 18);
    // Vent entry grates
    ctx.fillStyle = '#38B2AC';
    ctx.fillRect(v.x1 + 2, v.y + 12, 22, 4);
    ctx.fillRect(v.x2 - 24, v.y + 12, 22, 4);
  }

  // 4. Vertical Connectors (Stairs, Ladders, Elevators, Roof Hatch, Exterior Pipes)
  for (const c of bp.connectors) {
    if (c.type === 'stairs') {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.yBottom);
      ctx.lineTo(c.x + c.w, c.yTop);
      ctx.moveTo(c.x + 8, c.yBottom);
      ctx.lineTo(c.x + c.w + 8, c.yTop);
      ctx.stroke();
      const steps = 8;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const sx = c.x + c.w * t;
        const sy = c.yBottom + (c.yTop - c.yBottom) * t;
        ctx.fillStyle = '#64748B';
        ctx.fillRect(sx - 4, sy, 14, 3);
      }
    } else if (c.type === 'ladder' || c.type === 'window_climb' || c.type === 'vent_shaft') {
      ctx.strokeStyle = c.type === 'vent_shaft' ? '#38B2AC' : '#64748B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(c.x + 5, c.yTop);
      ctx.lineTo(c.x + 5, c.yBottom);
      ctx.moveTo(c.x + c.w - 5, c.yTop);
      ctx.lineTo(c.x + c.w - 5, c.yBottom);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      for (let ry = c.yTop + 12; ry < c.yBottom; ry += 16) {
        ctx.beginPath();
        ctx.moveTo(c.x + 5, ry);
        ctx.lineTo(c.x + c.w - 5, ry);
        ctx.stroke();
      }
    } else if (c.type === 'elevator') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(c.x, c.yTop, c.w, c.yBottom - c.yTop);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(c.x, c.yTop, c.w, c.yBottom - c.yTop);
      const carBottom = c.currentY ?? c.yBottom;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(c.x + 4, carBottom - 62, c.w - 8, 62);
      ctx.strokeStyle = '#E5A93C';
      ctx.strokeRect(c.x + 4, carBottom - 62, c.w - 8, 62);
    } else if (c.type === 'rooftop_hatch') {
      ctx.fillStyle = 'rgba(56, 178, 172, 0.16)';
      ctx.fillRect(c.x, c.yTop, c.w, c.yBottom - c.yTop);
      ctx.strokeStyle = '#38B2AC';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(c.x, c.yTop, c.w, c.yBottom - c.yTop);
      ctx.setLineDash([]);
      ctx.fillStyle = '#38B2AC';
      ctx.fillRect(c.x - 4, c.yTop - 5, c.w + 8, 5);
    }
  }

  // 5. Hiding Spots (Cabinets & Shadow Alcoves)
  for (const h of bp.hidingSpots) {
    if (h.type === 'cabinet') {
      ctx.fillStyle = '#1C2533';
      ctx.fillRect(h.x, h.y, h.w, h.h);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(h.x, h.y, h.w, h.h);
      ctx.fillStyle = '#334155';
      for (let sy = h.y + 8; sy < h.y + 24; sy += 5) {
        ctx.fillRect(h.x + 6, sy, h.w - 12, 2);
      }
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(h.x + h.w - 9, h.y + 30, 3, 8);
    } else {
      ctx.fillStyle = 'rgba(3, 6, 12, 0.72)';
      ctx.beginPath();
      ctx.roundRect(h.x - 4, h.y, h.w + 8, h.h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
      ctx.stroke();
    }
  }

  // 6. Solid Structural Walls
  ctx.fillStyle = '#2A3548';
  for (const w of bp.walls) {
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = '#475569';
    ctx.fillRect(w.x, w.y, 2, w.h);
    ctx.fillStyle = '#2A3548';
  }

  // 7. Escape Exits (Glowing green/amber extraction beacons once primary loot stolen)
  const hasPrimary = bp.loot.some((l) => l.primary && l.collected);
  for (const exit of bp.exits) {
    const sealed = Boolean(exit.lockedOnLockdown && engine.alarmStage >= 6);
    ctx.save();
    if (exit.type === 'street') {
      // Sleek matte getaway van silhouette
      ctx.fillStyle = sealed ? '#291518' : '#141B26';
      ctx.fillRect(exit.x, exit.y + 24, exit.w, exit.h - 24);
      ctx.strokeStyle = sealed ? '#E0474C' : hasPrimary ? '#10B981' : '#64748B';
      ctx.lineWidth = 2;
      ctx.strokeRect(exit.x, exit.y + 24, exit.w, exit.h - 24);
      // Wheels & headlights
      ctx.fillStyle = '#090C11';
      ctx.beginPath();
      ctx.arc(exit.x + 16, exit.y + exit.h - 2, 8, 0, Math.PI * 2);
      ctx.arc(exit.x + exit.w - 16, exit.y + exit.h - 2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hasPrimary && !sealed ? '#10B981' : '#E5A93C';
      ctx.fillRect(exit.x + exit.w - 5, exit.y + 36, 5, 8);
    } else {
      // Rooftop extraction zip-post
      ctx.strokeStyle = hasPrimary ? '#10B981' : '#64748B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(exit.x + exit.w / 2, exit.y + exit.h);
      ctx.lineTo(exit.x + exit.w / 2, exit.y + 8);
      ctx.lineTo(exit.x + exit.w + 48, exit.y - 36);
      ctx.stroke();
    }

    ctx.fillStyle = sealed ? '#E0474C' : hasPrimary ? '#34D399' : '#94A3B8';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(sealed ? 'LOCKED' : hasPrimary ? 'EXTRACT' : exit.type.toUpperCase(), exit.x + exit.w / 2, exit.y + 14);
    ctx.restore();
  }

  // 8. Security Devices
  for (const dev of bp.devices) {
    renderSecurityDevice(ctx, dev, engine);
  }

  // 9. Loot Valuables
  for (const item of bp.loot) {
    if (item.collected) continue;
    renderLootItem(ctx, item, engine.elapsed);
  }

  // 10. Decoys (Smoke clouds, Coins, Holograms)
  for (const d of engine.decoys) {
    ctx.save();
    if (d.kind === 'smoke') {
      const grad = ctx.createRadialGradient(d.x, d.y, 12, d.x, d.y, d.radius);
      grad.addColorStop(0, 'rgba(148, 163, 184, 0.58)');
      grad.addColorStop(1, 'rgba(30, 41, 59, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'holo') {
      ctx.globalAlpha = 0.55 + Math.sin(engine.elapsed * 18) * 0.15;
      ctx.fillStyle = '#38B2AC';
      ctx.fillRect(d.x - 10, d.y - 46, 20, 46);
    } else {
      ctx.fillStyle = '#E5A93C';
      ctx.beginPath();
      ctx.arc(d.x, d.y - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 11. Enemies & Vision Cones
  for (const enemy of bp.enemies) {
    renderEnemy(ctx, enemy, engine);
  }

  // 12. Player Master Thief
  renderPlayer(ctx, engine);

  // 13. Projectiles
  for (const pr of engine.projectiles) {
    ctx.fillStyle = pr.fromEnemy ? '#EF4444' : pr.nonLethal ? '#38B2AC' : '#FBBF24';
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 14. Pooled Particles
  for (const pt of engine.particles) {
    if (!pt.active) continue;
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (pt.kind === 'ripple' || pt.kind === 'emp') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.kind === 'emp' ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 15. Crosslink Security Circuit Overlay (Gunpoint / Watch Dogs style!)
  if (engine.crosslinkMode) {
    renderCrosslinkOverlay(ctx, engine);
  }

  // 16. World-Space Interaction Prompt
  if (engine.activePrompt && !engine.crosslinkMode) {
    const pr = engine.activePrompt;
    ctx.save();
    const label = `[${pr.key}] ${pr.label}`;
    ctx.font = '600 12px "Outfit", sans-serif';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 18;
    const bx = pr.x - boxW / 2;
    const by = pr.y - 26;
    ctx.fillStyle = 'rgba(11, 14, 20, 0.92)';
    ctx.fillRect(bx, by, boxW, 22);
    ctx.strokeStyle = pr.kind === 'takedown' ? '#E0474C' : '#E5A93C';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, boxW, 22);
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.fillText(label, pr.x, by + 15);
    ctx.restore();
  }

  // 17. Atmospheric Rain Streaks
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const r of engine.getRainDrops()) {
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x - 4, r.y + r.len);
  }
  ctx.stroke();

  ctx.restore();

  // 18. Screen-space Alarm / Low-HP Peripheral Vignette
  if (p.hp <= 40 || engine.alarmStage >= 3) {
    const pulse = 0.16 + Math.sin(engine.elapsed * 6) * 0.06;
    ctx.strokeStyle = p.hp <= 40 ? `rgba(224, 71, 76, ${pulse * 1.6})` : `rgba(224, 71, 76, ${pulse})`;
    ctx.lineWidth = 28;
    ctx.strokeRect(0, 0, width, height);
  }

  // 19. Corner Architectural Minimap (bottom-right, unobtrusive)
  renderMinimap(ctx, engine, width, height, chapter.accentColor);
}

function renderSecurityDevice(ctx: CanvasRenderingContext2D, dev: SecurityDevice, engine: StealthEngine): void {
  ctx.save();
  if (dev.type === 'camera') {
    // Camera housing
    ctx.fillStyle = dev.active ? '#334155' : '#1E293B';
    ctx.fillRect(dev.x, dev.y, dev.w, dev.h);
    ctx.fillStyle = dev.active ? '#E0474C' : '#38B2AC';
    ctx.beginPath();
    ctx.arc(dev.x + dev.w / 2, dev.y + dev.h - 3, 3, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping CCTV Cone
    if (dev.active) {
      const ox = dev.x + dev.w / 2;
      const oy = dev.y + dev.h;
      const ang = dev.angle ?? Math.PI * 0.5;
      const rng = dev.range ?? 170;
      const half = 0.28;
      ctx.fillStyle = 'rgba(224, 71, 76, 0.22)';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.arc(ox, oy, rng, ang - half, ang + half);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 71, 76, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (dev.type === 'laser') {
    // Emitter nodes
    ctx.fillStyle = '#475569';
    ctx.fillRect(dev.x - 2, dev.y - 4, dev.w + 4, 6);
    ctx.fillRect(dev.x - 2, dev.y + dev.h - 2, dev.w + 4, 6);

    if (dev.active) {
      const phased = engine.player.laserPhaseTimer > 0;
      ctx.strokeStyle = phased ? 'rgba(56, 178, 172, 0.45)' : 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = phased ? 1.5 : 2.5;
      for (let i = 0; i < 3; i++) {
        const lx = dev.x + 2 + i * 3;
        ctx.beginPath();
        ctx.moveTo(lx, dev.y);
        ctx.lineTo(lx, dev.y + dev.h);
        ctx.stroke();
      }
    }
  } else if (dev.type === 'motion_detector') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(dev.x, dev.y, dev.w, dev.h);
    if (dev.active) {
      const r = dev.range ?? 92;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dev.x + dev.w / 2, dev.y + dev.h, r * (0.65 + Math.sin(engine.elapsed * 4) * 0.1), 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  } else if (dev.type === 'pressure_sensor') {
    ctx.fillStyle = dev.active ? (engine.player.flashlightOn ? '#F59E0B' : '#7C2D12') : '#334155';
    ctx.fillRect(dev.x, dev.y, dev.w, dev.h);
  } else if (dev.type === 'locked_door' || dev.type === 'electronic_door' || dev.type === 'biometric_door') {
    if (dev.locked) {
      ctx.fillStyle = dev.type === 'biometric_door' ? '#451A1A' : dev.type === 'electronic_door' ? '#162C33' : '#2D251C';
      ctx.fillRect(dev.x, dev.y, dev.w, dev.h);
      ctx.strokeStyle = dev.type === 'biometric_door' ? '#E0474C' : dev.type === 'electronic_door' ? '#38B2AC' : '#E5A93C';
      ctx.lineWidth = 2;
      ctx.strokeRect(dev.x, dev.y, dev.w, dev.h);
      // Lock LED
      ctx.fillStyle = dev.type === 'biometric_door' ? '#EF4444' : '#F59E0B';
      ctx.fillRect(dev.x + dev.w / 2 - 2, dev.y + dev.h / 2 - 4, 4, 8);
    } else {
      // Open doorway frame
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(dev.x, dev.y, dev.w, 6);
    }
  } else if (dev.type === 'terminal') {
    ctx.fillStyle = '#182230';
    ctx.fillRect(dev.x, dev.y, dev.w, dev.h);
    ctx.strokeStyle = dev.hacked ? '#10B981' : '#38B2AC';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(dev.x, dev.y, dev.w, dev.h);
    // Monitor glow
    ctx.fillStyle = dev.hacked ? 'rgba(16, 185, 129, 0.6)' : 'rgba(56, 178, 172, 0.72)';
    ctx.fillRect(dev.x + 5, dev.y + 6, dev.w - 10, 14);
  } else if (dev.type === 'light_switch') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(dev.x, dev.y, dev.w, dev.h);
    ctx.fillStyle = dev.active ? '#E5A93C' : '#64748B';
    ctx.fillRect(dev.x + 4, dev.y + (dev.active ? 4 : 11), 6, 5);
  }
  ctx.restore();
}

function renderLootItem(ctx: CanvasRenderingContext2D, item: LootItem, elapsed: number): void {
  const bob = Math.sin(elapsed * 3.4 + item.x) * 3;
  const cx = item.x;
  const cy = item.y + bob;
  ctx.save();

  // Subtle vault pedestal halo
  ctx.fillStyle = item.primary ? 'rgba(229, 169, 60, 0.22)' : 'rgba(251, 191, 36, 0.14)';
  ctx.beginPath();
  ctx.arc(cx, cy, item.primary ? 20 : 12, 0, Math.PI * 2);
  ctx.fill();

  if (item.kind === 'diamond' || item.primary) {
    ctx.fillStyle = item.primary ? '#FBBF24' : '#38BDF8';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx + 9, cy);
    ctx.lineTo(cx, cy + 11);
    ctx.lineTo(cx - 9, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (item.kind === 'gold') {
    ctx.fillStyle = '#E5A93C';
    ctx.fillRect(cx - 9, cy - 4, 18, 9);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(cx - 7, cy - 3, 14, 3);
  } else if (item.kind === 'document') {
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(cx - 7, cy - 9, 14, 18);
    ctx.fillStyle = '#E0474C';
    ctx.fillRect(cx - 4, cy - 4, 8, 2);
    ctx.fillRect(cx - 4, cy + 1, 6, 2);
  } else {
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.stroke();
  }
  ctx.restore();
}

function renderEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, engine: StealthEngine): void {
  ctx.save();
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;

  if (e.state === 'knocked_out') {
    ctx.translate(cx, e.y + e.h - 6);
    ctx.rotate(e.koProgress * (Math.PI / 2) * e.facing);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#475569';
    ctx.fillRect(-e.w / 2, -e.h + 6, e.w, e.h);
    ctx.restore();
    return;
  }

  // Vision cone (reflects heightened alert range & dynamic state tinting)
  if (e.state !== 'stunned') {
    const ox = cx;
    const oy = e.y + (e.type === 'dog' ? 10 : 14);
    const facingAngle = e.facing === 1 ? 0 : Math.PI;
    const heightened = (e.alertMemoryTimer ?? 0) > 0 || engine.alarmStage >= 3;
    const coneRange = e.visionRange * (heightened ? 1.15 : 1);
    const coneAngle = heightened ? Math.min(0.85, e.visionAngle * 1.12) : e.visionAngle;
    const coneColor =
      e.state === 'chase'
        ? 'rgba(224, 71, 76, 0.30)'
        : e.state === 'suspicious' || e.state === 'investigate'
          ? 'rgba(245, 158, 11, 0.24)'
          : heightened
            ? 'rgba(245, 158, 11, 0.16)'
            : 'rgba(226, 232, 240, 0.12)';
    ctx.fillStyle = coneColor;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, coneRange, facingAngle - coneAngle, facingAngle + coneAngle);
    ctx.closePath();
    ctx.fill();

    if (e.state === 'chase' || e.state === 'investigate' || e.state === 'suspicious') {
      ctx.strokeStyle = e.state === 'chase' ? 'rgba(239, 68, 68, 0.55)' : 'rgba(245, 158, 11, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Dog scent radius indicator
    if (e.scentRange > 0) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, e.scentRange, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Subtle investigation target marker so player can read where guard is moving to check
    if (e.state === 'investigate' && Math.abs(e.investigateX - cx) > 28) {
      const pulse = 5 + Math.sin(engine.elapsed * 7) * 1.5;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(e.investigateX, e.y + e.h - 4, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Attack windup telegraph sightline
  if (e.attackWindup > 0.05) {
    const px = engine.player.x + engine.player.w / 2;
    const py = engine.player.y + engine.player.h / 2;
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, e.y + 16);
    ctx.lineTo(px, py);
    ctx.stroke();
  }

  // Silhouette by enemy type
  const bob = Math.abs(Math.sin(e.walkPhase)) * 2.5;
  const flash = e.hitFlash > 0;

  if (e.type === 'drone') {
    const hover = Math.sin(engine.elapsed * 6 + e.x) * 4;
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + hover, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.state === 'chase' ? '#EF4444' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(cx + e.facing * 6, cy + hover + 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'dog') {
    ctx.fillStyle = flash ? '#FFFFFF' : '#785A3A';
    ctx.fillRect(e.x + 3, e.y + 8 - bob, e.w - 6, 12);
    ctx.fillRect(e.facing === 1 ? e.x + e.w - 10 : e.x, e.y + 2 - bob, 10, 10);
    // Legs
    ctx.fillStyle = '#4A3722';
    ctx.fillRect(e.x + 6, e.y + 18, 4, 8);
    ctx.fillRect(e.x + e.w - 10, e.y + 18, 4, 8);
  } else {
    // Humanoid guards
    const coatColor =
      flash
        ? '#FFFFFF'
        : e.type === 'police'
          ? '#1D4ED8'
          : e.type === 'elite'
            ? '#3F1D2B'
            : e.type === 'armed_response'
              ? '#334155'
              : e.type === 'supervisor'
                ? '#4C1D3D'
                : e.type === 'technician'
                  ? '#115E59'
                  : '#243044';

    // Legs
    const legSwing = Math.sin(e.walkPhase) * 5;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 3, e.y + 32);
    ctx.lineTo(cx - 3 - legSwing, e.y + e.h);
    ctx.moveTo(cx + 3, e.y + 32);
    ctx.lineTo(cx + 3 + legSwing, e.y + e.h);
    ctx.stroke();

    // Torso
    ctx.fillStyle = coatColor;
    ctx.fillRect(e.x + 5, e.y + 14 - bob, e.w - 10, 21);

    // Head + distinctive helmet/cap/visor
    ctx.fillStyle = flash ? '#FFFFFF' : '#CBD5E1';
    ctx.beginPath();
    ctx.arc(cx, e.y + 9 - bob, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Cap / Helmet
    ctx.fillStyle = e.type === 'elite' ? '#E0474C' : e.type === 'police' ? '#1E3A8A' : '#0F172A';
    ctx.fillRect(cx - 7, e.y + 2 - bob, 14, 5);
    ctx.fillRect(e.facing === 1 ? cx : cx - 10, e.y + 5 - bob, 10, 2);

    // Flashlight / weapon in hand
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(e.facing === 1 ? cx + 4 : cx - 14, e.y + 20 - bob, 10, 3);
  }

  // Suspicion Gauge, Alert Icon & Diegetic Callout Tag
  if (e.state === 'stunned') {
    ctx.fillStyle = '#38B2AC';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ZZZ', cx, e.y - 6);
  } else {
    let topOffset = e.y - 8;

    if (e.suspicion > 5 || e.state === 'chase') {
      const barW = 28;
      const barH = 4;
      const fillRatio = e.state === 'chase' ? 1 : Math.min(1, e.suspicion / 68);
      const isAlerted = e.state === 'chase' || e.suspicion >= 68;
      ctx.fillStyle = 'rgba(11, 14, 20, 0.85)';
      ctx.fillRect(cx - barW / 2 - 1, topOffset - barH - 1, barW + 2, barH + 2);
      ctx.fillStyle = isAlerted ? '#EF4444' : '#F59E0B';
      ctx.fillRect(cx - barW / 2, topOffset - barH, barW * fillRatio, barH);

      ctx.fillStyle = isAlerted ? '#EF4444' : '#F59E0B';
      ctx.font = '800 15px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isAlerted ? '!' : '?', cx, topOffset - 8);
      topOffset -= 22;
    }

    if ((e.calloutTimer ?? 0) > 0 && e.calloutText) {
      ctx.font = '700 9px "JetBrains Mono", monospace';
      const label = e.calloutText;
      const tw = ctx.measureText(label).width;
      const boxW = tw + 10;
      const boxH = 15;
      const bx = cx - boxW / 2;
      const by = topOffset - boxH;
      const isHostile = e.state === 'chase' || label.includes('!') && !label.includes('?');
      ctx.fillStyle = 'rgba(11, 14, 20, 0.9)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = isHostile ? 'rgba(239, 68, 68, 0.85)' : 'rgba(245, 158, 11, 0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, boxW, boxH);
      ctx.fillStyle = isHostile ? '#FCA5A5' : '#FDE68A';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, by + 10.5);
    }
  }

  ctx.restore();
}

function renderPlayer(ctx: CanvasRenderingContext2D, engine: StealthEngine): void {
  const p = engine.player;
  const cx = p.x + p.w / 2;
  const bottomY = p.y + p.h;

  ctx.save();
  if (p.hidingSpotId) {
    ctx.globalAlpha = 0.28;
  } else if (p.disguiseTimer > 0) {
    ctx.globalAlpha = 0.55;
  }

  // UV Flashlight cone if toggled on
  if (p.flashlightOn && !p.hidingSpotId) {
    const ox = cx + p.facing * 8;
    const oy = p.y + 14;
    const ang = p.facing === 1 ? 0 : Math.PI;
    const fg = ctx.createRadialGradient(ox, oy, 6, ox, oy, 185);
    fg.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, 185, ang - 0.32, ang + 0.32);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle noise ring when running loudly
  if (p.noiseRadius >= 110) {
    ctx.strokeStyle = 'rgba(229, 169, 60, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, bottomY, p.noiseRadius * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Squash & Stretch pivot at feet
  ctx.translate(cx, bottomY);
  ctx.scale(p.scaleX, p.scaleY);

  const flash = p.hitFlash > 0;
  const legSwing = p.grounded && Math.abs(p.vx) > 10 ? Math.sin(p.walkPhase) * 6 : 0;

  if (p.inVent || p.crouching) {
    // Low crouched stealth silhouette
    ctx.fillStyle = flash ? '#FFFFFF' : '#111827';
    ctx.beginPath();
    ctx.roundRect(-12, -p.h + 4, 24, p.h - 4, 5);
    ctx.fill();
    ctx.strokeStyle = p.disguiseTimer > 0 ? '#38B2AC' : '#E5A93C';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Glowing tactical optics
    ctx.fillStyle = '#38B2AC';
    ctx.fillRect(p.facing === 1 ? 4 : -9, -p.h + 10, 5, 2.5);
  } else {
    // Legs
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-3, -16);
    ctx.lineTo(-3 - legSwing, 0);
    ctx.moveTo(3, -16);
    ctx.lineTo(3 + legSwing, 0);
    ctx.stroke();

    // Sleek dark architectural trenchcoat
    ctx.fillStyle = flash ? '#FFFFFF' : '#141B29';
    ctx.beginPath();
    ctx.moveTo(-10, -34);
    ctx.lineTo(10, -34);
    ctx.lineTo(12 - p.facing * 4, -10);
    ctx.lineTo(-12 - p.facing * 4, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.disguiseTimer > 0 ? '#38B2AC' : '#475569';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Hooded head
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.beginPath();
    ctx.arc(0, -40, 8, 0, Math.PI * 2);
    ctx.fill();
    // Gold/teal stealth visor slit
    ctx.fillStyle = '#E5A93C';
    ctx.fillRect(p.facing === 1 ? 2 : -7, -41, 5, 2.5);
  }

  ctx.restore();
}

function renderCrosslinkOverlay(ctx: CanvasRenderingContext2D, engine: StealthEngine): void {
  const bp = engine.blueprint;
  ctx.save();
  // Blueprint dark teal tint
  ctx.fillStyle = 'rgba(7, 24, 34, 0.56)';
  ctx.fillRect(-100, -100, bp.worldWidth + 200, bp.worldHeight + 200);

  // Draw crisp solid architectural circuit traces from terminals to controlled devices
  for (const term of bp.devices) {
    if (term.type !== 'terminal') continue;
    const tx = term.x + term.w / 2;
    const ty = term.y + term.h / 2;
    ctx.strokeStyle = term.hacked ? '#10B981' : '#38B2AC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const lid of term.linkedIds) {
      const target = bp.devices.find((d) => d.id === lid);
      if (!target) continue;
      const dx = target.x + target.w / 2;
      const dy = target.y + target.h / 2;
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx, dy);
      ctx.lineTo(dx, dy);
    }
    ctx.stroke();
  }

  // Clickable device circuit badges
  for (const dev of bp.devices) {
    const cx = dev.x + dev.w / 2;
    const cy = dev.y + dev.h / 2;
    ctx.fillStyle = dev.active || dev.locked ? 'rgba(224, 71, 76, 0.9)' : 'rgba(16, 185, 129, 0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(dev.circuitId.replace('C_', ''), cx, cy + 3);
  }
  ctx.restore();
}

function renderMinimap(
  ctx: CanvasRenderingContext2D,
  engine: StealthEngine,
  viewW: number,
  viewH: number,
  accent: string
): void {
  const bp = engine.blueprint;
  const mapW = 188;
  const mapH = 88;
  const mx = viewW - mapW - 18;
  const my = viewH - mapH - 18;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 22, 0.86)';
  ctx.fillRect(mx, my, mapW, mapH);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, mapW, mapH);

  const sx = (mapW - 12) / bp.worldWidth;
  const sy = (mapH - 12) / bp.worldHeight;
  const ox = mx + 6;
  const oy = my + 6;

  // Floors
  ctx.fillStyle = '#475569';
  for (const fl of bp.floors) {
    ctx.fillRect(ox + fl.x * sx, oy + fl.y * sy, Math.max(2, fl.w * sx), 2);
  }

  // Primary loot diamond
  for (const l of bp.loot) {
    if (l.collected) continue;
    ctx.fillStyle = l.primary ? '#FBBF24' : 'rgba(229, 169, 60, 0.5)';
    ctx.fillRect(ox + l.x * sx - 2, oy + l.y * sy - 2, l.primary ? 5 : 3, l.primary ? 5 : 3);
  }

  // Exits
  ctx.fillStyle = '#10B981';
  for (const ex of bp.exits) {
    ctx.fillRect(ox + ex.x * sx, oy + ex.y * sy, 4, 4);
  }

  // Enemies (always shown if sonar active, alarmed, or close)
  for (const e of bp.enemies) {
    if (e.state === 'knocked_out') continue;
    const show = engine.player.sonarTimer > 0 || engine.alarmStage >= 2 || Math.hypot(e.x - engine.player.x, e.y - engine.player.y) < 380;
    if (!show) continue;
    ctx.fillStyle = e.state === 'chase' ? '#EF4444' : '#F59E0B';
    ctx.fillRect(ox + e.x * sx - 1.5, oy + e.y * sy - 1.5, 3, 3);
  }

  // Player dot
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(ox + engine.player.x * sx, oy + engine.player.y * sy, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
