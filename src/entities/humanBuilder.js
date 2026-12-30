import * as THREE from 'three';
import { createHumanFaceTexture } from '../world/textures.js';

// Shared low-overhead geometries optimized for mobile WebGL
const geoHead = new THREE.SphereGeometry(0.165, 16, 14);
const geoNose = new THREE.ConeGeometry(0.025, 0.055, 6);
const geoEar = new THREE.SphereGeometry(0.032, 8, 6);
const geoNeck = new THREE.CylinderGeometry(0.055, 0.068, 0.12, 10);
const geoTorso = new THREE.CylinderGeometry(0.20, 0.175, 0.56, 12);
const geoLimb = new THREE.CylinderGeometry(0.055, 0.048, 0.34, 10);
const geoFore = new THREE.CylinderGeometry(0.046, 0.038, 0.30, 8);
const geoHand = new THREE.SphereGeometry(0.045, 8, 6);
const geoShoe = new THREE.BoxGeometry(0.11, 0.08, 0.21);
const geoHair = new THREE.SphereGeometry(0.172, 14, 10);
const geoBox = new THREE.BoxGeometry(1, 1, 1);

export const HUMAN_PERSONAS = [
  { skin: '#f2c29e', eye: '#3b2416', hair: '#1e1b18', style: 'short', body: 'average', age: 'adult', shirt: '#dc2626', pants: '#1e293b', beard: false, glasses: false },
  { skin: '#e3ab82', eye: '#2b1b12', hair: '#3b2314', style: 'ponytail', body: 'slim', age: 'young', shirt: '#059669', pants: '#334155', beard: false, glasses: false },
  { skin: '#c9885b', eye: '#1c120d', hair: '#111827', style: 'classic', body: 'broad', age: 'adult', shirt: '#0284c7', pants: '#1f2937', beard: true, glasses: true },
  { skin: '#f5d2b8', eye: '#4a5d23', hair: '#7c4d25', style: 'bob', body: 'slim', age: 'young', shirt: '#d97706', pants: '#1e3a8a', beard: false, glasses: false },
  { skin: '#a86e46', eye: '#1a110b', hair: '#1c1917', style: 'curly', body: 'tall', age: 'adult', shirt: '#7c3aed', pants: '#374151', beard: true, glasses: false },
  { skin: '#ddb08e', eye: '#332218', hair: '#9ca3af', style: 'bun', body: 'elder', age: 'senior', shirt: '#0f766e', pants: '#4b5563', beard: false, glasses: true },
  { skin: '#e8b996', eye: '#3a2b20', hair: '#2d1c12', style: 'short', body: 'tall', age: 'adult', shirt: '#2563eb', pants: '#1e293b', beard: false, glasses: true },
  { skin: '#b97e54', eye: '#1f1612', hair: '#18181b', style: 'scarf', body: 'average', age: 'adult', shirt: '#be185d', pants: '#334155', beard: false, glasses: false },
  { skin: '#f1c7a6', eye: '#365314', hair: '#9ca3af', style: 'short', body: 'elder', age: 'senior', shirt: '#475569', pants: '#1e293b', beard: true, glasses: true },
  { skin: '#cf9369', eye: '#2b1b12', hair: '#4a2e19', style: 'curly', body: 'slim', age: 'young', shirt: '#ea580c', pants: '#1e3a8a', beard: false, glasses: false },
  { skin: '#8d5837', eye: '#111827', hair: '#111827', style: 'classic', body: 'broad', age: 'adult', shirt: '#16a34a', pants: '#1f2937', beard: false, glasses: false },
  { skin: '#eab996', eye: '#4338ca', hair: '#5c3317', style: 'ponytail', body: 'average', age: 'young', shirt: '#e11d48', pants: '#334155', beard: false, glasses: false },
];

const BODY_SCALES = {
  slim: { height: 0.98, torsoW: 0.88, torsoD: 0.88 },
  average: { height: 1.0, torsoW: 1.0, torsoD: 1.0 },
  broad: { height: 1.02, torsoW: 1.18, torsoD: 1.14 },
  tall: { height: 1.07, torsoW: 0.96, torsoD: 0.94 },
  elder: { height: 0.93, torsoW: 1.02, torsoD: 1.04 },
};

