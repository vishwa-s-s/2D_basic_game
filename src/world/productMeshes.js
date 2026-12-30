import * as THREE from 'three';
import { createPackageLabelTexture, createWatermelonTexture } from './textures.js';

const geos = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 10, 8),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cone: new THREE.CylinderGeometry(0.08, 0.5, 1, 8),
  capsule: new THREE.CapsuleGeometry(0.32, 0.7, 4, 8),
};

const matCache = new Map();
const labelMatCache = new Map();
let watermelonMat = null;

function getMat(color, roughness = 0.56, metalness = 0.04) {
  const key = `${color}_${roughness}_${metalness}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  matCache.set(key, m);
  return m;
}

function getLabelMat(product) {
  const key = `${product.name}|${product.c1}|${product.c2}`;
  if (labelMatCache.has(key)) return labelMatCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    map: createPackageLabelTexture(product),
    roughness: 0.42,
    metalness: 0.05,
  });
  labelMatCache.set(key, m);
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
  const mat1 = getMat(product.c1, 0.46);
  const mat2 = getMat(product.c2, 0.52);
  const lblMat = getLabelMat(product);
  const st = product.shapeType;
  const cd = Math.min(slotD * 0.72, 0.54);

  if (st.startsWith('produce_') || st.startsWith('fruit_')) {
    const moundY = 0.11;
    if (st === 'fruit_watermelon') {
      addPart(unit, geos.sphere, getWmMat(), 0, moundY + 0.10, 0, Math.min(unitW * 0.92, 0.28), 0.22, 0.24, 0, 0.3, 0.1);
    } else if (st === 'fruit_pineapple' || st === 'fruit_dragon') {
      addPart(unit, geos.sphere, mat1, 0, moundY + 0.10, 0, 0.15, 0.19, 0.15);
      addPart(unit, geos.cone, mat2, 0, moundY + 0.23, 0, 0.11, 0.11, 0.11);
    } else if (st === 'fruit_banana') {
      for (let b = 0; b < 3; b++) {
        addPart(unit, geos.capsule, mat1, (b - 1) * 0.04, moundY + 0.08, 0, 0.068, 0.16, 0.068, 0.3, 0, -0.45 + b * 0.35);
      }
    } else if (st === 'fruit_grapes') {
      for (let g = 0; g < 5; g++) {
        addPart(unit, geos.sphere, mat1, Math.sin(g * 1.4) * 0.055, moundY + 0.05 + (g % 2) * 0.055, Math.cos(g * 1.5) * 0.055, 0.075, 0.075, 0.075);
      }
    } else if (st === 'produce_taper' || st === 'produce_gourd' || st === 'produce_bottle_gourd' || st === 'produce_bumpy_gourd' || st === 'produce_pod' || st === 'produce_pod_thin' || st === 'produce_chilli') {
      const th = st.includes('thin') || st === 'produce_chilli' ? 0.045 : 0.07;
      addPart(unit, geos.capsule, mat1, -0.035, moundY + 0.05, -0.03, th, 0.18, th, 1.4, 0.3, 0);
      addPart(unit, geos.capsule, mat1, 0.04, moundY + 0.05, 0.04, th, 0.16, th, 1.4, -0.4, 0);
      addPart(unit, geos.capsule, mat1, 0, moundY + 0.09, 0, th, 0.17, th, 1.4, 0.1, 0);
    } else if (st === 'produce_leaf_ball' || st === 'produce_floret') {
      addPart(unit, geos.sphere, mat1, 0, moundY + 0.08, 0, 0.15, 0.135, 0.15);
      addPart(unit, geos.sphere, mat2, 0, moundY + 0.14, 0, 0.085, 0.065, 0.085);
    } else if (st === 'produce_leaf_bunch') {
      addPart(unit, geos.cone, mat1, 0, moundY + 0.08, 0, 0.15, 0.16, 0.15, 0, 0, Math.PI);
    } else if (st === 'produce_brinjal') {
      addPart(unit, geos.sphere, mat1, 0, moundY + 0.07, 0, 0.115, 0.15, 0.115, 0.18, 0, 0.12);
      addPart(unit, geos.cone, mat2, 0, moundY + 0.14, 0, 0.055, 0.04, 0.055);
    } else {
      for (let k = 0; k < 3; k++) {
        addPart(unit, geos.sphere, k === 1 && st === 'produce_capsicum' ? mat2 : mat1, (k - 1) * 0.058, moundY + (k === 1 ? 0.11 : 0.055), (k % 2 - 0.5) * 0.07, 0.105, 0.095, 0.105);
      }
    }
    return unit;
  }

  if (st === 'snack_bag' || st === 'snack_box' || st === 'snack_sleeve' || st === 'snack_bar') {
    const h = Math.min(maxH * 0.78, st === 'snack_sleeve' ? 0.22 : st === 'snack_bar' ? 0.24 : 0.34);
    const pw = Math.min(unitW * 0.88, 0.28);
    const pd = st === 'snack_bar' ? 0.07 : 0.14;
    addPart(unit, geos.box, mat1, 0, h * 0.5, 0, pw, h, pd);
    addPart(unit, geos.box, lblMat, 0, h * 0.55, pd * 0.5 + 0.008, pw * 0.88, h * 0.44, 0.014);
    return unit;
  }

  if (st === 'drink_bottle' || st === 'drink_bottle_wide') {
    const h = Math.min(maxH * 0.84, 0.34);
    const bw = Math.min(unitW * 0.65, st === 'drink_bottle_wide' ? 0.145 : 0.12);
    const capMat = getMat('#f8fafc', 0.35);
    addPart(unit, geos.cyl, mat1, 0, h * 0.38, 0, bw, h * 0.74, bw);
    addPart(unit, geos.cyl, lblMat, 0, h * 0.42, 0, bw + 0.009, h * 0.30, bw + 0.009);
    addPart(unit, geos.cyl, capMat, 0, h * 0.86, 0, bw * 0.52, h * 0.12, bw * 0.52);
    return unit;
  }

  if (st === 'drink_carton') {
    const h = Math.min(maxH * 0.80, 0.32);
    const cw = Math.min(unitW * 0.82, 0.19);
    addPart(unit, geos.box, mat1, 0, h * 0.42, 0, cw, h * 0.84, 0.15);
    addPart(unit, geos.box, lblMat, 0, h * 0.46, 0.082, cw * 0.88, h * 0.40, 0.012);
    addPart(unit, geos.cone, mat2, 0, h * 0.92, 0, cw * 0.90, h * 0.20, 0.14);
    return unit;
  }

  if (st === 'kitchen_sack') {
    const h = Math.min(maxH * 0.84, 0.34);
    const sw = Math.min(unitW * 0.90, 0.28);
    addPart(unit, geos.sphere, mat1, 0, h * 0.46, 0, sw, h * 0.92, cd * 0.62);
    addPart(unit, geos.box, lblMat, 0, h * 0.50, cd * 0.28, sw * 0.72, h * 0.38, 0.024);
    return unit;
  }

  if (st === 'kitchen_oil_jug') {
    const h = Math.min(maxH * 0.84, 0.34);
    const capMat = getMat('#ea580c', 0.35);
    const jw = Math.min(unitW * 0.84, 0.21);
    addPart(unit, geos.box, mat1, 0, h * 0.44, 0, jw, h * 0.84, cd * 0.52);
    addPart(unit, geos.box, lblMat, 0, h * 0.46, cd * 0.27, jw * 0.82, h * 0.38, 0.018);
    addPart(unit, geos.cyl, capMat, -0.02, h * 0.92, 0, 0.075, h * 0.12, 0.075);
    return unit;
  }

  if (st === 'kitchen_ghee_tin') {
    const h = Math.min(maxH * 0.80, 0.30);
    const goldMat = getMat('#facc15', 0.28, 0.48);
    const diam = Math.min(unitW * 0.84, 0.21);
    addPart(unit, geos.cyl, goldMat, 0, h * 0.46, 0, diam, h * 0.88, diam);
    addPart(unit, geos.cyl, lblMat, 0, h * 0.46, 0, diam + 0.008, h * 0.38, diam + 0.008);
    return unit;
  }

  // Jars (spice / nuts)
  const h = Math.min(maxH * 0.74, 0.28);
  const lidMat = getMat('#dc2626', 0.35);
  addPart(unit, geos.cyl, mat1, 0, h * 0.42, 0, 0.13, h * 0.82, 0.13);
  addPart(unit, geos.box, lblMat, 0, h * 0.42, 0.068, 0.10, h * 0.38, 0.014);
  addPart(unit, geos.cyl, lidMat, 0, h * 0.90, 0, 0.12, h * 0.16, 0.12);
  return unit;
}

/**
 * Builds a stockable shelf slot with up to 6 discrete visible product units
 * (arranged cleanly in a 3x2 grid) supporting base 4/4 and Bulk Shelves 6/6.
 */
export function buildStockableProductSlot(product, slotW, slotD, maxH, maxUnits = 6) {
  const group = new THREE.Group();
  const isProduce = product.shapeType.startsWith('produce_') || product.shapeType.startsWith('fruit_');

  if (isProduce) {
    const woodMat = getMat('#c99559', 0.78);
    addPart(group, geos.box, woodMat, 0, 0.055, 0, slotW * 0.92, 0.11, slotD * 0.84);
  }

  const unitGroups = [];
  const cols = 3;
  const usableW = slotW * 0.86;
  const stepX = usableW / cols;
  const zBack = -Math.min(slotD * 0.22, 0.15);
  const zFront = Math.min(slotD * 0.22, 0.15);

  for (let i = 0; i < maxUnits; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const u = buildSingleUnit(product, stepX * 0.96, slotD, maxH);
    u.position.set(
      -usableW * 0.5 + (col + 0.5) * stepX,
      0,
      row === 0 ? zFront : zBack
    );
    group.add(u);
    unitGroups.push(u);
  }

  return { group, unitGroups };
}
