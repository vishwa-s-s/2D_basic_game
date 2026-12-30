import * as THREE from 'three';
import { EYE_HEIGHT, FLOOR, PLAYER_RADIUS, PLAYER_START, getStaticColliders } from '../data/gameConfig.js';
import { resolveCircleCollisions } from '../physics/collision.js';

export function createFirstPersonRobot(scene, domElement, getPickables, callbacks) {
  const aspect = Math.max(1, domElement.clientWidth) / Math.max(1, domElement.clientHeight);
  const camera = new THREE.PerspectiveCamera(68, aspect, 0.08, 120);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const peekCam = new THREE.PerspectiveCamera(42, aspect, 0.5, 140);
  peekCam.position.set(0.0, 29.0, 14.0);
  peekCam.lookAt(0.0, 0.0, 0.0);
  let topPeekActive = false;

  // First-person robot right arm + glowing emitter ring + carried supply cube
  const armRoot = new THREE.Group();
  armRoot.position.set(0.42, -0.34, -0.58);
  camera.add(armRoot);

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#eef4fc', roughness: 0.25, metalness: 0.15 });
  const blueMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.30, metalness: 0.22 });
  const cyanMat = new THREE.MeshBasicMaterial({ color: '#38f2ff' });
  const cargoMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.44, 12), whiteMat);
  armMesh.rotation.x = Math.PI * 0.42;
  armRoot.add(armMesh);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 12), blueMat);
  cuff.rotation.x = Math.PI * 0.42;
  cuff.position.set(0, 0.05, -0.18);
  armRoot.add(cuff);

  const tipRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 16), cyanMat);
  tipRing.position.set(0, 0.06, -0.24);
  armRoot.add(tipRing);

  // Small visible cargo supply cell indicator on top of forearm
  const cargoCube = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.09), cargoMat);
  cargoCube.position.set(0, 0.08, -0.06);
  armRoot.add(cargoCube);

  const colliders = getStaticColliders();
  const pos = { x: PLAYER_START.x, z: PLAYER_START.z };
  let yaw = PLAYER_START.yaw;
  let pitch = PLAYER_START.pitch;
  let walkBob = 0;
  let actionPulse = 0;
  let lastTargetKey = '';
  let currentTarget = null;

  const keys = new Set();
  const joystick = { x: 0, y: 0 };
  let turnHold = 0;
  const raycaster = new THREE.Raycaster();
  const centerNdc = new THREE.Vector2(0, 0);
  const pointerNdc = new THREE.Vector2();

  let lookPointerId = null;
  let lookStartX = 0;
  let lookStartY = 0;
  let lookLastX = 0;
  let lookLastY = 0;
  let lookMoved = false;

  domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  domElement.addEventListener('pointerdown', (e) => {
    callbacks.onFirstInteract?.();
    if (document.pointerLockElement === domElement) {
      if (e.button === 0) callbacks.onInteract?.(currentTarget);
      return;
    }
    if (lookPointerId !== null) return;
    lookPointerId = e.pointerId;
    lookStartX = e.clientX;
    lookStartY = e.clientY;
    lookLastX = e.clientX;
    lookLastY = e.clientY;
    lookMoved = false;
    try { domElement.setPointerCapture(e.pointerId); } catch {}
  });

  domElement.addEventListener('pointermove', (e) => {
    if (document.pointerLockElement === domElement) {
      yaw -= e.movementX * 0.0028;
      pitch = Math.max(-0.85, Math.min(0.75, pitch - e.movementY * 0.0026));
      return;
    }
    if (e.pointerId !== lookPointerId) return;
    const dx = e.clientX - lookLastX;
    const dy = e.clientY - lookLastY;
    lookLastX = e.clientX;
    lookLastY = e.clientY;
    if (Math.hypot(e.clientX - lookStartX, e.clientY - lookStartY) > 6) {
      lookMoved = true;
    }
    const sens = e.pointerType === 'touch' ? 0.0056 : 0.0042;
    yaw -= dx * sens;
    pitch = Math.max(-0.85, Math.min(0.75, pitch - dy * sens));
  });

  const endLook = (e) => {
    if (e.pointerId !== lookPointerId) return;
    if (!lookMoved && e.button === 0) {
      const rect = domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(getPickables(), false);
      const nearHit = hits.find((h) => h.distance <= 4.6 && h.object?.userData?.interactableType);
      if (nearHit) {
        callbacks.onInteract?.({ ...nearHit.object.userData, distance: nearHit.distance });
      } else if (currentTarget) {
        callbacks.onInteract?.(currentTarget);
      }
    }
    lookPointerId = null;
  };
  domElement.addEventListener('pointerup', endLook);
  domElement.addEventListener('pointercancel', endLook);

  window.addEventListener('keydown', (e) => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'Space') {
      e.preventDefault();
      callbacks.onFirstInteract?.();
      callbacks.onInteract?.(currentTarget);
    } else if (e.code === 'KeyM') {
      api.toggleTopPeek();
    } else if (e.code === 'KeyL') {
      if (document.pointerLockElement === domElement) document.exitPointerLock?.();
      else domElement.requestPointerLock?.();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  function updateTransform(bobOffset) {
    camera.position.set(pos.x, EYE_HEIGHT + bobOffset, pos.z);
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
    camera.rotation.z = 0;

    const pulse = actionPulse > 0 ? Math.sin((actionPulse / 0.25) * Math.PI) : 0;
    armRoot.position.set(
      0.42 - pulse * 0.08,
      -0.34 + bobOffset * 0.65 + pulse * 0.09,
      -0.58 - pulse * 0.14
    );
    armRoot.rotation.x = pulse * 0.22;
    tipRing.scale.setScalar(1 + pulse * 0.45);
    cyanMat.color.set(pulse > 0.1 ? '#fde047' : '#38f2ff');
    armRoot.visible = !topPeekActive;
  }

  function updateTargeting() {
    if (topPeekActive) {
      if (lastTargetKey) {
        lastTargetKey = '';
        currentTarget = null;
        callbacks.onTargetChanged?.(null);
      }
      return;
    }
    raycaster.setFromCamera(centerNdc, camera);
    const hits = raycaster.intersectObjects(getPickables(), false);
    const hit = hits.find((h) => h.distance <= 4.1 && h.object?.userData?.interactableType);
    const next = hit ? { ...hit.object.userData, distance: hit.distance } : null;
    const key = next ? `${next.interactableType}:${next.slotKey || next.customerId || next.spillId || next.stationName || ''}` : '';
    if (key !== lastTargetKey) {
      lastTargetKey = key;
      currentTarget = next;
      callbacks.onTargetChanged?.(next);
    }
  }

  const api = {
    getCamera: () => (topPeekActive ? peekCam : camera),
    getPose: () => ({ x: pos.x, y: EYE_HEIGHT, z: pos.z, yaw, pitch }),
    getTarget: () => currentTarget,
    isTopPeek: () => topPeekActive,
    setSupplyVisual(supply, maxSupply) {
      const ratio = supply / Math.max(1, maxSupply);
      cargoCube.scale.set(1, Math.max(0.25, ratio), 1);
      cargoMat.color.set(supply === 0 ? '#ef4444' : supply <= 2 ? '#f59e0b' : '#38bdf8');
    },
    setJoystick(x, y) {
      joystick.x = Math.max(-1, Math.min(1, x));
      joystick.y = Math.max(-1, Math.min(1, y));
    },
    setTurnHold(dir) {
      turnHold = dir;
    },
    triggerActionPulse() {
      actionPulse = 0.25;
    },
    toggleTopPeek() {
      topPeekActive = !topPeekActive;
      callbacks.onTopPeekChanged?.(topPeekActive);
    },
    faceWorldPoint(tx, tz) {
      const dx = tx - pos.x;
      const dz = tz - pos.z;
      yaw = Math.atan2(-dx, -dz);
      pitch = -0.05;
    },
    resize() {
      const w = Math.max(1, domElement.clientWidth);
      const h = Math.max(1, domElement.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      peekCam.aspect = w / h;
      peekCam.updateProjectionMatrix();
    },
    update(dt) {
      let turnDir = turnHold;
      if (keys.has('KeyQ')) turnDir += 1;
      if (keys.has('ArrowLeft') && !keys.has('KeyA')) turnDir += 0.85;
      if (keys.has('ArrowRight') && !keys.has('KeyD')) turnDir -= 0.85;
      if (turnDir !== 0) yaw += turnDir * 2.1 * dt;

      let moveFwd = -joystick.y;
      let moveRight = joystick.x;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveFwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveFwd -= 1;
      if (keys.has('KeyD')) moveRight += 1;
      if (keys.has('KeyA')) moveRight -= 1;

      const mag = Math.hypot(moveFwd, moveRight);
      let isMoving = false;
      if (mag > 0.05) {
        isMoving = true;
        const clamped = Math.min(1, mag);
        moveFwd = (moveFwd / mag) * clamped;
        moveRight = (moveRight / mag) * clamped;
        const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.45 : 1.0;
        const speed = 4.6 * sprint;

        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);

        pos.x += (fwdX * moveFwd + rightX * moveRight) * speed * dt;
        pos.z += (fwdZ * moveFwd + rightZ * moveRight) * speed * dt;
        resolveCircleCollisions(pos, PLAYER_RADIUS, colliders, FLOOR.halfW, FLOOR.halfD);
      }

      if (actionPulse > 0) actionPulse = Math.max(0, actionPulse - dt);

      let bob = 0;
      if (isMoving && !topPeekActive) {
        walkBob += dt * 10.5;
        bob = Math.sin(walkBob) * 0.032;
      }

      updateTransform(bob);
      updateTargeting();
    },
  };

  updateTransform(0);
  return api;
}
