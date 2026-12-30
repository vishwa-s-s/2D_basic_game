import * as THREE from 'three';
import {
  ELEVATOR_ZONE,
  EYE_HEIGHT,
  FLOOR_HEIGHTS,
  PLAYER_RADIUS,
  PLAYER_START,
  STAIRS_ZONE,
  WORLD_BOUNDS,
  getStaticColliders,
} from '../data/gameConfig.js';
import { resolveCircleCollisions } from '../physics/collision.js';
import { createDeliveryBoxTexture } from '../world/textures.js';

export function createFirstPersonRobot(scene, domElement, getPickables, callbacks) {
  const aspect = Math.max(1, domElement.clientWidth) / Math.max(1, domElement.clientHeight);
  const camera = new THREE.PerspectiveCamera(68, aspect, 0.08, 140);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  const peekCam = new THREE.PerspectiveCamera(42, aspect, 0.5, 160);
  peekCam.position.set(0.0, 32.0, 12.0);
  peekCam.lookAt(0.0, 0.0, -4.0);
  let topPeekActive = false;

  // First-person robot right arm + emitter ring + cargo supply cube + carried delivery box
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

  const cargoCube = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.09), cargoMat);
  cargoCube.position.set(0, 0.08, -0.06);
  armRoot.add(cargoCube);

  const carriedBoxMat = new THREE.MeshStandardMaterial({
    map: createDeliveryBoxTexture('SUPPLY'),
    roughness: 0.72,
  });
  const carriedBoxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.28), carriedBoxMat);
  carriedBoxMesh.position.set(-0.08, -0.34, -0.68);
  carriedBoxMesh.visible = false;
  camera.add(carriedBoxMesh);

  const colliders = getStaticColliders();
  const pos = { x: PLAYER_START.x, z: PLAYER_START.z };
  let baseFloorY = 0;
  let targetFloorY = 0;
  let currentFloor = 0;
  let floor1Unlocked = false;
  let yaw = PLAYER_START.yaw;
  let pitch = PLAYER_START.pitch;
  let zoomed = false;
  let targetFov = 68;
  let sensitivityMult = 1.0;
  let walkBob = 0;
  let actionPulse = 0;
  let lastTargetKey = '';
  let currentTarget = null;
  let uiBlocked = false;

  const keys = new Set();
  const joystick = { x: 0, y: 0 };
  let turnHold = 0;
  const raycaster = new THREE.Raycaster();
  const centerNdc = new THREE.Vector2(0, 0);
  const pointerNdc = new THREE.Vector2();

  const touchPoints = new Map();
  let lastPinchDist = null;

  let lookPointerId = null;
  let lookStartX = 0;
  let lookStartY = 0;
  let lookLastX = 0;
  let lookLastY = 0;
  let lookMoved = false;

  domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  domElement.addEventListener('pointerdown', (e) => {
    callbacks.onFirstInteract?.();
    if (e.pointerType === 'touch') {
      touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPoints.size === 2) {
        const pts = Array.from(touchPoints.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    }
    if (e.button === 2) {
      api.setZoom(true);
      return;
    }
    if (document.pointerLockElement === domElement) {
      if (e.button === 0 && !uiBlocked) callbacks.onInteract?.(currentTarget);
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
    if (e.pointerType === 'touch' && touchPoints.has(e.pointerId)) {
      touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPoints.size === 2) {
        const pts = Array.from(touchPoints.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist !== null) {
          const delta = dist - lastPinchDist;
          if (delta > 16) api.setZoom(true);
          else if (delta < -16) api.setZoom(false);
        }
        lastPinchDist = dist;
        return;
      }
    }
    if (document.pointerLockElement === domElement) {
      yaw -= e.movementX * 0.0028 * sensitivityMult;
      pitch = Math.max(-0.9, Math.min(0.85, pitch - e.movementY * 0.0026 * sensitivityMult));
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
    const baseSens = e.pointerType === 'touch' ? 0.0056 : 0.0042;
    const zoomScale = zoomed ? 0.55 : 1.0;
    yaw -= dx * baseSens * sensitivityMult * zoomScale;
    pitch = Math.max(-0.9, Math.min(0.85, pitch - dy * baseSens * sensitivityMult * zoomScale));
  });

  const endLook = (e) => {
    if (e.pointerType === 'touch') {
      touchPoints.delete(e.pointerId);
      if (touchPoints.size < 2) lastPinchDist = null;
    }
    if (e.button === 2) {
      api.setZoom(false);
      return;
    }
    if (e.pointerId !== lookPointerId) return;
    if (!lookMoved && e.button === 0 && !uiBlocked) {
      const rect = domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(getPickables(), false);
      const nearHit = hits.find((h) => h.distance <= 4.8 && h.object?.visible && h.object?.userData?.interactableType);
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
    if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT')) return;
    keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'Space') {
      e.preventDefault();
      if (!uiBlocked) {
        callbacks.onFirstInteract?.();
        callbacks.onInteract?.(currentTarget);
      }
    } else if (e.code === 'KeyZ') {
      api.toggleZoom();
    } else if (e.code === 'KeyM') {
      api.toggleTopPeek();
    } else if (e.code === 'KeyL') {
      if (document.pointerLockElement === domElement) document.exitPointerLock?.();
      else domElement.requestPointerLock?.();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  function updateTransform(bobOffset) {
    camera.position.set(pos.x, baseFloorY + EYE_HEIGHT + bobOffset, pos.z);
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
    carriedBoxMesh.position.y = -0.34 + bobOffset * 0.55;
  }

  function updateTargeting() {
    if (topPeekActive || uiBlocked) {
      if (lastTargetKey) {
        lastTargetKey = '';
        currentTarget = null;
        callbacks.onTargetChanged?.(null);
      }
      return;
    }
    raycaster.setFromCamera(centerNdc, camera);
    const hits = raycaster.intersectObjects(getPickables(), false);
    const hit = hits.find((h) => h.distance <= 4.6 && h.object?.visible && h.object?.userData?.interactableType);
    const next = hit ? { ...hit.object.userData, distance: hit.distance } : null;
    const key = next
      ? `${next.interactableType}:${next.slotKey || next.customerId || next.spillId || next.rackId || next.boxId || next.upgradeId || next.stationName || ''}`
      : '';
    if (key !== lastTargetKey) {
      lastTargetKey = key;
      currentTarget = next;
      callbacks.onTargetChanged?.(next);
    }
  }

  const api = {
    getCamera: () => (topPeekActive ? peekCam : camera),
    getPose: () => ({ x: pos.x, y: baseFloorY + EYE_HEIGHT, z: pos.z, yaw, pitch, floor: currentFloor }),
    getTarget: () => currentTarget,
    isTopPeek: () => topPeekActive,
    isZoomed: () => zoomed,
    setUiBlocked(val) { uiBlocked = !!val; },
    setFloor1Unlocked(val) { floor1Unlocked = !!val; },
    setTouchSensitivity(mult) { sensitivityMult = Math.max(0.4, Math.min(2.0, Number(mult) || 1.0)); },
    setZoom(val) {
      zoomed = !!val;
      targetFov = zoomed ? 36 : 68;
      callbacks.onZoomChanged?.(zoomed);
    },
    toggleZoom() {
      api.setZoom(!zoomed);
    },
    setCarriedBox(boxInfo) {
      if (boxInfo && boxInfo.productName) {
        carriedBoxMat.map = createDeliveryBoxTexture(`${boxInfo.productName} x${boxInfo.qty}`);
        carriedBoxMat.needsUpdate = true;
        carriedBoxMesh.visible = true;
      } else {
        carriedBoxMesh.visible = false;
      }
    },
    setSupplyVisual(supply, maxSupply) {
      const ratio = supply / Math.max(1, maxSupply);
      cargoCube.scale.set(1, Math.max(0.25, ratio), 1);
      cargoMat.color.set(supply === 0 ? '#ef4444' : supply <= 2 ? '#f59e0b' : '#38bdf8');
    },
    teleportToFloor(floorIdx) {
      const clamped = Math.max(0, Math.min(2, floorIdx));
      currentFloor = clamped;
      targetFloorY = FLOOR_HEIGHTS[clamped];
      pos.x = ELEVATOR_ZONE.x;
      pos.z = ELEVATOR_ZONE.z - 1.3;
    },
    setPose(pose) {
      if (!pose) return;
      currentFloor = Math.max(0, Math.min(2, Math.round(pose.floor || 0)));
      baseFloorY = FLOOR_HEIGHTS[currentFloor];
      targetFloorY = baseFloorY;
      pos.x = typeof pose.x === 'number' ? pose.x : PLAYER_START.x;
      pos.z = typeof pose.z === 'number' ? pose.z : PLAYER_START.z;
      if (currentFloor === 0) {
        resolveCircleCollisions(pos, PLAYER_RADIUS, colliders, WORLD_BOUNDS);
      } else {
        pos.x = Math.max(-13.8, Math.min(13.8, pos.x));
        pos.z = Math.max(2.2, Math.min(12.4, pos.z));
      }
      yaw = typeof pose.yaw === 'number' ? pose.yaw : PLAYER_START.yaw;
      pitch = typeof pose.pitch === 'number' ? Math.max(-0.9, Math.min(0.85, pose.pitch)) : PLAYER_START.pitch;
      updateTransform(0);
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
      // Smooth FOV zoom
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 10);
        camera.updateProjectionMatrix();
      }

      if (!uiBlocked) {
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
        var isMoving = false;
        if (mag > 0.05) {
          isMoving = true;
          const clamped = Math.min(1, mag);
          moveFwd = (moveFwd / mag) * clamped;
          moveRight = (moveRight / mag) * clamped;
          const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.45 : 1.0;
          const speed = 4.8 * sprint;

          const fwdX = -Math.sin(yaw);
          const fwdZ = -Math.cos(yaw);
          const rightX = Math.cos(yaw);
          const rightZ = -Math.sin(yaw);

          pos.x += (fwdX * moveFwd + rightX * moveRight) * speed * dt;
          pos.z += (fwdZ * moveFwd + rightZ * moveRight) * speed * dt;

          const onStairs =
            floor1Unlocked &&
            pos.x >= STAIRS_ZONE.x1 - 0.3 &&
            pos.x <= STAIRS_ZONE.x2 + 0.3 &&
            pos.z >= STAIRS_ZONE.z1 - 0.1 &&
            pos.z <= STAIRS_ZONE.z2 + 0.2;

          if (currentFloor === 0) {
            resolveCircleCollisions(pos, PLAYER_RADIUS, colliders, WORLD_BOUNDS);
            if (onStairs) {
              const t = Math.max(0, Math.min(1, (pos.x - STAIRS_ZONE.x1) / (STAIRS_ZONE.x2 - STAIRS_ZONE.x1)));
              baseFloorY = t * FLOOR_HEIGHTS[1];
              targetFloorY = baseFloorY;
              if (t >= 0.90) currentFloor = 1;
            } else {
              targetFloorY = FLOOR_HEIGHTS[0];
            }
          } else if (currentFloor === 1) {
            pos.x = Math.max(-13.8, Math.min(13.8, pos.x));
            pos.z = Math.max(2.2, Math.min(12.4, pos.z));
            if (onStairs) {
              const t = Math.max(0, Math.min(1, (pos.x - STAIRS_ZONE.x1) / (STAIRS_ZONE.x2 - STAIRS_ZONE.x1)));
              baseFloorY = t * FLOOR_HEIGHTS[1];
              targetFloorY = baseFloorY;
              if (t <= 0.10) currentFloor = 0;
            } else {
              targetFloorY = FLOOR_HEIGHTS[1];
            }
          } else {
            pos.x = Math.max(-13.8, Math.min(13.8, pos.x));
            pos.z = Math.max(2.2, Math.min(12.4, pos.z));
            targetFloorY = FLOOR_HEIGHTS[2];
          }
        }
      }

      if (Math.abs(baseFloorY - targetFloorY) > 0.02) {
        baseFloorY += (targetFloorY - baseFloorY) * Math.min(1, dt * 6);
      } else {
        baseFloorY = targetFloorY;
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
