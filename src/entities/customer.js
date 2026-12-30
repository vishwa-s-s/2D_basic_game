import * as THREE from 'three';
import { ENTRANCE, FLOOR, PLAYER_RADIUS, getStaticColliders } from '../data/gameConfig.js';
import { resolveCircleCollisions } from '../physics/collision.js';
import { createBubbleSprite } from '../world/textures.js';

const ARCHETYPES = [
  { id: 'Express', label: 'Express', speed: 2.8, patience: 48, tipMult: 1.0, useCart: false, shirt: '#ef4444', badgeCol: '#ef4444' },
  { id: 'Family', label: 'Family', speed: 2.15, patience: 68, tipMult: 1.15, useCart: true, shirt: '#10b981', badgeCol: '#15803d' },
  { id: 'Browser', label: 'Browser', speed: 2.35, patience: 58, tipMult: 1.1, useCart: false, shirt: '#0ea5e9', badgeCol: '#0284c7' },
  { id: 'VIP', label: 'VIP', speed: 2.45, patience: 52, tipMult: 1.5, useCart: true, shirt: '#f59e0b', badgeCol: '#d97706' },
];

const PANTS = ['#1e293b', '#1d4ed8', '#334155', '#4b5563'];
const SKINS = ['#f2c29e', '#e3ab82', '#d29368', '#a86e46', '#f7d3b6'];
const HAIRS = ['#1e1b18', '#4a3222', '#6b4226', '#2b1f1a'];

const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
const sphGeo = new THREE.SphereGeometry(0.5, 12, 10);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const coneGeo = new THREE.CylinderGeometry(0.06, 0.5, 1, 6);

const colliders = getStaticColliders();

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

