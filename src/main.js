import './styles.css';
import * as THREE from 'three';
import { RACK_ORDER } from './data/productCatalog.js';
import { buildStore } from './world/storeBuilder.js';
import { buildRack } from './world/rackBuilder.js';
import { createFirstPersonRobot } from './entities/firstPersonRobot.js';
import { createCleaningRobot } from './entities/cleaningRobot.js';
import { createStockerRobot } from './entities/stockerRobot.js';
import { createAutoBillerRobot } from './entities/autoBillerRobot.js';
import { createGameManager } from './game/gameManager.js';
import { createHudController } from './ui/hudController.js';
import { unlockAudio } from './audio/sfx.js';

const app = document.getElementById('app');

const canvas = document.createElement('canvas');
canvas.id = 'game-canvas';
app.appendChild(canvas);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a6d8f8');
scene.fog = new THREE.Fog('#e8f1f8', 30, 68);

// Realistic bright supermarket interior + daylight exterior lighting
const hemi = new THREE.HemisphereLight('#ffffff', '#d8d0c4', 1.05);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#fff8eb', 0.9);
sun.position.set(-14, 24, -18);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -20;
sun.shadow.camera.right = 20;
sun.shadow.camera.top = 20;
sun.shadow.camera.bottom = -20;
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

const cleaningRobot = createCleaningRobot(scene);
const stockerRobot = createStockerRobot(scene);
const autoBillerRobot = createAutoBillerRobot(scene);

let gameManager = null;
let hud = null;

const playerRobot = createFirstPersonRobot(
  scene,
  canvas,
  () => [
    ...slotPickables,
    store.checkoutHit,
    ...store.supplyHitMeshes,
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
  }
);

gameManager = createGameManager(
  scene,
  store,
  racksMap,
  playerRobot,
  cleaningRobot,
  stockerRobot,
  autoBillerRobot,
  {
    onHudUpdate: (st) => hud.update(st),
    onToast: (msg) => hud.showToast(msg),
  }
);

hud = createHudController(app, {
  getProductStock: (name) => gameManager.getLiveStockSummary(name),
  onLocateProduct: (prod) => gameManager.locateProduct(prod),
  onFocusObjective: (obj) => gameManager.focusObjective(obj),
  onJoystick: (x, y) => playerRobot.setJoystick(x, y),
  onTurnHold: (dir) => playerRobot.setTurnHold(dir),
  onActionClick: () => {
    unlockAudio();
    gameManager.performInteraction(playerRobot.getTarget());
  },
  onTogglePeek: () => playerRobot.toggleTopPeek(),
  onTogglePause: () => gameManager.togglePause(),
  onToggleSpeed: () => gameManager.toggleSpeed(),
  onStartNextLevel: () => gameManager.startNextLevel(),
  onReplayLevel: () => gameManager.replayLevel(),
});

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
