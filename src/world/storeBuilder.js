import * as THREE from 'three';
import {
  AISLE_X,
  CHECKOUT,
  ELEVATOR_ZONE,
  ENTRANCE,
  FLOOR,
  OPEN_SIGN_POS,
  OVERHEAD_SIGNS,
  QUICK_SUPPLY_PAD,
  RECEIVING_BAY,
  STAIRS_ZONE,
  STORAGE_ROOM,
  SUPPLY_DOCK,
} from '../data/gameConfig.js';
import {
  createAwningTexture,
  createBubbleSprite,
  createBuildingFacadeTexture,
  createCategoryBannerTexture,
  createCeilingPanelTexture,
  createCheckoutSignTexture,
  createDeliveryBoxTexture,
  createDoorBadgeTexture,
  createFloorTileTexture,
  createGrassTexture,
  createLockedBannerTexture,
  createOpenSignTexture,
  createRoadTexture,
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

  // Dynamic weather-linked references
  const wetMaterials = [];
  const streetLights = [];
  const treeMaterials = [];

  // Exterior ground, wide sidewalk, asphalt road & neighboring city block
  const grassMat = new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.95 });
  addBox(root, grassMat, 0, -0.58, -8, 96, 0.72, 74, false, true);

  const walkMat = new THREE.MeshStandardMaterial({ map: createSidewalkTexture(), roughness: 0.88, metalness: 0.04 });
  wetMaterials.push(walkMat);
  addBox(root, walkMat, 0, -0.22, -4, 52, 0.36, 38, false, true);
  // Across-street sidewalk
  addBox(root, walkMat, 0, -0.22, -28.0, 56, 0.36, 6.0, false, true);

  const roadMat = new THREE.MeshStandardMaterial({ map: createRoadTexture(), roughness: 0.86, metalness: 0.05 });
  wetMaterials.push(roadMat);
  addBox(root, roadMat, 0, -0.20, -21.5, 58, 0.34, 6.4, false, true);

  // Neighboring storefronts & apartments across the street (with night-glowing windows)
  const buildingWindowMat = new THREE.MeshStandardMaterial({
    map: createBuildingFacadeTexture('#e2e8f0'),
    emissive: '#fef08a',
    emissiveIntensity: 0.0,
    roughness: 0.72,
  });
  const buildingSpecs = [
    [-16, -34.0, 12, 10.5, 7, '#cbd5e1'],
    [-2, -34.2, 11, 13.0, 7, '#e2d9c8'],
    [12, -34.0, 12, 9.5, 7, '#dbeafe'],
    [22.5, -18.0, 7, 9.0, 12, '#e2e8f0'],
  ];
  for (const [bx, bz, bw, bh, bd] of buildingSpecs) {
    addBox(root, buildingWindowMat, bx, bh * 0.5 - 0.1, bz, bw, bh, bd, false, true);
    addBox(root, new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 }), bx, bh, bz, bw + 0.35, 0.4, bd + 0.35);
  }

  // Outdoor streetlamps (automatically ignite at dusk/night/rain)
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.5 });
  for (const lx of [-18, -6, 6, 18]) {
    addBox(root, poleMat, lx, 2.4, -18.2, 0.16, 4.8, 0.16);
    addBox(root, poleMat, lx, 4.8, -18.6, 0.16, 0.14, 1.0);
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
    const bulb = new THREE.Mesh(sphGeo, bulbMat);
    bulb.position.set(lx, 4.66, -19.0);
    bulb.scale.set(0.32, 0.20, 0.32);
    root.add(bulb);
    const light = lx === -6 || lx === 6 ? new THREE.PointLight('#fef08a', 0, 18, 1.5) : null;
    if (light) {
      light.position.set(lx, 4.5, -19.0);
      root.add(light);
    }
    streetLights.push({ bulbMat, light });
  }

  // Outdoor benches & parked city car for neighborhood atmosphere
  const benchMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.72 });
  for (const bx of [5.5, 11.5]) {
    addBox(root, benchMat, bx, 0.46, -14.8, 1.8, 0.10, 0.55);
    addBox(root, poleMat, bx - 0.7, 0.23, -14.8, 0.12, 0.46, 0.46);
    addBox(root, poleMat, bx + 0.7, 0.23, -14.8, 0.12, 0.46, 0.46);
  }
  const carGroup = new THREE.Group();
  carGroup.position.set(11.5, 0, -23.1);
  addBox(carGroup, new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.35, metalness: 0.35 }), 0, 0.58, 0, 3.8, 0.72, 1.75);
  addBox(carGroup, new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.15 }), 0.2, 1.15, 0, 2.0, 0.52, 1.55);
  root.add(carGroup);

  // Polished warm interior tiled floor
  const floorMat = new THREE.MeshStandardMaterial({ map: createFloorTileTexture(), roughness: 0.24, metalness: 0.12 });
  addBox(root, floorMat, 0, -0.05, 0, FLOOR.width, 0.1, FLOOR.depth, false, true);

  // Subtle colored aisle runners leading down the 3 main wide corridors
  const laneMat = new THREE.MeshBasicMaterial({ color: '#93c5fd', transparent: true, opacity: 0.16 });
  for (const lx of [AISLE_X.left, AISLE_X.center, AISLE_X.produce]) {
    addBox(root, laneMat, lx, 0.005, 0, 0.94, 0.01, 22.8, false, false);
  }

  // Acoustic ceiling with clean stairwell opening above (x ∈ [-7.4, -1.6], z ∈ [10.6, 13.0])
  const ceilingMat = new THREE.MeshStandardMaterial({ map: createCeilingPanelTexture(), roughness: 0.9 });
  const mainCeil = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR.width, 23.6), ceilingMat);
  mainCeil.rotation.x = Math.PI / 2;
  mainCeil.position.set(0, ch, -1.2);
  root.add(mainCeil);
  const backLeftCeil = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.4), ceilingMat);
  backLeftCeil.rotation.x = Math.PI / 2;
  backLeftCeil.position.set(-11.2, ch, 11.8);
  root.add(backLeftCeil);
  const backRightCeil = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 2.4), ceilingMat);
  backRightCeil.rotation.x = Math.PI / 2;
  backRightCeil.position.set(6.7, ch, 11.8);
  root.add(backRightCeil);

  const ledMat = new THREE.MeshBasicMaterial({ color: '#fffdf7' });
  const ledTrimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4 });
  for (const lx of [AISLE_X.left, AISLE_X.center, AISLE_X.produce]) {
    for (const lz of [-8.0, 0.0, 8.0]) {
      addBox(root, ledTrimMat, lx, ch - 0.03, lz, 2.0, 0.06, 0.72, false, false);
      addBox(root, ledMat, lx, ch - 0.065, lz, 1.84, 0.02, 0.56, false, false);
    }
    const pLight = new THREE.PointLight('#fff9eb', 24, 22, 1.4);
    pLight.position.set(lx, ch - 0.5, 0);
    root.add(pLight);
  }

  const entryLight = new THREE.PointLight('#fffbeb', 20, 18, 1.4);
  entryLight.position.set(-7.5, ch - 0.5, -8.5);
  root.add(entryLight);

  const supplyLight = new THREE.PointLight('#a5f3fc', 16, 15, 1.4);
  supplyLight.position.set(SUPPLY_DOCK.x, 3.2, SUPPLY_DOCK.z);
  root.add(supplyLight);

  // Full-height warm cream walls with red retail fascia stripe
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f7e6d2', roughness: 0.80 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#dc5b4d', roughness: 0.52 });
  const baseboardMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.1 });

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

  // Exterior building parapet facade
  addBox(root, new THREE.MeshStandardMaterial({ color: '#e5d5c0', roughness: 0.8 }), 0, ch + 0.85, -hd - 0.2, FLOOR.width + 0.9, 1.7, 0.5);

  // Dynamic Storefront & Counter Signs (updated live from Store Settings!)
  const storeSignCtrl = createStoreSignTexture('TIRO MART');
  const checkoutSignCtrl = createCheckoutSignTexture('TIRO MART');

  const innerSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.3),
    new THREE.MeshBasicMaterial({ map: storeSignCtrl.texture })
  );
  innerSign.position.set(ENTRANCE.centerX, 3.82, -hd + 0.04);
  root.add(innerSign);

  addBox(root, new THREE.MeshStandardMaterial({ map: createAwningTexture(), roughness: 0.55 }), ENTRANCE.centerX, 3.15, -hd - 0.85, ENTRANCE.width + 1.6, 0.22, 1.6).rotation.x = -0.35;
  const outerSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 2.0),
    new THREE.MeshBasicMaterial({ map: storeSignCtrl.texture })
  );
  outerSign.position.set(ENTRANCE.centerX, 5.55, -hd - 0.52);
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

  // Interactive Physical OPEN / CLOSED Sign right outside entrance!
  const outdoorHitMeshes = [];
  const openSignCtrl = createOpenSignTexture(true);
  const openSignGroup = new THREE.Group();
  openSignGroup.position.set(OPEN_SIGN_POS.x, 0, OPEN_SIGN_POS.z);
  addBox(openSignGroup, poleMat, 0, 1.0, 0, 0.10, 2.0, 0.10);
  const signBoardMat = new THREE.MeshBasicMaterial({ map: openSignCtrl.texture });
  const signFront = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.74), signBoardMat);
  signFront.position.set(0, 1.72, -0.06);
  signFront.rotation.y = Math.PI;
  openSignGroup.add(signFront);
  const signBack = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.74), signBoardMat);
  signBack.position.set(0, 1.72, 0.06);
  openSignGroup.add(signBack);
  const signHit = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  signHit.scale.set(1.4, 2.2, 0.6);
  signHit.position.set(0, 1.3, 0);
  signHit.userData = { interactableType: 'open_sign' };
  openSignGroup.add(signHit);
  outdoorHitMeshes.push(signHit);
  root.add(openSignGroup);

  // Outdoor Receiving Bay markings + dynamic delivery boxes container
  const bayMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.35 });
  const bayPlate = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.0), bayMat);
  bayPlate.rotation.x = -Math.PI / 2;
  bayPlate.position.set(RECEIVING_BAY.x, 0.01, RECEIVING_BAY.z);
  root.add(bayPlate);
  const baySign = createBubbleSprite('🚚 RECEIVING BAY', '#b45309', '#fde047', '#ffffff');
  baySign.position.set(RECEIVING_BAY.x, 2.25, RECEIVING_BAY.z);
  baySign.scale.set(2.4, 0.56, 1);
  root.add(baySign);

  const deliveryBoxGroup = new THREE.Group();
  root.add(deliveryBoxGroup);
  let deliveryBoxHits = [];

  // Animated 3D Delivery Truck on the street
  const truckGroup = new THREE.Group();
  truckGroup.position.set(28, 0, RECEIVING_BAY.truckStopZ);
  truckGroup.rotation.y = Math.PI; // Facing left (-X)
  addBox(truckGroup, new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }), -1.1, 1.65, 0, 4.4, 2.35, 2.25, true);
  addBox(truckGroup, new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }), -1.1, 1.55, 1.14, 3.4, 0.42, 0.04);
  addBox(truckGroup, new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }), -1.1, 1.55, -1.14, 3.4, 0.42, 0.04);
  addBox(truckGroup, new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.35 }), 2.0, 1.25, 0, 1.8, 1.55, 2.1, true);
  addBox(truckGroup, new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.15 }), 2.45, 1.55, 0, 0.95, 0.65, 1.9);
  for (const wx of [-2.4, 0.2, 2.1]) {
    for (const wz of [-1.05, 1.05]) {
      const wheel = new THREE.Mesh(cylGeo, new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 }));
      wheel.rotation.x = Math.PI / 2;
      wheel.scale.set(0.82, 0.32, 0.82);
      wheel.position.set(wx, 0.41, wz);
      truckGroup.add(wheel);
    }
  }
  truckGroup.visible = false;
  root.add(truckGroup);

  // Daylight storefront & side windows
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

  // Physical back-left STORAGE ROOM partition walls + open 3.4m doorway (z: 6.2..9.6)
  const storageWallMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.72 });
  addBox(root, storageWallMat, -12.4, 2.25, 6.05, 5.2, 4.5, 0.28);
  addBox(root, storageWallMat, -9.8, 2.25, 11.3, 0.28, 4.5, 3.4);
  const storDoorHeader = addBox(root, storageWallMat, -9.8, 3.65, 7.9, 0.28, 1.7, 3.4);
  storDoorHeader.receiveShadow = false;
  const storSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 0.68),
    new THREE.MeshBasicMaterial({ map: createSupplySignTexture('STORAGE ROOM') })
  );
  storSign.position.set(-9.62, 3.45, 7.9);
  storSign.rotation.y = Math.PI / 2;
  root.add(storSign);

  // Live visual crates stacked inside Storage Room based on fill ratio
  const storageCrateMeshes = [];
  const cratePalette = ['#d97706', '#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#ca8a04'];
  for (let i = 0; i < 6; i++) {
    const cm = addBox(
      root,
      new THREE.MeshStandardMaterial({ color: cratePalette[i], roughness: 0.65 }),
      -14.2,
      0.32 + (i % 2) * 0.64,
      7.4 + Math.floor(i / 2) * 1.45,
      0.78,
      0.62,
      0.86
    );
    storageCrateMeshes.push(cm);
  }

  // Connected Supply Stations (Quick Supply Pad + Storage Room Drop Pad)
  const supplyHitMeshes = [];
  const padPulseMats = [];
  const buildSupplyPad = (cfg, title) => {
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

    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.radius * 0.85, cfg.radius * 0.85, 1.6, 14),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.y = 0.8;
    hit.userData = { interactableType: 'supply_station', stationName: cfg.label };
    sg.add(hit);
    supplyHitMeshes.push(hit);
  };
  buildSupplyPad(QUICK_SUPPLY_PAD, '⚡ RELOAD SUPPLY');
  buildSupplyPad(SUPPLY_DOCK, '📦 STORAGE DROP');

  // Back-wall STAIRS -> FLOOR 1 MEZZANINE (y = 4.6)
  const stairGroup = new THREE.Group();
  const stairSteps = 12;
  const stairLen = STAIRS_ZONE.x2 - STAIRS_ZONE.x1;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 0.5) / stairSteps;
    addBox(
      stairGroup,
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#64748b' : '#475569', roughness: 0.6 }),
      STAIRS_ZONE.x1 + t * stairLen,
      t * ch - 0.14,
      (STAIRS_ZONE.z1 + STAIRS_ZONE.z2) * 0.5,
      stairLen / stairSteps + 0.04,
      0.28,
      STAIRS_ZONE.z2 - STAIRS_ZONE.z1
    );
  }
  root.add(stairGroup);

  const floor1Gate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.8),
    new THREE.MeshBasicMaterial({ map: createLockedBannerTexture('FLOOR 1', 10, 1400) })
  );
  floor1Gate.position.set(STAIRS_ZONE.x1 - 0.15, 1.3, (STAIRS_ZONE.z1 + STAIRS_ZONE.z2) * 0.5);
  floor1Gate.rotation.y = -Math.PI / 2;
  root.add(floor1Gate);
  const floor1Hit = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  floor1Hit.scale.set(1.2, 2.2, 1.9);
  floor1Hit.position.set(STAIRS_ZONE.x1 - 0.15, 1.2, (STAIRS_ZONE.z1 + STAIRS_ZONE.z2) * 0.5);
  floor1Hit.userData = { interactableType: 'unlock_upgrade', upgradeId: 'floor_1', minLevel: 10, cost: 1400 };
  root.add(floor1Hit);
  outdoorHitMeshes.push(floor1Hit);

  // Floor 1 Mezzanine slab & glass rail
  const floor1Group = new THREE.Group();
  addBox(floor1Group, new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 }), 0, ch + 0.08, 6.2, 28, 0.18, 9.0);
  addBox(floor1Group, glassMat, 0, ch + 0.72, 1.75, 28, 1.1, 0.08);
  addBox(floor1Group, new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 }), -4.5, ch + 0.9, 6.0, 3.0, 1.4, 1.4);
  addBox(floor1Group, new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.4 }), 4.5, ch + 0.9, 6.0, 3.0, 1.4, 1.4);
  floor1Group.visible = false;
  root.add(floor1Group);

  // Back-wall GLASS ELEVATOR -> FLOOR 2 GALLERY (y = 9.2)
  const elevGroup = new THREE.Group();
  elevGroup.position.set(ELEVATOR_ZONE.x, 0, ELEVATOR_ZONE.z);
  addBox(elevGroup, glassMat, 0, 4.9, 0, 2.2, 9.8, 2.0);
  addBox(elevGroup, poleMat, -1.1, 4.9, -1.0, 0.12, 9.8, 0.12);
  addBox(elevGroup, poleMat, 1.1, 4.9, -1.0, 0.12, 9.8, 0.12);
  const elevSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.76),
    new THREE.MeshBasicMaterial({ map: createLockedBannerTexture('FLOOR 2', 20, 2600) })
  );
  elevSign.position.set(0, 1.45, -1.06);
  elevSign.rotation.y = Math.PI;
  elevGroup.add(elevSign);
  const elevHit = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  elevHit.scale.set(2.4, 2.6, 2.4);
  elevHit.position.set(0, 1.3, 0);
  elevHit.userData = { interactableType: 'unlock_upgrade', upgradeId: 'floor_2', minLevel: 20, cost: 2600 };
  elevGroup.add(elevHit);
  outdoorHitMeshes.push(elevHit);
  root.add(elevGroup);

  const floor2Group = new THREE.Group();
  addBox(floor2Group, new THREE.MeshStandardMaterial({ color: '#dbeafe', roughness: 0.35 }), 0, ch * 2 + 0.08, 6.2, 28, 0.18, 9.0);
  addBox(floor2Group, glassMat, 0, ch * 2 + 0.72, 1.75, 28, 1.1, 0.08);
  addBox(floor2Group, new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.4 }), 0, ch * 2 + 0.9, 6.5, 4.2, 1.4, 1.6);
  floor2Group.visible = false;
  root.add(floor2Group);

  // Special Offers promo banner (visible after Level 27 upgrade)
  const promoBanner = createBubbleSprite('🏷️ SPECIAL OFFERS!', '#b91c1c', '#fde047', '#ffffff');
  promoBanner.position.set(-0.5, 3.1, -6.5);
  promoBanner.scale.set(3.2, 0.75, 1);
  promoBanner.visible = false;
  root.add(promoBanner);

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
    new THREE.MeshBasicMaterial({ map: checkoutSignCtrl.texture })
  );
  paySign.position.set(1.62, 0.54, 0);
  paySign.rotation.y = Math.PI / 2;
  checkoutGroup.add(paySign);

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
  const queueRings = CHECKOUT.queueSlots.map((slot, idx) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.48, 22), qMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(slot.x, 0.018, slot.z);
    ring.visible = idx < 4;
    root.add(ring);
    return ring;
  });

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

  // Indoor potted plants & seasonal exterior trees
  const potMat = new THREE.MeshStandardMaterial({ color: '#ebe7e0', roughness: 0.55 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#349936', roughness: 0.72 });
  treeMaterials.push(leafMat);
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

  for (const [tx, tz] of [[-18.5, -10.5], [-18.5, 4.0], [18.5, -6.0], [-16.0, -27.5], [14.0, -27.5]]) {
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
  let boxKey = '';

  return {
    root,
    checkoutHit,
    supplyHitMeshes,
    getOutdoorHitMeshes: () => [...outdoorHitMeshes, ...deliveryBoxHits],
    envRefs: { wetMaterials, streetLights, treeMaterials, buildingWindowMat },
    setStoreName(name) {
      storeSignCtrl.update(name);
      checkoutSignCtrl.update(name);
    },
    setOpenSign(isOpen) {
      openSignCtrl.update(!!isOpen);
    },
    setStorageFillRatio(ratio) {
      const clamped = Math.max(0, Math.min(1, ratio));
      const lit = Math.ceil(clamped * storageCrateMeshes.length);
      storageCrateMeshes.forEach((m, idx) => { m.visible = idx < lit; });
    },
    setFloorUnlocked(floorIdx, unlocked) {
      if (floorIdx === 1) {
        floor1Group.visible = !!unlocked;
        floor1Gate.visible = !unlocked;
        floor1Hit.visible = !unlocked;
      } else if (floorIdx === 2) {
        floor2Group.visible = !!unlocked;
        if (unlocked) {
          elevSign.material.map = createSupplySignTexture('ELEVATOR ↕');
          elevSign.material.needsUpdate = true;
          elevHit.userData = { interactableType: 'elevator' };
        } else {
          elevSign.material.map = createLockedBannerTexture('FLOOR 2', 20, 2600);
          elevSign.material.needsUpdate = true;
          elevHit.userData = { interactableType: 'unlock_upgrade', upgradeId: 'floor_2', minLevel: 20, cost: 2600 };
        }
      }
    },
    setQueueCapacity(cap) {
      queueRings.forEach((ring, idx) => { ring.visible = idx < cap; });
    },
    setSpecialOffersVisible(vis) {
      promoBanner.visible = !!vis;
    },
    setDeliveryBoxes(boxes) {
      const nextKey = boxes.map((b) => `${b.boxId}:${b.qty}`).join('|');
      if (nextKey === boxKey) return;
      boxKey = nextKey;
      while (deliveryBoxGroup.children.length > 0) {
        deliveryBoxGroup.remove(deliveryBoxGroup.children[0]);
      }
      deliveryBoxHits = [];
      boxes.slice(0, RECEIVING_BAY.dropSlots.length).forEach((b, idx) => {
        const slot = RECEIVING_BAY.dropSlots[idx];
        const mat = new THREE.MeshStandardMaterial({
          map: createDeliveryBoxTexture(`${b.productName} x${b.qty}`),
          roughness: 0.72,
        });
        const m = new THREE.Mesh(boxGeo, mat);
        m.scale.set(0.68, 0.56, 0.68);
        m.position.set(slot.x, 0.28, slot.z);
        m.userData = {
          interactableType: 'delivery_box',
          boxId: b.boxId,
          orderId: b.orderId,
          productName: b.productName,
          qty: b.qty,
        };
        deliveryBoxGroup.add(m);
        deliveryBoxHits.push(m);
      });
    },
    setTruckState(phase, progress = 0) {
      if (phase === 'hidden') {
        truckGroup.visible = false;
        return;
      }
      truckGroup.visible = true;
      if (phase === 'arriving') {
        truckGroup.position.x = 26 + (RECEIVING_BAY.x - 26) * Math.min(1, Math.max(0, progress));
      } else if (phase === 'parked') {
        truckGroup.position.x = RECEIVING_BAY.x;
      } else if (phase === 'leaving') {
        truckGroup.position.x = RECEIVING_BAY.x + (-28 - RECEIVING_BAY.x) * Math.min(1, Math.max(0, progress));
      }
    },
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
        m.position.set(0, 0, -1.2 + idx * 0.52);
        conveyorGroup.add(m);
      });
    },
    animateCheckoutScan() {
      scannerTimer = 0.48;
    },
    update(dt, anyNearDoor, animT = 0) {
      const targetDoor = anyNearDoor ? 1.45 : 0;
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
