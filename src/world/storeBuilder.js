import * as THREE from 'three';
import { AISLE_X, CHECKOUT, ENTRANCE, FLOOR, OVERHEAD_SIGNS, QUICK_SUPPLY_PAD, SUPPLY_DOCK } from '../data/gameConfig.js';
import {
  createAwningTexture,
  createBubbleSprite,
  createCategoryBannerTexture,
  createCeilingPanelTexture,
  createCheckoutSignTexture,
  createDoorBadgeTexture,
  createFloorTileTexture,
  createGrassTexture,
  createSidewalkTexture,
  createStoreSignTexture,
  createSupplySignTexture,
} from './textures.js';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const sphGeo = new THREE.SphereGeometry(0.5, 12, 10);

function addBox(parent, mat, x, y, z, w, h, d, castShadow = false, receiveShadow = true) {
  const m = new THREE.Mesh(boxGeo, mat);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

export function buildStore() {
  const root = new THREE.Group();
  root.name = 'StoreEnvironment';

  const hw = FLOOR.halfW;
  const hd = FLOOR.halfD;
  const wt = FLOOR.wallThickness;
  const ch = FLOOR.ceilingH;

  // Exterior ground & sidewalk
  const grassMat = new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.95 });
  addBox(root, grassMat, 0, -0.58, 0, 56, 0.72, 46, false, true);

  const walkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(), roughness: 0.88 });
  addBox(root, walkMat, 0, -0.22, 0, FLOOR.width + 8.0, 0.36, FLOOR.depth + 8.0, false, true);

  // Warm interior tiled floor
  const floorMat = new THREE.MeshStandardMaterial({ map: createFloorTileTexture(), roughness: 0.32, metalness: 0.05 });
  addBox(root, floorMat, 0, -0.05, 0, FLOOR.width, 0.1, FLOOR.depth, false, true);

  // Subtle colored aisle runners leading down the 3 main wide corridors
  const laneMat = new THREE.MeshBasicMaterial({ color: '#93c5fd', transparent: true, opacity: 0.16 });
  for (const lx of [AISLE_X.left, AISLE_X.center, AISLE_X.produce]) {
    addBox(root, laneMat, lx, 0.005, 0, 0.94, 0.01, 22.8, false, false);
  }

  // Acoustic ceiling + bright LED troffer panels + evenly balanced fill lighting
  const ceilingMat = new THREE.MeshStandardMaterial({ map: createCeilingPanelTexture(), roughness: 0.9 });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR.width, FLOOR.depth), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, ch, 0);
  root.add(ceiling);

  const ledMat = new THREE.MeshBasicMaterial({ color: '#fffdf7' });
  const ledTrimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4 });
  for (const lx of [AISLE_X.left, AISLE_X.center, AISLE_X.produce]) {
    for (const lz of [-8.0, 0.0, 8.0]) {
      addBox(root, ledTrimMat, lx, ch - 0.03, lz, 2.0, 0.06, 0.72, false, false);
      addBox(root, ledMat, lx, ch - 0.065, lz, 1.84, 0.02, 0.56, false, false);
    }
    const pLight = new THREE.PointLight('#fff9eb', 24, 20, 1.4);
    pLight.position.set(lx, ch - 0.5, 0);
    root.add(pLight);
  }

  const entryLight = new THREE.PointLight('#fffbeb', 22, 18, 1.4);
  entryLight.position.set(-7.5, ch - 0.5, -8.5);
  root.add(entryLight);

  const supplyLight = new THREE.PointLight('#a5f3fc', 14, 14, 1.4);
  supplyLight.position.set(SUPPLY_DOCK.x, 3.2, SUPPLY_DOCK.z);
  root.add(supplyLight);

  // Full-height warm cream walls with red retail fascia stripe
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f7e6d2', roughness: 0.80 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#dc5b4d', roughness: 0.52 });
  const baseboardMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.34, roughness: 0.08, metalness: 0.1 });

  const leftEnd = ENTRANCE.centerX - ENTRANCE.width * 0.5;
  const rightStart = ENTRANCE.centerX + ENTRANCE.width * 0.5;
  const leftW = leftEnd + hw;
  const rightW = hw - rightStart;

  addBox(root, wallMat, -hw + leftW * 0.5, ch * 0.5, -hd - wt * 0.5, leftW, ch, wt);
  addBox(root, wallMat, rightStart + rightW * 0.5, ch * 0.5, -hd - wt * 0.5, rightW, ch, wt);
  addBox(root, wallMat, ENTRANCE.centerX, 3.8, -hd - wt * 0.5, ENTRANCE.width, 1.6, wt);

  addBox(root, stripeMat, 0, ch - 0.35, -hd + 0.02, FLOOR.width, 0.32, 0.06, false, false);
  addBox(root, stripeMat, 0, ch - 0.35, hd - 0.02, FLOOR.width, 0.32, 0.06, false, false);
  addBox(root, stripeMat, -hw + 0.02, ch - 0.35, 0, 0.06, 0.32, FLOOR.depth, false, false);
  addBox(root, stripeMat, hw - 0.02, ch - 0.35, 0, 0.06, 0.32, FLOOR.depth, false, false);

  addBox(root, baseboardMat, -hw + leftW * 0.5, 0.12, -hd + 0.02, leftW, 0.24, 0.06, false, false);
  addBox(root, baseboardMat, rightStart + rightW * 0.5, 0.12, -hd + 0.02, rightW, 0.24, 0.06, false, false);
  addBox(root, baseboardMat, 0, 0.12, hd - 0.02, FLOOR.width, 0.24, 0.06, false, false);
  addBox(root, baseboardMat, -hw + 0.02, 0.12, 0, 0.06, 0.24, FLOOR.depth, false, false);
  addBox(root, baseboardMat, hw - 0.02, 0.12, 0, 0.06, 0.24, FLOOR.depth, false, false);

  addBox(root, wallMat, 0, ch * 0.5, hd + wt * 0.5, FLOOR.width + wt * 2, ch, wt);
  addBox(root, wallMat, -hw - wt * 0.5, ch * 0.5, 0, wt, ch, FLOOR.depth + wt);
  addBox(root, wallMat, hw + wt * 0.5, ch * 0.5, 0, wt, ch, FLOOR.depth + wt);

  // Storefront banners
  const innerSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.3),
    new THREE.MeshBasicMaterial({ map: createStoreSignTexture() })
  );
  innerSign.position.set(ENTRANCE.centerX, 3.82, -hd + 0.04);
  root.add(innerSign);

  addBox(root, new THREE.MeshStandardMaterial({ map: createAwningTexture(), roughness: 0.55 }), ENTRANCE.centerX, 3.15, -hd - 0.85, ENTRANCE.width + 1.6, 0.22, 1.6).rotation.x = -0.35;
  const outerSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 2.0),
    new THREE.MeshBasicMaterial({ map: createStoreSignTexture() })
  );
  outerSign.position.set(ENTRANCE.centerX, 5.8, -hd - 0.5);
  outerSign.rotation.y = Math.PI;
  root.add(outerSign);

  // Sliding glass ENTRANCE & EXIT doors
  const doorH = 2.95;
  addBox(root, frameMat, ENTRANCE.centerX, doorH, -hd - 0.12, ENTRANCE.width + 0.3, 0.18, 0.30);
  addBox(root, frameMat, ENTRANCE.centerX, doorH * 0.5, -hd - 0.12, 0.16, doorH, 0.26);

  const exitDoor = new THREE.Group();
  const exitBaseX = ENTRANCE.centerX - ENTRANCE.width * 0.25;
  exitDoor.position.set(exitBaseX, 0, -hd - 0.12);
  addBox(exitDoor, glassMat, 0, doorH * 0.5, 0, ENTRANCE.width * 0.46, doorH - 0.12, 0.08);
  const exitBadge = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.52), new THREE.MeshBasicMaterial({ map: createDoorBadgeTexture('← EXIT'), transparent: true }));
  exitBadge.position.set(0, 1.55, 0.06);
  exitDoor.add(exitBadge);
  root.add(exitDoor);

  const enterDoor = new THREE.Group();
  const enterBaseX = ENTRANCE.centerX + ENTRANCE.width * 0.25;
  enterDoor.position.set(enterBaseX, 0, -hd - 0.12);
  addBox(enterDoor, glassMat, 0, doorH * 0.5, 0, ENTRANCE.width * 0.46, doorH - 0.12, 0.08);
  const enterBadge = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.52), new THREE.MeshBasicMaterial({ map: createDoorBadgeTexture('ENTRANCE →'), transparent: true }));
  enterBadge.position.set(0, 1.55, 0.06);
  enterDoor.add(enterBadge);
  root.add(enterDoor);

  // Daylight windows
  for (const wx of [-9.8, 6.8]) {
    addBox(root, frameMat, wx, 2.0, -hd + 0.01, 3.6, 1.5, 0.16);
    addBox(root, glassMat, wx, 2.0, -hd + 0.08, 3.3, 1.25, 0.06);
  }
  for (const wz of [-6.0, 2.0, 8.6]) {
    addBox(root, frameMat, -hw + 0.01, 2.0, wz, 0.16, 1.45, 2.8);
    addBox(root, glassMat, -hw + 0.08, 2.0, wz, 0.06, 1.20, 2.5);
  }

  // Hanging double-sided category aisle signs
  const rodMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.45, metalness: 0.5 });
  for (const s of OVERHEAD_SIGNS) {
    const tex = createCategoryBannerTexture(s.text, s.bg, s.accent);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(s.w, 0.68), mat);
    front.position.set(s.x, s.y, s.z + 0.04);
    root.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(s.w, 0.68), mat);
    back.position.set(s.x, s.y, s.z - 0.04);
    back.rotation.y = Math.PI;
    root.add(back);
    addBox(root, rodMat, s.x - s.w * 0.32, (s.y + 0.34 + ch) * 0.5, s.z, 0.05, ch - s.y - 0.34, 0.05);
    addBox(root, rodMat, s.x + s.w * 0.32, (s.y + 0.34 + ch) * 0.5, s.z, 0.05, ch - s.y - 0.34, 0.05);
  }

  // Connected Supply Stations (Quick Supply Pad + Back-Left Supply Dock)
  const supplyHitMeshes = [];
  const padPulseMats = [];

  const buildSupplyPad = (cfg, title, showWallSign) => {
    const sg = new THREE.Group();
    sg.position.set(cfg.x, 0, cfg.z);
    root.add(sg);

    const pMat = new THREE.MeshBasicMaterial({ color: '#06b6d4', transparent: true, opacity: 0.36 });
    padPulseMats.push(pMat);
    const disc = new THREE.Mesh(new THREE.RingGeometry(cfg.radius * 0.55, cfg.radius * 0.92, 28), pMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.022;
    sg.add(disc);

    const innerDisc = new THREE.Mesh(
      new THREE.CircleGeometry(cfg.radius * 0.55, 24),
      new THREE.MeshBasicMaterial({ color: '#0891b2', transparent: true, opacity: 0.22 })
    );
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.y = 0.018;
    sg.add(innerDisc);

    const badge = createBubbleSprite(title, '#0e7490', '#67e8f9', '#ffffff');
    badge.position.set(0, 1.9, 0);
    badge.scale.set(2.2, 0.54, 1);
    sg.add(badge);

    if (showWallSign) {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.1, 0.72),
        new THREE.MeshBasicMaterial({ map: createSupplySignTexture('SUPPLY DOCK') })
      );
      sign.position.set(-2.72, 2.75, 0);
      sign.rotation.y = Math.PI / 2;
      sg.add(sign);
      // Decorative colorful supply crates along back wall beside dock
      const cCols = ['#ea580c', '#16a34a', '#2563eb', '#eab308'];
      cCols.forEach((col, i) => {
        addBox(sg, new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 }), -2.15, 0.28 + (i % 2) * 0.56, -1.2 + Math.floor(i / 2) * 0.9, 0.72, 0.54, 0.72);
      });
    } else {
      // Compact crate stack tucked cleanly in the front-left corner
      addBox(sg, new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.6 }), -2.4, 0.26, -0.8, 0.68, 0.52, 0.68);
      addBox(sg, new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.6 }), -2.4, 0.78, -0.8, 0.62, 0.50, 0.62);
    }

    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.radius * 0.85, cfg.radius * 0.85, 1.6, 14),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.y = 0.8;
    hit.userData = { interactableType: 'supply_station', stationName: cfg.label };
    sg.add(hit);
    supplyHitMeshes.push(hit);
  };

  buildSupplyPad(QUICK_SUPPLY_PAD, '⚡ RELOAD SUPPLY', false);
  buildSupplyPad(SUPPLY_DOCK, '📦 SUPPLY DOCK', true);

  // Front-left BILLING / CHECKOUT COUNTER
  const checkoutGroup = new THREE.Group();
  checkoutGroup.position.set(CHECKOUT.x, 0, CHECKOUT.z);
  root.add(checkoutGroup);

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f5f4f0', roughness: 0.36 });
  const woodTopMat = new THREE.MeshStandardMaterial({ color: '#d6a870', roughness: 0.62 });
  const purpleTrim = new THREE.MeshStandardMaterial({ color: '#6d28d9', roughness: 0.35 });
  const glowStrip = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#a855f7', emissiveIntensity: 0.85 });
  const screenMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25 });
  const beltMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });

  addBox(checkoutGroup, whiteMat, 0.35, CHECKOUT.h * 0.46, 0, CHECKOUT.w * 0.56, CHECKOUT.h * 0.92, CHECKOUT.d - 0.5, true);
  addBox(checkoutGroup, whiteMat, -0.35, CHECKOUT.h * 0.46, -CHECKOUT.d * 0.5 + 1.15, CHECKOUT.w * 0.88, CHECKOUT.h * 0.92, 1.9, true);
  addBox(checkoutGroup, woodTopMat, 0.35, CHECKOUT.h, 0, CHECKOUT.w * 0.62, 0.10, CHECKOUT.d - 0.3, true);
  addBox(checkoutGroup, woodTopMat, -0.35, CHECKOUT.h, -CHECKOUT.d * 0.5 + 1.15, CHECKOUT.w * 0.92, 0.10, 2.05, true);

  addBox(checkoutGroup, purpleTrim, 1.56, 0.52, 0, 0.08, 0.68, CHECKOUT.d * 0.68);
  addBox(checkoutGroup, glowStrip, 1.59, 0.14, 0, 0.08, 0.09, CHECKOUT.d * 0.72);
  const paySign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.68),
    new THREE.MeshBasicMaterial({ map: createCheckoutSignTexture() })
  );
  paySign.position.set(1.62, 0.54, 0);
  paySign.rotation.y = Math.PI / 2;
  checkoutGroup.add(paySign);

  // Conveyor belt, laser scanner bar, and live 3D conveyor items group
  addBox(checkoutGroup, beltMat, 0.92, CHECKOUT.h + 0.06, -0.3, 0.76, 0.04, 4.0);
  const conveyorGroup = new THREE.Group();
  conveyorGroup.position.set(0.92, CHECKOUT.h + 0.18, -0.3);
  checkoutGroup.add(conveyorGroup);

  const scannerBeam = addBox(
    checkoutGroup,
    new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.85 }),
    0.92, CHECKOUT.h + 0.12, -0.3, 0.78, 0.03, 0.09
  );
  scannerBeam.visible = false;

  for (const mz of [-1.4, 1.2]) {
    addBox(checkoutGroup, screenMat, 0.06, CHECKOUT.h + 0.22, mz, 0.10, 0.34, 0.10);
    addBox(checkoutGroup, screenMat, 0.02, CHECKOUT.h + 0.50, mz, 0.09, 0.46, 0.68);
    addBox(checkoutGroup, new THREE.MeshBasicMaterial({ color: '#38bdf8' }), 0.08, CHECKOUT.h + 0.50, mz, 0.02, 0.36, 0.56);
  }
  addBox(checkoutGroup, new THREE.MeshStandardMaterial({ color: '#38a147' }), 0.65, CHECKOUT.h + 0.20, 2.2, 0.42, 0.32, 0.38);
  addBox(checkoutGroup, new THREE.MeshStandardMaterial({ color: '#f59e0b' }), 0.18, CHECKOUT.h + 0.18, 2.35, 0.34, 0.28, 0.34);

  const qMat = new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.48 });
  for (const slot of CHECKOUT.queueSlots) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.48, 22), qMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(slot.x, 0.018, slot.z);
    root.add(ring);
  }

  const serveSprite = createBubbleSprite('💳 BILL CUSTOMER!', '#5b21b6', '#fde047', '#ffffff');
  serveSprite.position.set(0.3, 2.55, 0);
  serveSprite.visible = false;
  checkoutGroup.add(serveSprite);

  const checkoutHit = new THREE.Mesh(
    boxGeo,
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  checkoutHit.scale.set(CHECKOUT.w + 0.4, 2.1, CHECKOUT.d + 0.4);
  checkoutHit.position.set(0, 1.05, 0);
  checkoutHit.userData = { interactableType: 'billing_counter' };
  checkoutGroup.add(checkoutHit);

  // Indoor potted plants & exterior perimeter trees
  const potMat = new THREE.MeshStandardMaterial({ color: '#ebe7e0', roughness: 0.55 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#349936', roughness: 0.72 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#754c2e', roughness: 0.9 });

  for (const [px, pz] of [[13.8, -11.6], [13.8, 11.6], [5.8, -11.6]]) {
    const pot = new THREE.Mesh(cylGeo, potMat);
    pot.position.set(px, 0.32, pz);
    pot.scale.set(0.62, 0.64, 0.62);
    root.add(pot);
    const bush = new THREE.Mesh(sphGeo, leafMat);
    bush.position.set(px, 0.96, pz);
    bush.scale.set(0.95, 0.84, 0.95);
    root.add(bush);
  }

  for (const [tx, tz] of [[-18.5, -10.5], [-18.5, 4.0], [18.5, -6.0], [-10.0, -16.5], [6.5, -16.5]]) {
    const tr = new THREE.Mesh(cylGeo, trunkMat);
    tr.position.set(tx, 1.3, tz);
    tr.scale.set(0.55, 2.6, 0.55);
    root.add(tr);
    const c1 = new THREE.Mesh(sphGeo, leafMat);
    c1.position.set(tx, 3.05, tz);
    c1.scale.set(2.9, 2.4, 2.9);
    root.add(c1);
  }

  let scannerTimer = 0;
  let doorOpenAmount = 0;
  let conveyorKey = '';

  return {
    root,
    checkoutHit,
    supplyHitMeshes,
    setCheckoutPrompt(queueCount, animT) {
      serveSprite.visible = queueCount > 0;
      if (queueCount > 0) {
        serveSprite.position.y = 2.55 + Math.sin(animT * 4.8) * 0.1;
        serveSprite.userData.updateBubble(`💳 BILL (${queueCount})!`, '#5b21b6', '#fde047', '#ffffff');
      }
    },
    setConveyorItems(items) {
      const nextKey = items.map((i) => i.name).join('|');
      if (nextKey === conveyorKey) return;
      conveyorKey = nextKey;
      while (conveyorGroup.children.length > 0) {
        conveyorGroup.remove(conveyorGroup.children[0]);
      }
      conveyorGroup.position.z = -0.3;
      items.forEach((item, idx) => {
        const m = new THREE.Mesh(
          boxGeo,
          new THREE.MeshStandardMaterial({ color: item.c1 || '#38bdf8', roughness: 0.5 })
        );
        m.scale.set(0.26, 0.24, 0.26);
        m.position.set(0, 0, -1.2 + idx * 0.62);
        conveyorGroup.add(m);
      });
    },
    flashScanner() {
      scannerTimer = 0.45;
    },
    animateCheckoutScan() {
      scannerTimer = 0.48;
    },
    update(dt, anyNearDoor, animT = 0) {
      const targetDoor = anyNearDoor ? 1.35 : 0;
      doorOpenAmount += (targetDoor - doorOpenAmount) * Math.min(1, dt * 6);
      enterDoor.position.x = enterBaseX + doorOpenAmount;
      exitDoor.position.x = exitBaseX - doorOpenAmount;

      for (const pm of padPulseMats) {
        pm.opacity = 0.28 + Math.sin(animT * 3.8) * 0.14;
      }

      if (scannerTimer > 0) {
        scannerTimer = Math.max(0, scannerTimer - dt);
        scannerBeam.visible = true;
        const progress = 1 - scannerTimer / 0.48;
        scannerBeam.position.z = -1.2 + progress * 2.2;
        conveyorGroup.position.z = -0.3 + progress * 1.4;
      } else {
        scannerBeam.visible = false;
        conveyorGroup.position.z = -0.3;
      }
    },
  };
}
