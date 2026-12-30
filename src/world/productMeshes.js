import * as THREE from 'three';
import { createWatermelonTexture } from './textures.js';

const geos = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 10, 8),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cone: new THREE.CylinderGeometry(0.08, 0.5, 1, 8),
  capsule: new THREE.CapsuleGeometry(0.32, 0.7, 4, 8),
};

const matCache = new Map();
let watermelonMat = null;

function getMat(color, roughness = 0.56, metalness = 0.04) {
  const key = `${color}_${roughness}_${metalness}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  matCache.set(key, m);
  return m;
}

function getWmMat() {
  if (!watermelonMat) {
    watermelonMat = new THREE.MeshStandardMaterial({ map: createWatermelonTexture(), roughness: 0.45 });
  }
  return watermelonMat;
}

function addPart(parent, geo, mat, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildSingleUnit(product, unitW, slotD, maxH) {
  const unit = new THREE.Group();
  const mat1 = getMat(product.c1, 0.5);
  const mat2 = getMat(product.c2, 0.55);
  const st = product.shapeType;
  const cd = Math.min(slotD * 0.78, 0.62);

  if (st.startsWith('produce_') || st.startsWith('fruit_')) {
    const moundY = 0.11;
    if (st === 'fruit_watermelon') {
      addPart(unit, geos.sphere, getWmMat(), 0, moundY + 0.10, 0, Math.min(unitW * 0.9, 0.28), 0.22, 0.24, 0, 0.3, 0.1);
    } else if (st === 'fruit_pineapple' || st === 'fruit_dragon') {
      addPart(unit, geos.sphere, mat1, 0, moundY + 0.10, 0, 0.16, 0.20, 0.16);
      addPart(unit, geos.cone, mat2, 0, moundY + 0.24, 0, 0.12, 0.12, 0.12);
    } else if (st === 'fruit_banana') {
      for (let b = 0; b < 3; b++) {
        addPart(unit, geos.capsule, mat1, (b - 1) * 0.045, moundY + 0.08, 0, 0.075, 0.18, 0.075, 0.3, 0, -0.45 + b * 0.35);
      }
    } else if (st === 'fruit_grapes') {
      for (let g = 0; g < 5; g++) {
        addPart(unit, geos.sphere, mat1, Math.sin(g * 1.4) * 0.06, moundY + 0.05 + (g % 2) * 0.06, Math.cos(g * 1.5) * 0.06, 0.082, 0.082, 0.082);
      }
    } else if (st === 'produce_taper' || st === 'produce_gourd' || st === 'produce_bottle_gourd' || st === 'produce_bumpy_gourd' || st === 'produce_pod' || st === 'produce_pod_thin' || st === 'produce_chilli') {
      const th = st.includes('thin') || st === 'produce_chilli' ? 0.048 : 0.075;
      addPart(unit, geos.capsule, mat1, -0.04, moundY + 0.05, -0.04, th, 0.20, th, 1.4, 0.3, 0);
      addPart(unit, geos.capsule, mat1, 0.05, moundY + 0.05, 0.05, th, 0.18, th, 1.4, -0.4, 0);
      addPart(unit, geos.capsule, mat1, 0, moundY + 0.10, 0, th, 0.19, th, 1.4, 0.1, 0);
    } else if (st === 'produce_leaf_ball' || st === 'produce_floret') {
      addPart(unit, geos.sphere, mat1, 0, moundY + 0.08, 0, 0.16, 0.145, 0.16);
      addPart(unit, geos.sphere, mat2, 0, moundY + 0.15, 0, 0.09, 0.07, 0.09);
    } else if (st === 'produce_leaf_bunch') {
      addPart(unit, geos.cone, mat1, 0, moundY + 0.08, 0, 0.16, 0.17, 0.16, 0, 0, Math.PI);
    } else if (st === 'produce_brinjal') {
      addPart(unit, geos.sphere, mat1, 0, moundY + 0.07, 0, 0.12, 0.16, 0.12, 0.18, 0, 0.12);
      addPart(unit, geos.cone, mat2, 0, moundY + 0.15, 0, 0.06, 0.04, 0.06);
    } else {
      for (let k = 0; k < 3; k++) {
        addPart(unit, geos.sphere, k === 1 && st === 'produce_capsicum' ? mat2 : mat1, (k - 1) * 0.07, moundY + (k === 1 ? 0.12 : 0.06), (k % 2 - 0.5) * 0.09, 0.115, 0.105, 0.115);
      }
    }
    return unit;
  }

  if (st === 'snack_bag' || st === 'snack_box' || st === 'snack_sleeve' || st === 'snack_bar') {
    const h = Math.min(maxH * 0.80, st === 'snack_sleeve' ? 0.22 : st === 'snack_bar' ? 0.24 : 0.34);
    for (const zOff of [-cd * 0.22, cd * 0.22]) {
      addPart(unit, geos.box, mat1, 0, h * 0.5, zOff, unitW * 0.80, h, st === 'snack_bar' ? 0.07 : 0.14);
      addPart(unit, geos.box, mat2, 0, h * 0.56, zOff + (st === 'snack_bar' ? 0.04 : 0.076), unitW * 0.60, h * 0.34, 0.014);
    }
    return unit;
  }

  if (st === 'drink_bottle' || st === 'drink_bottle_wide') {
    const h = Math.min(maxH * 0.84, 0.34);
    const bw = Math.min(unitW * 0.55, st === 'drink_bottle_wide' ? 0.15 : 0.125);
    const capMat = getMat('#f8fafc', 0.35);
    for (const zOff of [-cd * 0.22, cd * 0.22]) {
      addPart(unit, geos.cyl, mat1, 0, h * 0.38, zOff, bw, h * 0.74, bw);
      addPart(unit, geos.cyl, mat2, 0, h * 0.42, zOff, bw + 0.008, h * 0.26, bw + 0.008);
      addPart(unit, geos.cyl, capMat, 0, h * 0.86, zOff, bw * 0.52, h * 0.12, bw * 0.52);
    }
    return unit;
  }

  if (st === 'drink_carton') {
    const h = Math.min(maxH * 0.80, 0.32);
    for (const zOff of [-cd * 0.22, cd * 0.22]) {
      addPart(unit, geos.box, mat1, 0, h * 0.42, zOff, unitW * 0.70, h * 0.84, 0.15);
      addPart(unit, geos.cone, mat2, 0, h * 0.92, zOff, unitW * 0.64, h * 0.20, 0.14);
    }
    return unit;
  }

  if (st === 'kitchen_sack') {
    const h = Math.min(maxH * 0.84, 0.34);
    addPart(unit, geos.sphere, mat1, 0, h * 0.46, 0, unitW * 0.84, h * 0.92, cd * 0.80);
    addPart(unit, geos.box, mat2, 0, h * 0.50, cd * 0.36, unitW * 0.54, h * 0.36, 0.03);
    return unit;
  }

  if (st === 'kitchen_oil_jug') {
    const h = Math.min(maxH * 0.84, 0.34);
    const capMat = getMat('#ea580c', 0.35);
    addPart(unit, geos.box, mat1, 0, h * 0.44, 0, Math.min(unitW * 0.75, 0.22), h * 0.84, cd * 0.62);
    addPart(unit, geos.box, mat2, 0, h * 0.46, cd * 0.32, Math.min(unitW * 0.58, 0.16), h * 0.36, 0.02);
    addPart(unit, geos.cyl, capMat, -0.02, h * 0.92, 0, 0.08, h * 0.12, 0.08);
    return unit;
  }

  if (st === 'kitchen_ghee_tin') {
    const h = Math.min(maxH * 0.80, 0.30);
    const goldMat = getMat('#facc15', 0.28, 0.48);
    const diam = Math.min(unitW * 0.78, 0.22);
    addPart(unit, geos.cyl, goldMat, 0, h * 0.46, 0, diam, h * 0.88, diam);
    addPart(unit, geos.cyl, mat2, 0, h * 0.46, 0, diam + 0.008, h * 0.36, diam + 0.008);
    return unit;
  }

  // Jars (spice / nuts)
  const h = Math.min(maxH * 0.74, 0.28);
  const lidMat = getMat('#dc2626', 0.35);
  for (const zOff of [-cd * 0.20, cd * 0.20]) {
    addPart(unit, geos.cyl, mat1, 0, h * 0.42, zOff, 0.135, h * 0.82, 0.135);
    addPart(unit, geos.box, mat2, 0, h * 0.42, zOff + 0.07, 0.10, h * 0.36, 0.015);
    addPart(unit, geos.cyl, lidMat, 0, h * 0.90, zOff, 0.125, h * 0.16, 0.125);
  }
  return unit;
}

/**
 * Builds a stockable shelf slot with 4 discrete visible product clusters so
 * taking an item visibly removes it from the 3D shelf, and refilling pops it back!
 */
export function buildStockableProductSlot(product, slotW, slotD, maxH) {
  const group = new THREE.Group();
  const isProduce = product.shapeType.startsWith('produce_') || product.shapeType.startsWith('fruit_');

  if (isProduce) {
    const woodMat = getMat('#c99559', 0.78);
    addPart(group, geos.box, woodMat, 0, 0.055, 0, slotW * 0.92, 0.11, slotD * 0.84);
  }

  const unitGroups = [];
  const count = 4;
  const usable = slotW * 0.86;
  const stepX = usable / count;

  for (let i = 0; i < count; i++) {
    const u = buildSingleUnit(product, stepX, slotD, maxH);
    u.position.set(-usable * 0.5 + (i + 0.5) * stepX, 0, 0);
    group.add(u);
    unitGroups.push(u);
  }

  return { group, unitGroups };
}
