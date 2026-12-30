import * as THREE from 'three';
import { CLEANING_PATROL_WAYPOINTS, computePath } from '../data/gameConfig.js';
import { createBubbleSprite } from '../world/textures.js';

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

export function createCleaningRobot(scene) {
  const group = new THREE.Group();
  group.name = 'AutonomousCleaningRobot';
  group.position.set(CLEANING_PATROL_WAYPOINTS[0].x, 0, CLEANING_PATROL_WAYPOINTS[0].z);
  scene.add(group);

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f0f9ff', roughness: 0.25, metalness: 0.12 });
  const tealMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.32, metalness: 0.18 });
  const visorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.35 });
  const cyanMat = new THREE.MeshStandardMaterial({ color: '#38f2ff', emissive: '#22d3ee', emissiveIntensity: 1.0 });
  const bristleMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.5 });
  const sparkMat = new THREE.MeshBasicMaterial({ color: '#fde047' });

  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
  const sph = new THREE.SphereGeometry(0.5, 14, 10);
  const box = new THREE.BoxGeometry(1, 1, 1);

  const add = (parent, geo, mat, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  add(group, cyl, tealMat, 0, 0.11, 0, 0.96, 0.18, 1.08);
  add(group, sph, whiteMat, 0, 0.30, -0.02, 0.92, 0.54, 1.02);
  add(group, cyl, tealMat, 0, 0.56, -0.04, 0.46, 0.06, 0.46);
  add(group, sph, cyanMat, 0, 0.60, -0.04, 0.14, 0.06, 0.14);

  add(group, box, visorMat, 0, 0.32, 0.44, 0.56, 0.22, 0.10);
  add(group, sph, cyanMat, -0.14, 0.33, 0.50, 0.10, 0.08, 0.03);
  add(group, sph, cyanMat, 0.14, 0.33, 0.50, 0.10, 0.08, 0.03);

  const makeBrush = (x, z) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.04, z);
    group.add(pivot);
    add(pivot, cyl, tealMat, 0, 0, 0, 0.28, 0.05, 0.28);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(pivot, cyl, bristleMat, Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16, 0.07, 0.04, 0.14);
    }
    return pivot;
  };
  const brushL = makeBrush(-0.42, 0.40);
  const brushR = makeBrush(0.42, 0.40);

  // Foaming ring shown while actively scrubbing a spill
  const scrubRing = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.78, 24),
    new THREE.MeshBasicMaterial({ color: '#67e8f9', transparent: true, opacity: 0.68 })
  );
  scrubRing.rotation.x = -Math.PI / 2;
  scrubRing.position.y = 0.035;
  scrubRing.visible = false;
  group.add(scrubRing);

  const sparkles = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(sph, sparkMat);
    s.position.set(-0.4 + i * 0.4, 0.16, -0.62);
    s.scale.setScalar(0.11);
    group.add(s);
    sparkles.push(s);
  }

  const bubble = createBubbleSprite('CLEAN BOT', '#0f766e', '#5eead4', '#ccfbf1');
  bubble.position.set(0, 1.2, 0);
  bubble.scale.set(1.85, 0.46, 1);
  group.add(bubble);

  let wpIdx = 1;
  const speed = 2.25;
  let customPath = [];
  let onCleanCb = null;
  let scrubTimer = 0;
  let animT = 0;

  return {
    group,
    isCleaningSpill: () => customPath.length > 0 || scrubTimer > 0,
    cleanSpill(spillPos, cb) {
      customPath = computePath({ x: group.position.x, z: group.position.z }, spillPos);
      onCleanCb = cb;
      bubble.userData.updateBubble('OMW TO SPILL', '#0e7490', '#fde047');
    },
    update(dt, nearbyPeople = []) {
      animT += dt;

      if (scrubTimer > 0) {
        scrubTimer -= dt;
        scrubRing.visible = true;
        scrubRing.scale.setScalar(0.9 + Math.sin(animT * 14) * 0.15);
        brushL.rotation.y += dt * 16;
        brushR.rotation.y -= dt * 16;
        if (scrubTimer <= 0) {
          scrubRing.visible = false;
          const cb = onCleanCb;
          onCleanCb = null;
          bubble.userData.updateBubble('SPARKLING!', '#0f766e', '#5eead4');
          if (cb) cb();
        }
        return;
      }

      // Politely slow down when shoppers or Player Robot pass close by
      let yielding = false;
      for (const p of nearbyPeople) {
        if (Math.hypot(p.x - group.position.x, p.z - group.position.z) < 1.25) {
          yielding = true;
          break;
        }
      }
      if (yielding) {
        bubble.userData.updateBubble('Excuse me!', '#0f766e', '#fde047');
      } else if (customPath.length === 0) {
        bubble.userData.updateBubble('CLEAN BOT', '#0f766e', '#5eead4');
      }

      const activeList = customPath.length > 0 ? customPath : null;
      const target = activeList ? activeList[0] : CLEANING_PATROL_WAYPOINTS[wpIdx];
      const dx = target.x - group.position.x;
      const dz = target.z - group.position.z;
      const dist = Math.hypot(dx, dz);
      const baseSpd = activeList ? speed * 1.45 : speed;
      const moveSpd = yielding ? baseSpd * 0.35 : baseSpd;

      if (dist <= 0.16) {
        group.position.x = target.x;
        group.position.z = target.z;
        if (activeList) {
          activeList.shift();
          if (activeList.length === 0) {
            scrubTimer = 1.0;
            bubble.userData.updateBubble('SCRUBBING…', '#0e7490', '#67e8f9');
          }
        } else {
          wpIdx = (wpIdx + 1) % CLEANING_PATROL_WAYPOINTS.length;
        }
      } else {
        const step = Math.min(dist, moveSpd * dt);
        group.position.x += (dx / dist) * step;
        group.position.z += (dz / dist) * step;
        group.rotation.y = lerpAngle(group.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 7));
      }

      brushL.rotation.y += dt * (yielding ? 4 : 10);
      brushR.rotation.y -= dt * (yielding ? 4 : 10);
      sparkles.forEach((sp, idx) => {
        const bob = Math.sin(animT * 5.2 + idx * 2.1);
        sp.visible = bob > -0.15;
        sp.position.y = 0.16 + Math.max(0, bob) * 0.18;
        sp.scale.setScalar(0.06 + Math.max(0, bob) * 0.08);
      });
    },
  };
}