export function createCustomer(id, shoppingList, scene) {
  const arch = ARCHETYPES[id % ARCHETYPES.length];
  const group = new THREE.Group();
  group.name = `Customer_${id}_${arch.id}`;
  group.position.set(ENTRANCE.spawn.x, 0, ENTRANCE.spawn.z);
  scene.add(group);

  const pantsCol = PANTS[id % PANTS.length];
  const skinCol = SKINS[id % SKINS.length];
  const hairCol = HAIRS[id % HAIRS.length];

  const shirtMat = new THREE.MeshStandardMaterial({ color: arch.shirt, roughness: 0.62 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsCol, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinCol, roughness: 0.60 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.75 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });

  const add = (parent, geo, mat, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  const legL = add(group, cylGeo, pantsMat, -0.11, 0.36, 0, 0.14, 0.72, 0.14);
  const legR = add(group, cylGeo, pantsMat, 0.11, 0.36, 0, 0.14, 0.72, 0.14);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.72, 0);
  group.add(torsoPivot);

  add(torsoPivot, cylGeo, shirtMat, 0, 0.28, 0, 0.44, 0.60, 0.28);
  const armL = add(torsoPivot, cylGeo, shirtMat, -0.29, 0.24, 0.08, 0.12, 0.46, 0.12);
  const armR = add(torsoPivot, cylGeo, shirtMat, 0.29, 0.24, 0.08, 0.12, 0.46, 0.12);
  armL.rotation.x = -0.35;
  armR.rotation.x = -0.35;

  // Articulated head pivot with friendly eyes that look toward shelves or Player Robot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.64, 0);
  torsoPivot.add(headPivot);
  add(headPivot, sphGeo, skinMat, 0, 0.14, 0, 0.32, 0.34, 0.32);
  add(headPivot, sphGeo, hairMat, 0, 0.22, -0.05, 0.33, 0.22, 0.32);
  add(headPivot, sphGeo, eyeMat, -0.065, 0.15, 0.14, 0.036, 0.045, 0.02);
  add(headPivot, sphGeo, eyeMat, 0.065, 0.15, 0.14, 0.036, 0.045, 0.02);

  // Subtle gold VIP badge crown for VIP shoppers
  if (arch.id === 'VIP') {
    const crownMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
    add(headPivot, coneGeo, crownMat, 0, 0.36, 0, 0.20, 0.13, 0.20);
  }

  // Basket or rolling shopping cart that fills visibly
  const itemContainer = new THREE.Group();
  group.add(itemContainer);
  if (arch.useCart) {
    const cartMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3, metalness: 0.65 });
    add(group, boxGeo, cartMat, 0, 0.62, 0.68, 0.56, 0.36, 0.68);
    add(group, boxGeo, pantsMat, 0, 0.32, 0.68, 0.46, 0.08, 0.58);
    itemContainer.position.set(0, 0.78, 0.68);
  } else {
    const basketMat = new THREE.MeshStandardMaterial({ color: arch.id === 'Express' ? '#db2777' : '#7c3aed', roughness: 0.42 });
    add(group, boxGeo, basketMat, 0.36, 0.62, 0.18, 0.38, 0.28, 0.30);
    itemContainer.position.set(0.36, 0.76, 0.18);
  }

  const ringMat = new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.78 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.66, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.visible = false;
  group.add(ring);

  const bubble = createBubbleSprite('Shopping…', '#0f172a', '#93c5fd');
  bubble.position.set(0, 2.26, 0);
  bubble.scale.set(2.2, 0.56, 1);
  bubble.visible = false;
  group.add(bubble);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 2.05, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.position.set(0, 1.02, 0);
  hitMesh.userData = { interactableType: 'customer', customerId: id };
  group.add(hitMesh);

  const totalPrice = shoppingList.reduce((s, it) => s + (it.price || 50), 0);
  const laneOffset = ((id % 5) - 2) * 0.14; // Natural aisle spacing instead of strict single-file

  let bubbleKey = '';

  return {
    id,
    archetype: arch.id,
    tipMult: arch.tipMult,
    group,
    hitMesh,
    shoppingList,
    totalPrice,
    itemIndex: 0,
    collectedCount: 0,
    collectedItems: [],
    state: 'WALKING_TO_RACK', // WALKING_TO_RACK | NEEDS_HELP | PICKING | WAITING_RESTOCK | WALKING_TO_CHECKOUT | AT_CHECKOUT | EXITING | LEAVING_UNHAPPY | DONE
    helpRequestedOnce: false,
    waitedForEmptyRack: false,
    maxPatience: arch.patience,
    patience: arch.patience,
    pickTimer: 0,
    queueSlotIndex: -1,
    path: [],
    walkPhase: Math.random() * 6,
    speed: arch.speed,
    laneOffset,
    celebrateTimer: 0,
    currentItem() {
      return this.shoppingList[this.itemIndex] || null;
    },
    getPatienceRatio() {
      return Math.max(0, Math.min(1, this.patience / this.maxPatience));
    },
    boostPatience(amount) {
      this.patience = Math.min(this.maxPatience, this.patience + amount);
    },
    addCollectedVisual(item) {
      const m = new THREE.Mesh(sphGeo, new THREE.MeshStandardMaterial({ color: item.c1, roughness: 0.5 }));
      const idx = this.collectedCount;
      m.scale.setScalar(0.16);
      m.position.set(((idx % 2) - 0.5) * 0.16, 0.05 + Math.floor(idx / 2) * 0.10, ((idx % 3) - 1) * 0.12);
      itemContainer.add(m);
      this.collectedCount++;
      this.collectedItems.push(item);
    },
    setBubble(text, bg = '#0f172a', border = '#38bdf8', showRing = false, ringColor = '#22d3ee', patienceRatio = null) {
      if (!text) {
        bubble.visible = false;
        ring.visible = false;
        bubbleKey = '';
        return;
      }
      const bucket = patienceRatio !== null ? Math.round(patienceRatio * 12) : -1;
      const nextKey = `${text}|${bg}|${border}|${bucket}`;
      if (nextKey !== bubbleKey) {
        bubbleKey = nextKey;
        bubble.userData.updateBubble(text, bg, border, '#ffffff', patienceRatio);
      }
      bubble.visible = true;
      ring.visible = showRing;
      ringMat.color.set(ringColor);
    },
    celebrate() {
      this.celebrateTimer = 0.7;
    },
    // Moves smoothly along path with corner lookahead + dynamic personal-space separation
    moveWithSteering(dt, avoidAgents) {
      if (!this.path.length) return false;
      const wp = this.path[0];
      const tx = wp.x + (this.path.length > 1 ? this.laneOffset : 0);
      const tz = wp.z;
      const dx = tx - group.position.x;
      const dz = tz - group.position.z;
      const d = Math.hypot(dx, dz);

      const arriveDist = this.path.length > 1 ? 0.36 : 0.15;
      if (d <= arriveDist) {
        this.path.shift();
        if (!this.path.length) {
          group.position.x = wp.x;
          group.position.z = wp.z;
          return false;
        }
      }

      const len = Math.max(0.001, d);
      let vx = (dx / len) * this.speed;
      let vz = (dz / len) * this.speed;

      // Personal-space separation from other shoppers, cleaning/stocker bots & player
      for (let i = 0; i < avoidAgents.length; i++) {
        const a = avoidAgents[i];
        const adx = group.position.x - a.x;
        const adz = group.position.z - a.z;
        const ad = Math.hypot(adx, adz);
        if (ad > 0.01 && ad < 1.15) {
          const push = ((1.15 - ad) / 1.15) * 1.45;
          vx += (adx / ad) * push;
          vz += (adz / ad) * push;
        }
      }

      const vLen = Math.hypot(vx, vz);
      if (vLen > this.speed * 1.15) {
        vx = (vx / vLen) * this.speed;
        vz = (vz / vLen) * this.speed;
      }

      const nextPos = { x: group.position.x + vx * dt, z: group.position.z + vz * dt };
      resolveCircleCollisions(nextPos, PLAYER_RADIUS * 0.85, colliders, FLOOR.halfW, FLOOR.halfD);
      group.position.x = nextPos.x;
      group.position.z = nextPos.z;
      this.faceToward(nextPos.x + vx, nextPos.z + vz, dt);
      return true;
    },
    animate(dt, isMoving, isReaching, lookTarget, animT) {
      if (isMoving) {
        this.walkPhase += dt * (this.speed * 3.4);
        legL.rotation.x = Math.sin(this.walkPhase) * 0.44;
        legR.rotation.x = -Math.sin(this.walkPhase) * 0.44;
        armL.rotation.x = -0.35 - Math.sin(this.walkPhase) * 0.22;
      } else {
        legL.rotation.x *= 0.82;
        legR.rotation.x *= 0.82;
        armL.rotation.x = -0.35;
      }

      if (this.celebrateTimer > 0) {
        this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
        group.position.y = Math.sin((this.celebrateTimer / 0.7) * Math.PI) * 0.22;
        armR.rotation.x = -2.2;
      } else {
        group.position.y = 0;
        if (isReaching) {
          armR.rotation.x = -1.32 + Math.sin(animT * 9.0) * 0.22;
          torsoPivot.rotation.x = 0.14;
        } else if (this.state === 'NEEDS_HELP') {
          armR.rotation.x = -2.0 + Math.sin(animT * 5.0) * 0.3;
          torsoPivot.rotation.x = 0;
        } else {
          armR.rotation.x = -0.35;
          torsoPivot.rotation.x = 0;
        }
      }

      // Expressive head glance toward Player Robot when asking for help or waiting, else subtle browse scan
      if (lookTarget) {
        const ldx = lookTarget.x - group.position.x;
        const ldz = lookTarget.z - group.position.z;
        const worldAng = Math.atan2(ldx, ldz);
        let relYaw = ((worldAng - group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        relYaw = Math.max(-0.85, Math.min(0.85, relYaw));
        headPivot.rotation.y += (relYaw - headPivot.rotation.y) * Math.min(1, dt * 6);
      } else if (isMoving) {
        headPivot.rotation.y = Math.sin(animT * 1.4 + id) * 0.22;
      } else {
        headPivot.rotation.y *= 0.9;
      }

      if (bubble.visible) {
        bubble.position.y = 2.26 + Math.sin(animT * 4.2 + id) * 0.055;
      }
      if (ring.visible) {
        ring.scale.setScalar(1 + Math.sin(animT * 5.2) * 0.10);
      }
    },
    faceToward(tx, tz, dt) {
      const dx = tx - group.position.x;
      const dz = tz - group.position.z;
      if (dx * dx + dz * dz > 0.002) {
        group.rotation.y = lerpAngle(group.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 7.5));
      }
    },
    dispose() {
      scene.remove(group);
    },
  };
}
