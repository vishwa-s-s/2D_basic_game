import './styles.css';
import * as THREE from 'three';
import { RACK_ORDER } from './data/productCatalog.js';
import { buildStore } from './world/storeBuilder.js';
import { buildRack } from './world/rackBuilder.js';
import { createWeatherSystem } from './world/weatherSystem.js';
import { createFirstPersonRobot } from './entities/firstPersonRobot.js';
import { createRobotFleet } from './entities/robotFleet.js';
import { createPedestrianManager } from './entities/pedestrianManager.js';
import { createGameManager } from './game/gameManager.js';
import { createHudController } from './ui/hudController.js';
import { unlockAudio } from './audio/sfx.js';

const app = document.getElementById('app');

const canvas = document.createElement('canvas');
canvas.id = 'game-canvas';
app.appendChild(canvas);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#8fd0f7');
scene.fog = new THREE.Fog('#d8ecf8', 34, 88);

const hemi = new THREE.HemisphereLight('#ffffff', '#d8d0c4', 1.05);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#fff9ec', 0.95);
sun.position.set(-14, 24, -18);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -24;
sun.shadow.camera.right = 24;
sun.shadow.camera.top = 24;
sun.shadow.camera.bottom = -24;
scene.add(sun);

const store = buildStore();
scene.add(store.root);

const racksMap = {};
const slotPickables = [];
for (const rid of RACK_ORDER) {
  const rack = buildRack(rid);
  scene.add(rack.group);
  racksMap[rid] = rack;
  slotPickables.push(...rack.pickMeshes);
}

const weatherSystem = createWeatherSystem(scene, sun, hemi, store.envRefs);
const robotFleet = createRobotFleet(scene);
const pedestrianManager = createPedestrianManager(scene);

let gameManager = null;
let hud = null;

function applyGraphicsQuality(g) {
  const dprCap = g.quality === 'low' ? 1.0 : g.quality === 'high' ? 2.0 : 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  const useShadows = g.quality !== 'low' && !!g.shadows;
  renderer.shadowMap.enabled = useShadows;
  sun.castShadow = useShadows;
  renderer.setSize(window.innerWidth, window.innerHeight);
}

const playerRobot = createFirstPersonRobot(
  scene,
  canvas,
  () => [
    ...slotPickables,
    store.checkoutHit,
    ...store.supplyHitMeshes,
    ...store.getOutdoorHitMeshes(),
    ...(gameManager ? gameManager.getPickableCustomers() : []),
    ...(gameManager ? gameManager.getPickableSpills() : []),
  ],
  {
    onFirstInteract: () => unlockAudio(),
    onTargetChanged: (tgt) => {
      for (const r of Object.values(racksMap)) r.setTargetedSlot(null);
      if (tgt?.interactableType === 'product_slot' && racksMap[tgt.rackId]) {
        racksMap[tgt.rackId].setTargetedSlot(tgt.slotKey);
      }
    },
    onInteract: (tgt) => {
      if (gameManager) gameManager.performInteraction(tgt);
    },
    onTopPeekChanged: (active) => hud?.setTopPeekLabel(active),
    onZoomChanged: (active) => hud?.setZoomLabel(active),
  }
);
playerRobot.setUiBlocked(true);

gameManager = createGameManager(
  scene,
  store,
  racksMap,
  playerRobot,
  robotFleet,
  weatherSystem,
  pedestrianManager,
  {
    onHudUpdate: (st) => hud?.update(st),
    onToast: (msg) => hud?.showToast(msg),
    onGraphicsChanged: (g) => applyGraphicsQuality(g),
  }
);

hud = createHudController(app, {
  getProductStock: (name) => gameManager.getLiveStockSummary(name),
  getRackSummary: (rid) => gameManager.getRackSummary(rid),
  getStorageOverview: () => gameManager.getStorageOverview(),
  onLocateProduct: (prod) => gameManager.locateProduct(prod),
  onFocusObjective: (obj) => gameManager.focusObjective(obj),
  onRefillSlot: (rid, skey) => gameManager.refillSlotFromUi(rid, skey),
  onPlaceOrder: (items) => gameManager.placeWholesaleOrder(items),
  onEmergencyGrant: () => gameManager.claimEmergencyGrant(),
  onUnlockRack: (rid) => gameManager.unlockRack(rid),
  onBuyUpgrade: (uid) => gameManager.purchaseUpgrade(uid),
  onHireStaff: (sid) => gameManager.hireOrUpgradeStaff(sid),
  onUpdateStoreSettings: (p) => gameManager.updateStoreSettings(p),
  onUpdateGraphics: (p) => gameManager.updateGraphicsSettings(p),
  onToggleOpenSign: () => gameManager.toggleOpenSign(),
  onSaveNow: () => gameManager.saveNow('manualButton'),
  onContinueGame: () => gameManager.continueGame(),
  onStartNewGame: () => gameManager.startNewGame(),
  onDrawerStateChanged: (open) => playerRobot.setUiBlocked(open),
  onJoystick: (x, y) => playerRobot.setJoystick(x, y),
  onTurnHold: (dir) => playerRobot.setTurnHold(dir),
  onActionClick: () => {
    unlockAudio();
    gameManager.performInteraction(playerRobot.getTarget());
  },
  onToggleZoom: () => playerRobot.toggleZoom(),
  onTogglePeek: () => playerRobot.toggleTopPeek(),
  onTogglePause: () => gameManager.togglePause(),
});

hud.configureStartup(gameManager.getHasSave(), gameManager.getStartupSummary());

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  playerRobot.resize();
});

let lastTs = 0;
let animT = 0;
function animate(ts) {
  requestAnimationFrame(animate);
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  animT += dt;

  playerRobot.update(dt);
  for (const r of Object.values(racksMap)) r.update(dt, animT);
  gameManager.update(dt);

  renderer.render(scene, playerRobot.getCamera());
}
requestAnimationFrame(animate);