export function buildRealisticHuman(personaInput = {}, overrides = {}) {
  const persona = { ...personaInput, ...overrides };
  const bs = BODY_SCALES[persona.body || 'average'] || BODY_SCALES.average;
  const skin = persona.skin || '#e3ab82';
  const hairCol = persona.hair || '#1e1b18';
  const shirtCol = persona.shirt || '#2563eb';
  const pantsCol = persona.pants || '#1e293b';

  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.78 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.68 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsCol, roughness: 0.76 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 });

  let currentExpr = overrides.expression || 'happy';
  const makeFaceMat = (expr) =>
    new THREE.MeshStandardMaterial({
      map: createHumanFaceTexture({
        skin,
        eyeColor: persona.eye || '#3b2416',
        hairColor: hairCol,
        expression: expr,
        ageGroup: persona.age || 'adult',
        hasBeard: !!persona.beard,
        hasGlasses: !!persona.glasses,
      }),
      roughness: 0.58,
    });
  let headFaceMat = makeFaceMat(currentExpr);

  const root = new THREE.Group();
  root.scale.setScalar(bs.height);

  // Legs with hip & knee pivots
  const buildLeg = (sideX) => {
    const hip = new THREE.Group();
    hip.position.set(sideX, 0.76, 0);
    const thigh = new THREE.Mesh(geoLimb, pantsMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.34;
    hip.add(knee);
    const shin = new THREE.Mesh(geoFore, pantsMat);
    shin.position.y = -0.16;
    shin.castShadow = true;
    knee.add(shin);

    const shoe = new THREE.Mesh(geoShoe, shoeMat);
    shoe.position.set(0, -0.35, 0.05);
    shoe.castShadow = true;
    knee.add(shoe);

    root.add(hip);
    return { hip, knee };
  };
  const legL = buildLeg(-0.105);
  const legR = buildLeg(0.105);

  // Torso pivot
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.76, 0);
  root.add(torsoPivot);

  const torso = new THREE.Mesh(geoTorso, shirtMat);
  torso.position.y = 0.28;
  torso.scale.set(bs.torsoW, 1, bs.torsoD);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Optional uniform apron (used by Human Biller!)
  if (overrides.apronColor) {
    const apron = new THREE.Mesh(geoBox, new THREE.MeshStandardMaterial({ color: overrides.apronColor, roughness: 0.6 }));
    apron.scale.set(0.32 * bs.torsoW, 0.56, 0.05);
    apron.position.set(0, 0.14, 0.145 * bs.torsoD);
    torsoPivot.add(apron);
  }

  // Collar / neck
  const neck = new THREE.Mesh(geoNeck, skinMat);
  neck.position.set(0, 0.59, 0);
  torsoPivot.add(neck);

  // Arms with shoulder & elbow pivots
  const buildArm = (sideX) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideX * bs.torsoW, 0.50, 0);
    const upper = new THREE.Mesh(geoLimb, shirtMat);
    upper.scale.set(0.82, 0.88, 0.82);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);
    const fore = new THREE.Mesh(geoFore, skinMat);
    fore.scale.set(0.85, 0.86, 0.85);
    fore.position.y = -0.13;
    elbow.add(fore);

    const hand = new THREE.Mesh(geoHand, skinMat);
    hand.position.y = -0.27;
    elbow.add(hand);

    torsoPivot.add(shoulder);
    return { shoulder, elbow, hand };
  };
  const armL = buildArm(-0.24);
  const armR = buildArm(0.24);

  // Articulated Head with rotated UV mapping (u=0.5 faces +Z!), sculpted nose, ears & hairstyle
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.66, 0);
  torsoPivot.add(headPivot);

  const headMesh = new THREE.Mesh(geoHead, headFaceMat);
  headMesh.position.y = 0.15;
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.scale.set(0.95, 1.08, 0.94);
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Sculpted 3D nose & ears for close-up realism
  const nose = new THREE.Mesh(geoNose, skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.135, 0.158);
  headPivot.add(nose);

  const earL = new THREE.Mesh(geoEar, skinMat);
  earL.scale.set(0.65, 1.15, 0.9);
  earL.position.set(-0.158, 0.145, 0);
  headPivot.add(earL);
  const earR = earL.clone();
  earR.position.x = 0.158;
  headPivot.add(earR);

  // 7 distinct 3D Hairstyles
  const style = persona.style || 'short';
  const hairCap = new THREE.Mesh(geoHair, hairMat);
  hairCap.position.set(0, 0.21, -0.028);
  hairCap.scale.set(1.0, 0.72, 1.02);
  headPivot.add(hairCap);

  if (style === 'ponytail') {
    const tail = new THREE.Mesh(geoLimb, hairMat);
    tail.position.set(0, 0.10, -0.175);
    tail.scale.set(0.9, 0.75, 0.9);
    tail.rotation.x = 0.35;
    headPivot.add(tail);
  } else if (style === 'bun') {
    const bun = new THREE.Mesh(geoEar, hairMat);
    bun.position.set(0, 0.22, -0.17);
    bun.scale.setScalar(2.4);
    headPivot.add(bun);
  } else if (style === 'bob') {
    const sides = new THREE.Mesh(geoBox, hairMat);
    sides.scale.set(0.35, 0.22, 0.26);
    sides.position.set(0, 0.10, -0.05);
    headPivot.add(sides);
  } else if (style === 'curly') {
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(geoEar, hairMat);
      const a = (i / 6) * Math.PI * 2;
      puff.position.set(Math.sin(a) * 0.13, 0.28, -0.02 + Math.cos(a) * 0.11);
      puff.scale.setScalar(2.0);
      headPivot.add(puff);
    }
  } else if (style === 'scarf') {
    const scarfMat = new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.7 });
    const wrap = new THREE.Mesh(geoHair, scarfMat);
    wrap.position.set(0, 0.19, -0.015);
    wrap.scale.set(1.06, 0.88, 1.06);
    headPivot.add(wrap);
    const drape = new THREE.Mesh(geoBox, scarfMat);
    drape.scale.set(0.28, 0.26, 0.10);
    drape.position.set(0, 0.01, -0.13);
    headPivot.add(drape);
  }

  // Optional VIP subtle gold lapel pin badge
  if (overrides.isVip) {
    const pin = new THREE.Mesh(
      geoEar,
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    pin.scale.setScalar(0.95);
    pin.position.set(0.11, 0.42, 0.17 * bs.torsoD);
    torsoPivot.add(pin);
  }

  // Optional carried paper bag shown after checkout
  const paperBag = new THREE.Group();
  const bagMesh = new THREE.Mesh(geoBox, new THREE.MeshStandardMaterial({ color: '#d6a870', roughness: 0.82 }));
  bagMesh.scale.set(0.24, 0.30, 0.16);
  paperBag.add(bagMesh);
  paperBag.position.set(0, -0.34, 0.05);
  paperBag.visible = false;
  armL.elbow.add(paperBag);

  let walkPhase = Math.random() * 6.28;

  return {
    root,
    headPivot,
    torsoPivot,
    armL,
    armR,
    setExpression(expr) {
      if (expr === currentExpr) return;
      currentExpr = expr;
      headFaceMat = makeFaceMat(expr);
      headMesh.material = headFaceMat;
    },
    setCarryingBag(show) {
      paperBag.visible = !!show;
    },
    animate(dt, state = 'idle', animT = 0, speed = 2.2) {
      if (state === 'walk' || state === 'pushCart' || state === 'carryBag') {
        walkPhase += dt * (speed * 3.5);
        const swing = Math.sin(walkPhase);
        legL.hip.rotation.x = swing * 0.48;
        legR.hip.rotation.x = -swing * 0.48;
        legL.knee.rotation.x = Math.max(0, -swing) * 0.42;
        legR.knee.rotation.x = Math.max(0, swing) * 0.42;
        torsoPivot.position.y = 0.76 + Math.abs(swing) * 0.018;

        if (state === 'pushCart') {
          armL.shoulder.rotation.x = -1.05;
          armR.shoulder.rotation.x = -1.05;
          armL.elbow.rotation.x = -0.35;
          armR.elbow.rotation.x = -0.35;
        } else if (state === 'carryBag') {
          armL.shoulder.rotation.x = -0.35;
          armL.elbow.rotation.x = -0.4;
          armR.shoulder.rotation.x = swing * 0.34;
          armR.elbow.rotation.x = -0.15;
        } else {
          armL.shoulder.rotation.x = -swing * 0.36;
          armR.shoulder.rotation.x = swing * 0.36;
          armL.elbow.rotation.x = -0.2;
          armR.elbow.rotation.x = -0.2;
        }
        torsoPivot.rotation.x = 0.03;
      } else {
        legL.hip.rotation.x *= 0.82;
        legR.hip.rotation.x *= 0.82;
        legL.knee.rotation.x *= 0.82;
        legR.knee.rotation.x *= 0.82;
        torsoPivot.position.y = 0.76 + Math.sin(animT * 2.2) * 0.008;

        if (state === 'reachPick') {
          armR.shoulder.rotation.x = -1.45 + Math.sin(animT * 7.5) * 0.16;
          armR.elbow.rotation.x = -0.25;
          armL.shoulder.rotation.x = -0.3;
          torsoPivot.rotation.x = 0.12;
        } else if (state === 'waveHelp') {
          armR.shoulder.rotation.x = -2.25 + Math.sin(animT * 5.2) * 0.25;
          armR.elbow.rotation.x = -0.35;
          armL.shoulder.rotation.x = -0.2;
          torsoPivot.rotation.x = 0;
        } else if (state === 'celebrate') {
          armL.shoulder.rotation.x = -2.3 + Math.sin(animT * 8) * 0.15;
          armR.shoulder.rotation.x = -2.3 - Math.sin(animT * 8) * 0.15;
          torsoPivot.rotation.x = -0.05;
        } else if (state === 'cashierScan') {
          armR.shoulder.rotation.x = -1.1 + Math.sin(animT * 6.5) * 0.22;
          armL.shoulder.rotation.x = -0.9 - Math.sin(animT * 6.5) * 0.18;
          armR.elbow.rotation.x = -0.45;
          armL.elbow.rotation.x = -0.4;
          torsoPivot.rotation.x = 0.04;
        } else {
          armL.shoulder.rotation.x *= 0.85;
          armR.shoulder.rotation.x *= 0.85;
          armL.elbow.rotation.x = -0.15;
          armR.elbow.rotation.x = -0.15;
          torsoPivot.rotation.x = 0;
        }
      }
    },
  };
}
