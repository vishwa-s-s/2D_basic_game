import * as THREE from 'three';
import { CHECKOUT } from '../data/gameConfig.js';
import { createBubbleSprite } from '../world/textures.js';

/**
 * Autonomous Auto-Biller Robot — UNLOCKED AT LEVEL 3!
 * Watches front customer items on the conveyor belt, scans with laser sweep,
 * and smoothly bills queued shoppers.
 */
export function createAutoBillerRobot(scene) {
  const group = new THREE.Group();
  group.name = 'AutoBillerRobot';
  group.position.set(CHECKOUT.billerBotPos.x - 1.15, 0, CHECKOUT.billerBotPos.z);
  group.rotation.y = Math.PI / 2;
  group.visible = false;
  scene.add(group);

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f5f3ff', roughness: 0.25, metalness: 0.12 });
  const violetMat = new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.30, metalness: 0.20 });
  const visorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.10 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#c4b5fd' });

  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  const sph = new THREE.SphereGeometry(0.5, 12, 10);
  const box = new THREE.BoxGeometry(1, 1, 1);

  const add = (parent, geo, mat, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  };

  add(group, cyl, violetMat, 0, 0.35, 0, 0.58, 0.70, 0.58);
  add(group, sph, whiteMat, 0, 1.0, 0, 0.70, 0.64, 0.54);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.56, 0);
  group.add(headPivot);
  add(headPivot, sph, whiteMat, 0, 0, 0, 0.56, 0.46, 0.50);
  add(headPivot, box, visorMat, 0, 0, 0.22, 0.40, 0.20, 0.08);
  add(headPivot, sph, glowMat, -0.10, 0.01, 0.27, 0.08, 0.08, 0.03);
  add(headPivot, sph, glowMat, 0.10, 0.01, 0.27, 0.08, 0.08, 0.03);

  const scanArm = add(group, cyl, violetMat, 0.40, 1.05, 0.18, 0.12, 0.48, 0.12);
  scanArm.rotation.x = -0.8;

  const bubble = createBubbleSprite('AUTO-BILLER', '#5b21b6', '#fde047', '#f5f3ff');
  bubble.position.set(0, 2.28, 0);
  bubble.scale.set(2.0, 0.5, 1);
  group.add(bubble);

  let active = false;
  let billTimer = 0;

  return {
    group,
    isUnlocked: () => active,
    unlock() {
      active = true;
      group.visible = true;
      bubble.userData.updateBubble('AUTO-BILLER ON!', '#5b21b6', '#fde047');
    },
    update(dt, hasQueuedCustomer, animT, onBillNext) {
      if (!active) return;
      if (hasQueuedCustomer) {
        billTimer += dt;
        headPivot.rotation.y = Math.sin(animT * 3.8) * 0.28;
        scanArm.rotation.x = -1.15 + Math.sin(animT * 9.0) * 0.28;
        bubble.userData.updateBubble('Scanning belt…', '#5b21b6', '#4ade80');
        if (billTimer >= 1.65) {
          billTimer = 0;
          onBillNext?.();
        }
      } else {
        billTimer = 0;
        headPivot.rotation.y = Math.sin(animT * 1.1) * 0.14;
        scanArm.rotation.x = -0.6;
        bubble.userData.updateBubble('AUTO-BILLER', '#5b21b6', '#fde047');
      }
    },
  };
}
