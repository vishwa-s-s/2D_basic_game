import * as THREE from 'three';
import { SUPPLY_DOCK, computePath, getRackApproachPoint } from '../data/gameConfig.js';
import { CATEGORY_META } from '../data/productCatalog.js';
import { createBubbleSprite } from '../world/textures.js';

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

/**
 * Autonomous Stocker Robot — UNLOCKED AT LEVEL 2!
 * Connected Supply Chain: physically visits SUPPLY DOCK to pick up a
 * category-colored crate, carries it along open aisles, and refills the shelf!
 */
export function createStockerRobot(scene) {
  const group = new THREE.Group();
  group.name = 'StockerRobot';
  group.position.set(SUPPLY_DOCK.x, 0, SUPPLY_DOCK.z);
  group.visible = false;
  scene.add(group);

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#fff7ed', roughness: 0.28, metalness: 0.1 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.32, metalness: 0.18 });
  const visorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
  const boxMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.6 });

  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const sph = new THREE.SphereGeometry(0.5, 12, 10);

  const add = (geo, mat, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    group.add(m);
    return m;
  };

  add(cyl, orangeMat, 0, 0.16, 0, 0.88, 0.28, 0.96);
  add(box, whiteMat, 0, 0.72, 0, 0.76, 0.86, 0.66);
  add(box, orangeMat, 0, 0.74, 0.34, 0.44, 0.30, 0.06);
  add(sph, whiteMat, 0, 1.38, 0, 0.58, 0.48, 0.52);
  add(box, visorMat, 0, 1.40, 0.22, 0.42, 0.20, 0.08);
  add(sph, glowMat, -0.10, 1.41, 0.27, 0.08, 0.08, 0.03);
  add(sph, glowMat, 0.10, 1.41, 0.27, 0.08, 0.08, 0.03);

  const armL = add(cyl, orangeMat, -0.46, 0.88, 0.18, 0.12, 0.42, 0.12);
  const armR = add(cyl, orangeMat, 0.46, 0.88, 0.18, 0.12, 0.42, 0.12);
  armL.rotation.x = -0.9;
  armR.rotation.x = -0.9;

  // Visible carried supply crate (only visible when fetched from Supply Dock!)
  const carriedCrate = add(box, boxMat, 0, 0.92, 0.56, 0.52, 0.34, 0.38);
  carriedCrate.visible = false;

  const bubble = createBubbleSprite('STOCKER BOT', '#c2410c', '#fde047', '#fff7ed');
  bubble.position.set(0, 2.08, 0);
  bubble.scale.set(2.15, 0.52, 1);
  group.add(bubble);

  let active = false;
  let phase = 'idle'; // idle | to_dock | loading | to_rack | refilling
  let path = [];
  let targetRack = null;
  let targetSlot = null;
  let actionTimer = 0;

  return {
    group,
    isUnlocked: () => active,
    unlock() {
      active = true;
      group.visible = true;
      bubble.userData.updateBubble('STOCKER READY!', '#c2410c', '#fde047');
    },
    update(dt, racksMap, onRefilled) {
      if (!active) return;

      if (phase === 'loading') {
        actionTimer -= dt;
        if (actionTimer <= 0 && targetRack && targetSlot) {
          boxMat.color.set(CATEGORY_META[targetRack.category]?.color || '#f59e0b');
          carriedCrate.visible = true;
          path = computePath(
            { x: group.position.x, z: group.position.z },
            getRackApproachPoint(targetRack.rackId, targetSlot.side)
          );
          phase = 'to_rack';
          bubble.userData.updateBubble(`Deliver → ${targetRack.rackId}`, '#c2410c', '#fde047');
        }
        return;
      }

      if (phase === 'refilling') {
        actionTimer -= dt;
        armL.rotation.x = -1.5;
        armR.rotation.x = -1.5;
        if (actionTimer <= 0 && targetRack && targetSlot) {
          targetRack.refillSlot(targetSlot.slotKey);
          carriedCrate.visible = false;
          armL.rotation.x = -0.9;
          armR.rotation.x = -0.9;
          onRefilled?.(targetRack.rackId, targetSlot.productName);
          bubble.userData.updateBubble('REFILLED 4/4!', '#15803d', '#86efac');
          targetRack = null;
          targetSlot = null;
          phase = 'idle';
        }
        return;
      }

      if (path.length > 0) {
        const next = path[0];
        const dx = next.x - group.position.x;
        const dz = next.z - group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.16) {
          group.position.x = next.x;
          group.position.z = next.z;
          path.shift();
          if (path.length === 0) {
            if (phase === 'to_dock') {
              phase = 'loading';
              actionTimer = 0.6;
              bubble.userData.updateBubble('Loading crate…', '#0e7490', '#67e8f9');
            } else if (phase === 'to_rack') {
              phase = 'refilling';
              actionTimer = 0.85;
              bubble.userData.updateBubble(`Refilling ${targetSlot?.productName || ''}`, '#c2410c', '#fde047');
            }
          }
        } else {
          const step = Math.min(dist, 3.25 * dt);
          group.position.x += (dx / dist) * step;
          group.position.z += (dz / dist) * step;
          group.rotation.y = lerpAngle(group.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 7));
        }
        return;
      }

      // Idle: find highest-priority depleted shelf slot
      let bestRack = null;
      let bestSlot = null;
      let bestScore = Infinity;
      for (const r of Object.values(racksMap)) {
        for (const s of r.getLowStockSlots(2)) {
          const sc = s.getStock() * 10;
          if (sc < bestScore) {
            bestScore = sc;
            bestRack = r;
            bestSlot = s;
          }
        }
      }
      if (bestRack && bestSlot) {
        targetRack = bestRack;
        targetSlot = bestSlot;
        const distToDock = Math.hypot(group.position.x - SUPPLY_DOCK.x, group.position.z - SUPPLY_DOCK.z);
        if (distToDock <= 1.2) {
          phase = 'loading';
          actionTimer = 0.6;
          bubble.userData.updateBubble('Loading crate…', '#0e7490', '#67e8f9');
        } else {
          phase = 'to_dock';
          path = computePath({ x: group.position.x, z: group.position.z }, SUPPLY_DOCK);
          bubble.userData.updateBubble('Fetching at Dock', '#0e7490', '#67e8f9');
        }
      }
    },
  };
}
