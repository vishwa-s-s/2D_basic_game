import * as THREE from 'three';
import { RACK_LAYOUT } from '../data/gameConfig.js';
import { CATEGORY_META, RACK_META, getRowEntries } from '../data/productCatalog.js';
import { buildStockableProductSlot } from './productMeshes.js';
import {
  createDynamicShelfLabel,
  createLockedBannerTexture,
  createRackHeaderTexture,
  createRowBadgeTexture,
} from './textures.js';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);

function addBox(parent, colorOrMat, x, y, z, w, h, d, castShadow = true) {
  const mat = typeof colorOrMat === 'string'
    ? new THREE.MeshStandardMaterial({ color: colorOrMat, roughness: 0.56 })
    : colorOrMat;
  const mesh = new THREE.Mesh(boxGeo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildRack(rackId) {
  const layout = RACK_LAYOUT[rackId];
  const meta = RACK_META[rackId];
  const catColor = CATEGORY_META[meta.category].color;
  const { w, h, d, isProduce } = layout;

  const group = new THREE.Group();
  group.name = `Rack_${rackId}`;
  group.position.set(layout.x, 0, layout.z);

  const frameMat = new THREE.MeshStandardMaterial({
    color: isProduce ? '#2e6b35' : '#475569',
    roughness: 0.48,
    metalness: isProduce ? 0.05 : 0.25,
  });
  const plinthMat = new THREE.MeshStandardMaterial({ color: isProduce ? '#224f27' : '#334155', roughness: 0.65 });
  const shelfMat = new THREE.MeshStandardMaterial({ color: isProduce ? '#d9af75' : '#f1ede6', roughness: 0.52 });
  const spineMat = new THREE.MeshStandardMaterial({ color: isProduce ? '#b88b52' : '#d1d5db', roughness: 0.62 });
  const accentMat = new THREE.MeshStandardMaterial({ color: catColor, roughness: 0.40 });

  addBox(group, plinthMat, 0, 0.09, 0, w, 0.18, d);
  addBox(group, spineMat, 0, h * 0.5, 0, w - 0.12, h - 0.10, 0.10);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(group, frameMat, sx * (w * 0.5 - 0.05), h * 0.5, sz * (d * 0.5 - 0.05), 0.10, h, 0.10);
    }
    addBox(group, accentMat, sx * (w * 0.5 - 0.02), h * 0.5 + 0.03, 0, 0.04, h - 0.24, d * 0.34, false);
  }

  // Optional refrigerated/freezer LED trim (activated on D1 at L7 / L15)
  const coldTrimMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72 });
  const coldTrimGroup = new THREE.Group();
  for (const sz of [-1, 1]) {
    const strip = addBox(coldTrimGroup, coldTrimMat, 0, h - 0.06, sz * (d * 0.5 - 0.02), w - 0.12, 0.06, 0.05, false);
    strip.receiveShadow = false;
  }
  coldTrimGroup.visible = false;
  group.add(coldTrimGroup);

  const rowHeights = isProduce ? [0.24, 0.68, 1.12, 1.56] : [0.24, 0.74, 1.24, 1.74];
  const rowDepths = isProduce ? [0.68, 0.63, 0.58, 0.53] : [0.94, 0.90, 0.86, 0.82];
  const clearGap = isProduce ? 0.38 : 0.44;
  const usableW = w - 0.32;

  const badgeMats = [1, 2, 3, 4].map((n) => new THREE.MeshBasicMaterial({ map: createRowBadgeTexture(n, catColor), transparent: true }));
  const badgeGeo = new THREE.PlaneGeometry(0.24, 0.24);

  const slotsMap = new Map();
  const slotList = [];
  const pickMeshes = [];
  let targetedKey = null;
  let rackUnlocked = true;
  let currentMaxStock = 4;

  for (const side of ['A', 'B']) {
    const dirZ = side === 'A' ? 1 : -1;
    const faceYaw = side === 'A' ? 0 : Math.PI;

    for (let rIdx = 0; rIdx < 4; rIdx++) {
      const rowNum = rIdx + 1;
      const sy = rowHeights[rIdx];
      const sd = rowDepths[rIdx];
      const scz = dirZ * (0.05 + sd * 0.5);
      const edgeZ = dirZ * (0.05 + sd);

      addBox(group, shelfMat, 0, sy - 0.025, scz, w - 0.16, 0.05, sd, false);
      addBox(group, accentMat, 0, sy - 0.015, edgeZ + dirZ * 0.02, w - 0.14, 0.10, 0.04, false);

      for (const ex of [-w * 0.5 + 0.04, w * 0.5 - 0.04]) {
        const bMesh = new THREE.Mesh(badgeGeo, badgeMats[rIdx]);
        bMesh.position.set(ex, sy + 0.02, edgeZ + dirZ * 0.06);
        bMesh.rotation.y = faceYaw;
        group.add(bMesh);
      }

      const entries = getRowEntries(rackId, side, rowNum);
      if (entries.length > 0) {
        const slotW = usableW / entries.length;
        for (let i = 0; i < entries.length; i++) {
          const prod = entries[i];
          let lx = -usableW * 0.5 + (i + 0.5) * slotW;
          if (side === 'B') lx = -lx;

          const slotKey = `${rackId}:${side}:${rowNum}:${i}`;
          let stock = currentMaxStock;
          let slotUnlocked = true;

          const { group: clusterGroup, unitGroups } = buildStockableProductSlot(prod, slotW - 0.05, sd - 0.08, clearGap, 6);
          clusterGroup.position.set(lx, sy, scz);
          if (side === 'B') clusterGroup.rotation.y = Math.PI;
          group.add(clusterGroup);

          const dynLabel = createDynamicShelfLabel(prod.name, prod.price, stock, currentMaxStock);
          const tagW = Math.min(slotW * 0.92, 1.55);
          const tagH = 0.24;
          const tagMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(tagW, tagH),
            new THREE.MeshBasicMaterial({ map: dynLabel.texture })
          );
          tagMesh.position.set(lx, sy - 0.015, edgeZ + dirZ * 0.052);
          tagMesh.rotation.y = faceYaw;
          group.add(tagMesh);

          const hlEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(slotW - 0.06, clearGap + 0.06, sd + 0.02));
          const hlMat = new THREE.LineBasicMaterial({ color: '#fde047', linewidth: 2 });
          const hlBox = new THREE.LineSegments(hlEdges, hlMat);
          hlBox.position.set(lx, sy + (clearGap + 0.04) * 0.5, scz);
          hlBox.visible = false;
          group.add(hlBox);

          const hitMesh = new THREE.Mesh(
            boxGeo,
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
          );
          hitMesh.scale.set(slotW - 0.02, clearGap + 0.14, sd + 0.12);
          hitMesh.position.set(lx, sy + clearGap * 0.45, scz + dirZ * 0.04);
          hitMesh.userData = {
            interactableType: 'product_slot',
            slotKey,
            rackId,
            side,
            row: rowNum,
            productName: prod.name,
            price: prod.price,
            unlockLevel: prod.unlockLevel || 1,
            isBulkRef: !!prod.isBulkRef,
          };
          group.add(hitMesh);
          pickMeshes.push(hitMesh);

          const syncVisuals = () => {
            clusterGroup.visible = slotUnlocked;
            unitGroups.forEach((u, ui) => {
              u.visible = slotUnlocked && ui < stock;
            });
            dynLabel.update(stock, currentMaxStock, slotUnlocked ? 0 : (prod.unlockLevel || 1));
            hitMesh.visible = rackUnlocked && slotUnlocked;
            if (targetedKey === slotKey) {
              hlMat.color.set(stock === 0 ? '#ef4444' : stock < currentMaxStock ? '#fde047' : '#38bdf8');
            }
          };

          const slotObj = {
            slotKey,
            rackId,
            side,
            row: rowNum,
            product: prod,
            productName: prod.name,
            price: prod.price,
            unlockLevel: prod.unlockLevel || 1,
            get maxStock() { return currentMaxStock; },
            unitGroups,
            dynLabel,
            hlBox,
            hlMat,
            hitMesh,
            bounceTimer: 0,
            localCenter: { x: lx, y: sy + clearGap * 0.45, z: scz },
            isUnlocked: () => slotUnlocked && rackUnlocked,
            setUnlocked(val) {
              slotUnlocked = !!val;
              if (!slotUnlocked) stock = 0;
              syncVisuals();
            },
            setMaxStock(nextMax) {
              stock = Math.max(0, Math.min(nextMax, stock));
              syncVisuals();
            },
            getStock: () => stock,
            setStock(val) {
              stock = Math.max(0, Math.min(currentMaxStock, val));
              syncVisuals();
            },
          };

          syncVisuals();
          slotsMap.set(slotKey, slotObj);
          slotList.push(slotObj);
        }
      }
    }
  }

  // Double-sided top rack header sign
  const signY = h + 0.28;
  const signW = isProduce ? 1.9 : 2.3;
  const signH = 0.54;
  addBox(group, frameMat, -signW * 0.34, h + 0.05, 0, 0.07, 0.24, 0.07, false);
  addBox(group, frameMat, signW * 0.34, h + 0.05, 0, 0.07, 0.24, 0.07, false);
  addBox(group, '#172554', 0, signY, 0, signW, signH, 0.10, false);

  const headerTex = createRackHeaderTexture(rackId, meta.shortLabel, catColor);
  const headerMat = new THREE.MeshBasicMaterial({ map: headerTex });
  const headerGeo = new THREE.PlaneGeometry(signW, signH);
  const hFront = new THREE.Mesh(headerGeo, headerMat);
  hFront.position.set(0, signY, 0.058);
  group.add(hFront);
  const hBack = new THREE.Mesh(headerGeo, headerMat);
  hBack.position.set(0, signY, -0.058);
  hBack.rotation.y = Math.PI;
  group.add(hBack);

  // Translucent Locked Stanchion Barrier & double-sided purchase banner
  const lockGroup = new THREE.Group();
  lockGroup.visible = false;
  const lockCover = new THREE.Mesh(
    boxGeo,
    new THREE.MeshBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.62, depthWrite: false })
  );
  lockCover.scale.set(w + 0.12, h + 0.08, d + 0.12);
  lockCover.position.set(0, h * 0.5 + 0.04, 0);
  lockGroup.add(lockCover);

  const lockBannerMat = new THREE.MeshBasicMaterial({ map: createLockedBannerTexture(rackId, 5, 260) });
  const lockFront = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.72, 2.7), 0.96), lockBannerMat);
  lockFront.position.set(0, 1.32, d * 0.5 + 0.08);
  lockGroup.add(lockFront);
  const lockBack = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.72, 2.7), 0.96), lockBannerMat);
  lockBack.position.set(0, 1.32, -(d * 0.5 + 0.08));
  lockBack.rotation.y = Math.PI;
  lockGroup.add(lockBack);

  const lockHit = new THREE.Mesh(
    boxGeo,
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  lockHit.scale.set(w + 0.2, h + 0.1, d + 0.2);
  lockHit.position.set(0, h * 0.5, 0);
  lockHit.userData = { interactableType: 'unlock_rack', rackId };
  lockGroup.add(lockHit);
  lockGroup.visible = false;
  group.add(lockGroup);
  pickMeshes.push(lockHit);

  // Vertical locator beacon beam
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 4.4, 16, 1, true), beaconMat);
  beacon.position.set(0, 2.2, 0);
  beacon.visible = false;
  group.add(beacon);

  function setTargetedSlot(slotKey) {
    if (targetedKey === slotKey) return;
    if (targetedKey && slotsMap.has(targetedKey)) {
      slotsMap.get(targetedKey).hlBox.visible = false;
    }
    targetedKey = slotKey;
    if (slotKey && slotsMap.has(slotKey)) {
      const s = slotsMap.get(slotKey);
      s.hlBox.visible = true;
      s.hlMat.color.set(s.getStock() === 0 ? '#ef4444' : s.getStock() < s.maxStock ? '#fde047' : '#38bdf8');
    }
  }

  function findSlotForProduct(productName, side = 'A') {
    let exact = slotList.find((s) => s.productName === productName && s.side === side && !s.product.isBulkRef);
    if (!exact) exact = slotList.find((s) => s.productName === productName && !s.product.isBulkRef);
    if (!exact) exact = slotList.find((s) => s.productName === productName);
    return exact || null;
  }

  return {
    rackId,
    category: meta.category,
    group,
    pickMeshes,
    isUnlocked: () => rackUnlocked,
    setRackUnlocked(unlocked, minLevel = 1, cost = 0) {
      rackUnlocked = !!unlocked;
      lockGroup.visible = !rackUnlocked;
      lockHit.visible = !rackUnlocked;
      if (!rackUnlocked) {
        lockBannerMat.map = createLockedBannerTexture(rackId, minLevel, cost);
        lockBannerMat.needsUpdate = true;
        lockHit.userData.minLevel = minLevel;
        lockHit.userData.cost = cost;
      }
      for (const s of slotList) {
        s.hitMesh.visible = rackUnlocked && s.isUnlocked();
      }
    },
    setSlotUnlocked(slotKey, unlocked) {
      const s = slotsMap.get(slotKey);
      if (s) s.setUnlocked(unlocked);
    },
    setMaxStock(newMax) {
      currentMaxStock = Math.max(1, Math.min(6, newMax));
      for (const s of slotList) s.setMaxStock(currentMaxStock);
    },
    setColdEffect(mode) {
      if (mode === 'freeze') {
        coldTrimGroup.visible = true;
        coldTrimMat.color.set('#e0f2fe');
      } else if (mode === 'chill') {
        coldTrimGroup.visible = true;
        coldTrimMat.color.set('#38bdf8');
      } else {
        coldTrimGroup.visible = false;
      }
    },
    getFullRackSummary() {
      const mapSide = (side) =>
        slotList
          .filter((s) => s.side === side)
          .map((s) => ({
            slotKey: s.slotKey,
            row: s.row,
            productName: s.productName,
            price: s.price,
            stock: s.getStock(),
            maxStock: s.maxStock,
            unlocked: s.isUnlocked(),
            unlockLevel: s.unlockLevel,
          }));
      return { rackId, category: meta.category, unlocked: rackUnlocked, A: mapSide('A'), B: mapSide('B') };
    },
    getSlots: () => slotList,
    getSlot: (key) => slotsMap.get(key) || null,
    findSlotForProduct,
    consumeSlot(slotKey) {
      const s = slotsMap.get(slotKey);
      if (!s || !s.isUnlocked() || s.getStock() <= 0) return false;
      s.setStock(s.getStock() - 1);
      return true;
    },
    refillSlot(slotKey, addUnits = null) {
      const s = slotsMap.get(slotKey);
      if (!s || !s.isUnlocked()) return 0;
      const cur = s.getStock();
      const needed = s.maxStock - cur;
      if (needed <= 0) return 0;
      const added = addUnits === null ? needed : Math.min(needed, Math.max(0, addUnits));
      if (added <= 0) return 0;
      s.setStock(cur + added);
      s.bounceTimer = 0.28;
      return added;
    },
    refillAll() {
      for (const s of slotList) {
        if (s.isUnlocked()) s.setStock(s.maxStock);
      }
    },
    getLowStockSlots(threshold = 2) {
      return rackUnlocked ? slotList.filter((s) => s.isUnlocked() && s.getStock() <= threshold) : [];
    },
    hasLowStock() {
      return rackUnlocked && slotList.some((s) => s.isUnlocked() && s.getStock() <= 1);
    },
    hasEmptySlot() {
      return rackUnlocked && slotList.some((s) => s.isUnlocked() && s.getStock() === 0);
    },
    setTargetedSlot,
    setBeacon(active) {
      beacon.visible = !!active;
    },
    update(dt, animT) {
      for (const s of slotList) {
        if (s.bounceTimer > 0) {
          s.bounceTimer = Math.max(0, s.bounceTimer - dt);
          const sc = 1 + Math.sin((s.bounceTimer / 0.28) * Math.PI) * 0.16;
          s.unitGroups.forEach((u) => { u.scale.set(sc, sc, sc); });
        } else if (s.unitGroups[0]?.scale.x !== 1) {
          s.unitGroups.forEach((u) => { u.scale.set(1, 1, 1); });
        }
      }
      if (beacon.visible) {
        beaconMat.opacity = 0.16 + Math.sin(animT * 5.0) * 0.08;
        beacon.rotation.y += dt * 1.2;
      }
    },
  };
}
