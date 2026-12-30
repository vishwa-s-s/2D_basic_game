import * as THREE from 'three';
import { ENTRANCE, PLAYER_RADIUS, WORLD_BOUNDS, getStaticColliders } from '../data/gameConfig.js';
import { resolveCircleCollisions } from '../physics/collision.js';
import { createBubbleSprite } from '../world/textures.js';
import { HUMAN_PERSONAS, buildRealisticHuman } from './humanBuilder.js';

const ARCHETYPES = [
  { id: 'Express', label: 'Express', speed: 2.75, patience: 48, tipMult: 1.0, useCart: false },
  { id: 'Family', label: 'Family', speed: 2.15, patience: 68, tipMult: 1.15, useCart: true },
  { id: 'Browser', label: 'Browser', speed: 2.35, patience: 58, tipMult: 1.1, useCart: false },
  { id: 'VIP', label: 'VIP', speed: 2.45, patience: 54, tipMult: 1.5, useCart: true },
];

const sphGeo = new THREE.SphereGeometry(0.5, 10, 8);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);

const colliders = getStaticColliders();

function lerpAngle(a, b, t) {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

export function createCustomer(id, shoppingList, scene) {
  const arch = ARCHETYPES[id % ARCHETYPES.length];
  const persona = HUMAN_PERSONAS[id % HUMAN_PERSONAS.length];

  const group = new THREE.Group();
  group.name = `Customer_${id}_${arch.id}`;
  group.position.set(ENTRANCE.outdoorSpawn.x, 0, ENTRANCE.outdoorSpawn.z);
  scene.add(group);

  const human = buildRealisticHuman(persona, {
    expression: 'happy',
    isVip: arch.id === 'VIP',
  });
  group.add(human.root);

  // Basket or rolling shopping cart that fills visibly
  const itemContainer = new THREE.Group();
  group.add(itemContainer);
  let cartGroup = null;
  if (arch.useCart) {
    cartGroup = new THREE.Group();
    const cartMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3, metalness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 });
    const body = new THREE.Mesh(boxGeo, cartMat);
    body.scale.set(0.54, 0.34, 0.66);
    body.position.set(0, 0.64, 0.68);
    cartGroup.add(body);
    const base = new THREE.Mesh(boxGeo, darkMat);
    base.scale.set(0.46, 0.08, 0.56);
    base.position.set(0, 0.30, 0.68);
    cartGroup.add(base);
    const handle = new THREE.Mesh(boxGeo, darkMat);
    handle.scale.set(0.56, 0.06, 0.06);
    handle.position.set(0, 0.88, 0.36);
    cartGroup.add(handle);
    group.add(cartGroup);
    itemContainer.position.set(0, 0.80, 0.68);
  } else {
    const basketMat = new THREE.MeshStandardMaterial({ color: arch.id === 'Express' ? '#db2777' : '#7c3aed', roughness: 0.42 });
    const basket = new THREE.Mesh(boxGeo, basketMat);
    basket.scale.set(0.36, 0.26, 0.28);
    basket.position.set(0.34, 0.62, 0.16);
    group.add(basket);
    itemContainer.position.set(0.34, 0.74, 0.16);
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
  const laneOffset = ((id % 5) - 2) * 0.14;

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
    state: 'WALKING_TO_RACK',
    helpRequestedOnce: false,
    waitedForEmptyRack: false,
    maxPatience: arch.patience,
    patience: arch.patience,
    pickTimer: 0,
    queueSlotIndex: -1,
    path: [],
    speed: arch.speed,
    laneOffset,
    celebrateTimer: 0,
    hasCheckedOut: false,
    currentItem() {
      return this.shoppingList[this.itemIndex] || null;
    },
    getPatienceRatio() {
      return Math.max(0, Math.min(1, this.patience / this.maxPatience));
    },
    boostPatience(amount) {
      this.patience = Math.min(this.maxPatience, this.patience + amount);
    },
    markPaid() {
      this.hasCheckedOut = true;
      human.setCarryingBag(true);
      human.setExpression('happy');
      if (cartGroup) cartGroup.visible = false;
    },
    addCollectedVisual(item) {
      const m = new THREE.Mesh(sphGeo, new THREE.MeshStandardMaterial({ color: item.c1, roughness: 0.5 }));
      const idx = this.collectedCount;
      m.scale.setScalar(0.15);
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
      human.setExpression('happy');
    },
    moveWithSteering(dt, avoidAgents) {
      if (!this.path.length) return false;
      const wp = this.path[0];
      const tx = wp.x + (this.path.length > 1 ? this.laneOffset : 0);
      const tz = wp.z;
      const dx = tx - group.position.x;
      const dz = tz - group.position.z;
      const d = Math.hypot(dx, dz);

      const arriveDist = this.path.length > 1 ? 0.36 : 0.16;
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
      resolveCircleCollisions(nextPos, PLAYER_RADIUS * 0.85, colliders, WORLD_BOUNDS);
      group.position.x = nextPos.x;
      group.position.z = nextPos.z;
      this.faceToward(nextPos.x + vx, nextPos.z + vz, dt);
      return true;
    },
    animate(dt, isMoving, isReaching, lookTarget, animT) {
      let animState = 'idle';
      if (this.celebrateTimer > 0) {
        this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
        group.position.y = Math.sin((this.celebrateTimer / 0.7) * Math.PI) * 0.14;
        animState = 'celebrate';
        human.setExpression('happy');
      } else {
        group.position.y = 0;
        if (isMoving) {
          if (this.hasCheckedOut) animState = 'carryBag';
          else if (arch.useCart) animState = 'pushCart';
          else animState = 'walk';
          human.setExpression(this.state === 'LEAVING_UNHAPPY' ? 'annoyed' : 'neutral');
        } else if (isReaching) {
          animState = 'reachPick';
          human.setExpression('happy');
        } else if (this.state === 'NEEDS_HELP') {
          animState = 'waveHelp';
          human.setExpression('thinking');
        } else if (this.state === 'WAITING_RESTOCK' || this.getPatienceRatio() < 0.3) {
          animState = 'idle';
          human.setExpression('annoyed');
        } else {
          animState = 'idle';
          human.setExpression(this.getPatienceRatio() > 0.55 ? 'happy' : 'neutral');
        }
      }

      human.animate(dt, animState, animT, this.speed);

      if (lookTarget) {
        const ldx = lookTarget.x - group.position.x;
        const ldz = lookTarget.z - group.position.z;
        const worldAng = Math.atan2(ldx, ldz);
        let relYaw = ((worldAng - group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        relYaw = Math.max(-0.85, Math.min(0.85, relYaw));
        human.headPivot.rotation.y += (relYaw - human.headPivot.rotation.y) * Math.min(1, dt * 6);
      } else if (isMoving) {
        human.headPivot.rotation.y = Math.sin(animT * 1.4 + id) * 0.18;
      } else {
        human.headPivot.rotation.y *= 0.9;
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
