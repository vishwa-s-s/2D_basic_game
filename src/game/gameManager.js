import * as THREE from 'three';
import {
  CHECKOUT,
  ENTRANCE,
  LEVELS,
  MAX_PLAYER_SUPPLY,
  QUICK_SUPPLY_PAD,
  RACK_LAYOUT,
  SPILL_SPOTS,
  SUPPLY_DOCK,
  computePath,
  getRackApproachPoint,
} from '../data/gameConfig.js';
import { sampleShoppingList } from '../data/productCatalog.js';
import { createCustomer } from '../entities/customer.js';
import { createBubbleSprite } from '../world/textures.js';
import * as sfx from '../audio/sfx.js';

export function createGameManager(scene, store, racksMap, playerRobot, cleaningRobot, stockerRobot, autoBillerRobot, callbacks) {
  let levelIdx = 0;
  let served = 0;
  let revenue = 0;
  let refillsCount = 0;
  let guidesCount = 0;
  let cleansCount = 0;
  let unhappyCount = 0;
  let rating = 4.5;
  let streak = 0;
  let bestStreak = 0;
  let playerSupply = MAX_PLAYER_SUPPLY;
  let spawnTimer = 1.4;
  let spillTimer = 22.0;
  let nextCustomerId = 1;
  let nextSpillId = 1;
  let paused = false;
  let speedMult = 1;
  let levelComplete = false;
  let locatedRackId = '';
  let animT = 0;

  const customers = [];
  const spills = [];
  const spillGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.03, 18);
  const spillMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72 });

  function seedInitialLowStock() {
    racksMap.F1?.findSlotForProduct('Apple', 'A')?.setStock(2);
    racksMap.F1?.findSlotForProduct('Banana', 'A')?.setStock(2);
    racksMap.F1?.findSlotForProduct('Papaya', 'B')?.setStock(2);
    racksMap.S1?.findSlotForProduct('Chips', 'A')?.setStock(2);
  }
  seedInitialLowStock();

  function currentLevel() {
    return LEVELS[levelIdx] || LEVELS[LEVELS.length - 1];
  }

  function isPlayerNearBilling() {
    const p = playerRobot.getPose();
    return Math.hypot(p.x - CHECKOUT.billingStandZone.x, p.z - CHECKOUT.billingStandZone.z) <= CHECKOUT.billingStandZone.radius;
  }

  function isPlayerOnSupplyPad() {
    const p = playerRobot.getPose();
    const dQuick = Math.hypot(p.x - QUICK_SUPPLY_PAD.x, p.z - QUICK_SUPPLY_PAD.z);
    const dDock = Math.hypot(p.x - SUPPLY_DOCK.x, p.z - SUPPLY_DOCK.z);
    return dQuick <= QUICK_SUPPLY_PAD.radius || dDock <= SUPPLY_DOCK.radius;
  }

  function getQueuedCustomers() {
    return customers.filter((c) => c.state === 'AT_CHECKOUT').sort((a, b) => a.queueSlotIndex - b.queueSlotIndex);
  }

  function getCleanliness() {
    return Math.max(40, 100 - spills.length * 25);
  }

  function getLiveStockSummary(productName) {
    let minStock = 4;
    let maxStock = 4;
    for (const r of Object.values(racksMap)) {
      const slot = r.findSlotForProduct(productName);
      if (slot) {
        minStock = Math.min(minStock, slot.getStock());
        maxStock = slot.maxStock;
        break;
      }
    }
    return { stock: minStock, maxStock };
  }

  function reloadSupply(silent = false) {
    if (playerSupply >= MAX_PLAYER_SUPPLY) return false;
    playerSupply = MAX_PLAYER_SUPPLY;
    playerRobot.setSupplyVisual(playerSupply, MAX_PLAYER_SUPPLY);
    playerRobot.triggerActionPulse();
    sfx.playRestock();
    if (!silent) callbacks.onToast?.(`Supply reloaded! (${MAX_PLAYER_SUPPLY}/${MAX_PLAYER_SUPPLY})`);
    return true;
  }

  function guideCustomer(cust) {
    if (!cust || cust.state !== 'NEEDS_HELP') return false;
    const it = cust.currentItem();
    if (!it) return false;
    const tip = Math.round(15 * cust.tipMult);
    revenue += tip;
    guidesCount++;
    rating = Math.min(5.0, rating + 0.1);
    cust.boostPatience(cust.maxPatience * 0.55);
    cust.celebrate();
    cust.state = 'WALKING_TO_RACK';
    cust.setBubble(`Thanks! → ${it.rack} (+₹${tip})`, '#15803d', '#86efac');
    cust.path = computePath(cust.group.position, getRackApproachPoint(it.rack, it.targetSide));
    playerRobot.triggerActionPulse();
    sfx.playAssist();
    callbacks.onToast?.(`Guided ${cust.archetype} shopper to ${it.name} (${it.rack}) • +₹${tip}`);
    return true;
  }

  function getActionContext(target) {
    const queued = getQueuedCustomers();
    if (target?.interactableType === 'supply_station') {
      return {
        kind: 'supply',
        stationName: target.stationName,
        canAct: playerSupply < MAX_PLAYER_SUPPLY,
        label: playerSupply < MAX_PLAYER_SUPPLY ? `RELOAD ${MAX_PLAYER_SUPPLY}/${MAX_PLAYER_SUPPLY}` : 'SUPPLY FULL',
      };
    }
    if (target?.interactableType === 'customer') {
      const cu = customers.find((c) => c.id === target.customerId);
      if (cu?.state === 'NEEDS_HELP') {
        const it = cu.currentItem();
        return {
          kind: 'guide_customer',
          customerId: cu.id,
          archetype: cu.archetype,
          productName: it?.name || 'item',
          rackId: it?.rack || '',
          tip: Math.round(15 * cu.tipMult),
          canAct: true,
          label: `GUIDE +₹${Math.round(15 * cu.tipMult)}`,
        };
      }
      if (cu?.state === 'AT_CHECKOUT') {
        return {
          kind: 'billing',
          queueCount: queued.length,
          frontPrice: queued[0]?.totalPrice || 0,
          canAct: queued.length > 0,
          label: queued.length > 0 ? `BILL ₹${queued[0].totalPrice}` : 'NO QUEUE',
        };
      }
    }
    if (target?.interactableType === 'product_slot') {
      const r = racksMap[target.rackId];
      const slot = r?.getSlot(target.slotKey);
      if (slot) {
        const needsRefill = slot.getStock() < slot.maxStock;
        const canAct = needsRefill && playerSupply > 0;
        return {
          kind: 'product_slot',
          rackId: slot.rackId,
          side: slot.side,
          row: slot.row,
          slotKey: slot.slotKey,
          productName: slot.productName,
          price: slot.price,
          stock: slot.getStock(),
          maxStock: slot.maxStock,
          needsRefill,
          canAct,
          label: !needsRefill ? `FULL (${slot.getStock()}/${slot.maxStock})` : playerSupply <= 0 ? 'RELOAD SUPPLY!' : `REFILL ${slot.productName}`,
        };
      }
    }
    if (target?.interactableType === 'billing_counter') {
      return {
        kind: 'billing',
        queueCount: queued.length,
        frontPrice: queued[0]?.totalPrice || 0,
        canAct: queued.length > 0,
        label: queued.length > 0 ? `BILL ₹${queued[0].totalPrice}` : 'NO QUEUE',
      };
    }
    if (target?.interactableType === 'spill') {
      return { kind: 'spill', spillId: target.spillId, canAct: true, label: 'CLEAN SPILL +₹5' };
    }
    if (queued.length > 0 && isPlayerNearBilling()) {
      return {
        kind: 'billing',
        queueCount: queued.length,
        frontPrice: queued[0].totalPrice,
        canAct: true,
        label: `BILL ₹${queued[0].totalPrice}`,
      };
    }
    return null;
  }

  function computeObjective(pose) {
    const queued = getQueuedCustomers();
    let best = null;
    if (queued.length > 0) {
      best = { kind: 'billing', text: `${queued.length} waiting at Billing`, x: CHECKOUT.x + 1.6, z: CHECKOUT.z };
    } else if (playerSupply === 0) {
      best = { kind: 'supply', text: 'Reload Supply Pad (0/8)', x: QUICK_SUPPLY_PAD.x, z: QUICK_SUPPLY_PAD.z };
    } else {
      const waitingEmpty = customers.find((c) => c.state === 'WAITING_RESTOCK');
      const confused = customers.find((c) => c.state === 'NEEDS_HELP');
      if (waitingEmpty) {
        const it = waitingEmpty.currentItem();
        best = { kind: 'restock', text: `Empty ${it?.name} (${it?.rack})`, x: waitingEmpty.group.position.x, z: waitingEmpty.group.position.z };
      } else if (confused) {
        const it = confused.currentItem();
        best = { kind: 'guide', text: `Help shopper → ${it?.rack}`, x: confused.group.position.x, z: confused.group.position.z };
      } else if (spills.length > 0) {
        best = { kind: 'spill', text: 'Clean floor spill', x: spills[0].x, z: spills[0].z };
      } else {
        const lowRack = Object.values(racksMap).find((r) => r.hasLowStock());
        if (lowRack) {
          const r = RACK_LAYOUT[lowRack.rackId];
          best = { kind: 'low', text: `Restock ${lowRack.rackId}`, x: r.x, z: r.z };
        }
      }
    }
    if (!best) return null;

    // Relative bearing from player forward (-sin(yaw), -cos(yaw))
    const dx = best.x - pose.x;
    const dz = best.z - pose.z;
    const targetAng = Math.atan2(-dx, -dz);
    let rel = ((targetAng - pose.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    // Map relative angle to crisp 8-way arrow
    const deg = (rel * 180) / Math.PI;
    let arrow = '↑';
    if (deg > -22.5 && deg <= 22.5) arrow = '↑';
    else if (deg > 22.5 && deg <= 67.5) arrow = '↖';
    else if (deg > 67.5 && deg <= 112.5) arrow = '←';
    else if (deg > 112.5 && deg <= 157.5) arrow = '↙';
    else if (deg <= -22.5 && deg > -67.5) arrow = '↗';
    else if (deg <= -67.5 && deg > -112.5) arrow = '→';
    else if (deg <= -112.5 && deg > -157.5) arrow = '↘';
    else arrow = '↓';

    return { ...best, arrow, dist: Math.round(Math.hypot(dx, dz)) };
  }

  function countLowStock() {
    let n = 0;
    for (const r of Object.values(racksMap)) n += r.getLowStockSlots(2).length;
    return n;
  }

  function spawnCustomer() {
    if (customers.length >= 6 || levelComplete) return;
    const lv = currentLevel();
    const list = sampleShoppingList(lv.itemsMin, lv.itemsMax);
    const cust = createCustomer(nextCustomerId++, list, scene);
    const first = cust.currentItem();
    if (first) {
      cust.state = 'WALKING_TO_RACK';
      cust.path = computePath(cust.group.position, getRackApproachPoint(first.rack, first.targetSide));
    }
    customers.push(cust);
    sfx.playEnter();
    callbacks.onToast?.(`${cust.archetype} #${cust.id} entered for ${first ? first.name : 'groceries'}`);
  }

  function spawnSpill() {
    if (spills.length >= 2 || levelComplete) return;
    const spot = SPILL_SPOTS[Math.floor(Math.random() * SPILL_SPOTS.length)];
    const mesh = new THREE.Mesh(spillGeo, spillMat);
    mesh.position.set(spot.x, 0.02, spot.z);
    const id = nextSpillId++;
    mesh.userData = { interactableType: 'spill', spillId: id };
    const badge = createBubbleSprite('💧 SPILL', '#0e7490', '#fde047');
    badge.position.set(0, 0.82, 0);
    badge.scale.set(1.7, 0.44, 1);
    mesh.add(badge);
    scene.add(mesh);
    spills.push({ id, x: spot.x, z: spot.z, mesh, badge, cleaning: false });
  }

  function cleanSpill(spillId, byRobot = false) {
    const idx = spills.findIndex((s) => s.id === spillId);
    if (idx < 0) return false;
    const sp = spills[idx];
    scene.remove(sp.mesh);
    spills.splice(idx, 1);
    cleansCount++;
    revenue += 5;
    sfx.playClean();
    callbacks.onToast?.(byRobot ? 'Cleaning Bot scrubbed spill! (+₹5)' : 'Aisle spill cleaned! (+₹5)');
    return true;
  }

  function advanceCustomerItem(cust) {
    cust.itemIndex++;
    const nextItem = cust.currentItem();
    if (nextItem) {
      cust.state = 'WALKING_TO_RACK';
      cust.helpRequestedOnce = false;
      cust.setBubble(null);
      cust.path = computePath(cust.group.position, getRackApproachPoint(nextItem.rack, nextItem.targetSide));
    } else {
      const usedSlots = new Set(customers.map((c) => c.queueSlotIndex));
      let slotIdx = 0;
      for (let i = 0; i < CHECKOUT.queueSlots.length; i++) {
        if (!usedSlots.has(i)) { slotIdx = i; break; }
      }
      cust.queueSlotIndex = slotIdx;
      const slot = CHECKOUT.queueSlots[slotIdx];
      cust.state = 'WALKING_TO_CHECKOUT';
      cust.setBubble(null);
      cust.path = computePath(cust.group.position, slot);
    }
  }

  function billNextCustomer(byAutoBiller = false) {
    const queued = getQueuedCustomers();
    if (!queued.length) return false;
    const cust = queued[0];
    const ratio = cust.getPatienceRatio();
    streak++;
    bestStreak = Math.max(bestStreak, streak);
    const streakMult = streak >= 5 ? 3 : streak >= 3 ? 2 : 1;
    const fastTip = ratio > 0.45 ? Math.round(10 * cust.tipMult * streakMult) : 0;
    const total = cust.totalPrice + fastTip;

    cust.state = 'EXITING';
    cust.queueSlotIndex = -1;
    cust.celebrate();
    cust.setBubble(fastTip > 0 ? `✓ Paid ₹${total}! (+Tip)` : `✓ Paid ₹${total}!`, '#15803d', '#86efac');
    cust.path = computePath(cust.group.position, ENTRANCE.exitTarget);

    const remaining = customers.filter((c) => c.state === 'AT_CHECKOUT' && c.id !== cust.id).sort((a, b) => a.queueSlotIndex - b.queueSlotIndex);
    remaining.forEach((rc, idx) => {
      rc.queueSlotIndex = idx;
      rc.state = 'WALKING_TO_CHECKOUT';
      rc.path = computePath(rc.group.position, CHECKOUT.queueSlots[idx]);
    });

    served++;
    revenue += total;
    rating = Math.min(5.0, rating + (ratio > 0.45 ? 0.1 : 0.05));
    store.animateCheckoutScan();
    if (!byAutoBiller) playerRobot.triggerActionPulse();
    sfx.playCheckout();
    callbacks.onToast?.(`${byAutoBiller ? 'Auto-Biller' : 'Billed'} ${cust.archetype} #${cust.id} (+₹${total}${streakMult > 1 ? ` · 🔥×${streakMult}` : ''})`);

    if (served >= currentLevel().targetCustomers && !levelComplete) {
      levelComplete = true;
      sfx.playLevelUp();
    }
    return true;
  }

  function updateCustomer(cust, dt, avoidAgents, cleanFactor) {
    const pose = playerRobot.getPose();
    const isMoving = cust.path.length > 0;
    let isReaching = false;
    let lookTarget = null;

    if (cust.state === 'NEEDS_HELP' || cust.state === 'WAITING_RESTOCK' || cust.state === 'AT_CHECKOUT') {
      cust.patience -= dt * cleanFactor;
      if (cust.patience <= 0) {
        cust.state = 'LEAVING_UNHAPPY';
        cust.queueSlotIndex = -1;
        cust.setBubble('Too slow! Leaving…', '#991b1b', '#fca5a5', false);
        cust.path = computePath(cust.group.position, ENTRANCE.exitTarget);
        streak = 0;
        unhappyCount++;
        rating = Math.max(1.0, rating - 0.2);
        callbacks.onToast?.(`${cust.archetype} #${cust.id} left unhappy! Rating ${rating.toFixed(1)}★`);
      }
    }

    if (isMoving) {
      const stillMoving = cust.moveWithSteering(dt, avoidAgents);
      if (!stillMoving) {
        const it = cust.currentItem();
        if (cust.state === 'WALKING_TO_RACK' && it) {
          const rack = racksMap[it.rack];
          const slot = rack?.findSlotForProduct(it.name, it.targetSide);
          if (!slot || slot.getStock() <= 0) {
            cust.state = 'WAITING_RESTOCK';
            cust.waitedForEmptyRack = true;
            cust.setBubble(`📦 Empty: ${it.name}`, '#b91c1c', '#fde047', true, '#ef4444', cust.getPatienceRatio());
          } else {
            cust.state = 'PICKING';
            cust.pickTimer = 0.85;
            cust.setBubble(`Taking ${it.name}`, '#1e293b', '#86efac');
          }
        } else if (cust.state === 'WALKING_TO_CHECKOUT') {
          cust.state = 'AT_CHECKOUT';
          cust.setBubble(`💳 Pay ₹${cust.totalPrice}`, '#5b21b6', '#fde047', true, '#c084fc', cust.getPatienceRatio());
        } else if (cust.state === 'EXITING' || cust.state === 'LEAVING_UNHAPPY') {
          cust.state = 'DONE';
        }
      } else if (cust.state === 'WALKING_TO_RACK' && !cust.helpRequestedOnce && cust.archetype === 'Browser' && cust.path.length === 1 && Math.hypot(cust.group.position.x - cust.path[0].x, cust.group.position.z - cust.path[0].z) > 2.2) {
        const it = cust.currentItem();
        if (it && Math.random() < 0.75 * dt) {
          cust.helpRequestedOnce = true;
          cust.state = 'NEEDS_HELP';
          cust.path = [];
          cust.setBubble(`🔍 Find ${it.name}?`, '#0369a1', '#fde047', true, '#22d3ee', cust.getPatienceRatio());
        }
      }
    } else if (cust.state === 'NEEDS_HELP') {
      const it = cust.currentItem();
      lookTarget = pose;
      cust.setBubble(`🔍 Find ${it?.name || 'item'}?`, '#0369a1', '#fde047', true, '#22d3ee', cust.getPatienceRatio());
    } else if (cust.state === 'PICKING') {
      isReaching = true;
      const it = cust.currentItem();
      const rack = it ? racksMap[it.rack] : null;
      if (rack) cust.faceToward(rack.group.position.x, rack.group.position.z, dt);
      cust.pickTimer -= dt;
      if (cust.pickTimer <= 0) {
        if (it && rack) {
          const slot = rack.findSlotForProduct(it.name, it.targetSide);
          if (slot && rack.consumeSlot(slot.slotKey)) {
            cust.addCollectedVisual(it);
            sfx.playPickup();
          } else {
            cust.state = 'WAITING_RESTOCK';
            cust.waitedForEmptyRack = true;
            cust.setBubble(`📦 Empty: ${it.name}`, '#b91c1c', '#fde047', true, '#ef4444', cust.getPatienceRatio());
            cust.animate(dt, false, false, null, animT);
            return;
          }
        }
        advanceCustomerItem(cust);
      }
    } else if (cust.state === 'WAITING_RESTOCK') {
      const it = cust.currentItem();
      const rack = it ? racksMap[it.rack] : null;
      lookTarget = pose;
      cust.setBubble(`📦 Empty: ${it?.name}`, '#b91c1c', '#fde047', true, '#ef4444', cust.getPatienceRatio());
      const slot = it && rack ? rack.findSlotForProduct(it.name, it.targetSide) : null;
      if (slot && slot.getStock() > 0) {
        if (cust.waitedForEmptyRack) {
          const tip = Math.round(10 * cust.tipMult);
          revenue += tip;
          rating = Math.min(5.0, rating + 0.05);
          cust.boostPatience(15);
          cust.waitedForEmptyRack = false;
          callbacks.onToast?.(`Saved sale for ${cust.archetype} #${cust.id}! (+₹${tip})`);
        }
        cust.state = 'PICKING';
        cust.pickTimer = 0.7;
        cust.setBubble(`Taking ${it.name}`, '#15803d', '#86efac');
      }
    } else if (cust.state === 'AT_CHECKOUT') {
      cust.faceToward(CHECKOUT.x, CHECKOUT.z, dt);
      lookTarget = pose;
      cust.setBubble(`💳 Pay ₹${cust.totalPrice}`, '#5b21b6', '#fde047', true, '#c084fc', cust.getPatienceRatio());
    }

    cust.animate(dt, isMoving, isReaching, lookTarget, animT);
  }

  return {
    getPickableCustomers: () => customers.map((c) => c.hitMesh),
    getPickableSpills: () => spills.map((s) => s.mesh),
    getLiveStockSummary,
    locateProduct(prod) {
      if (locatedRackId && racksMap[locatedRackId]) racksMap[locatedRackId].setBeacon(false);
      locatedRackId = prod.rack;
      if (racksMap[locatedRackId]) racksMap[locatedRackId].setBeacon(true);
      const ap = getRackApproachPoint(prod.rack, prod.side);
      playerRobot.faceWorldPoint(ap.x, ap.z);
      callbacks.onToast?.(`Beacon on ${prod.rack} (Side ${prod.side}, Row ${prod.row}) for ${prod.name}`);
    },
    focusObjective(obj) {
      if (!obj) return;
      playerRobot.faceWorldPoint(obj.x, obj.z);
    },
    clearBeacon() {
      if (locatedRackId && racksMap[locatedRackId]) racksMap[locatedRackId].setBeacon(false);
      locatedRackId = '';
    },
    performInteraction(target) {
      const ctx = getActionContext(target);
      if (!ctx) return false;
      if (ctx.kind === 'supply') {
        return reloadSupply(false);
      }
      if (ctx.kind === 'guide_customer') {
        return guideCustomer(customers.find((c) => c.id === ctx.customerId));
      }
      if (ctx.kind === 'product_slot') {
        if (!ctx.needsRefill) {
          callbacks.onToast?.(`${ctx.productName} is already full (4/4).`);
          return false;
        }
        if (playerSupply <= 0) {
          callbacks.onToast?.('Cargo empty! Step on the cyan Supply Pad to reload.');
          return false;
        }
        const rack = racksMap[ctx.rackId];
        if (rack && rack.refillSlot(ctx.slotKey)) {
          playerSupply = Math.max(0, playerSupply - 1);
          playerRobot.setSupplyVisual(playerSupply, MAX_PLAYER_SUPPLY);
          refillsCount++;
          playerRobot.triggerActionPulse();
          sfx.playRestock();
          callbacks.onToast?.(`Refilled ${ctx.productName} → 4/4 (Supply ${playerSupply}/${MAX_PLAYER_SUPPLY})`);
          if (locatedRackId === ctx.rackId) this.clearBeacon();
          return true;
        }
        return false;
      }
      if (ctx.kind === 'billing') {
        return billNextCustomer(false);
      }
      if (ctx.kind === 'spill') {
        playerRobot.triggerActionPulse();
        return cleanSpill(ctx.spillId, false);
      }
      return false;
    },
    togglePause() { paused = !paused; },
    toggleSpeed() { speedMult = speedMult === 1 ? 2 : 1; },
    startNextLevel() {
      if (levelIdx < LEVELS.length - 1) levelIdx++;
      else levelIdx = 0;
      served = 0;
      levelComplete = false;
      spawnTimer = 1.6;
      playerSupply = MAX_PLAYER_SUPPLY;
      playerRobot.setSupplyVisual(playerSupply, MAX_PLAYER_SUPPLY);
      Object.values(racksMap).forEach((r) => r.refillAll());

      const lv = currentLevel();
      if (lv.level >= 2 && !stockerRobot.isUnlocked()) stockerRobot.unlock();
      if (lv.level >= 3 && !autoBillerRobot.isUnlocked()) autoBillerRobot.unlock();
      seedInitialLowStock();
      callbacks.onToast?.(`${lv.label} started! Target: ${lv.targetCustomers} shoppers.`);
    },
    replayLevel() {
      served = 0;
      levelComplete = false;
      spawnTimer = 1.6;
      playerSupply = MAX_PLAYER_SUPPLY;
      playerRobot.setSupplyVisual(playerSupply, MAX_PLAYER_SUPPLY);
      Object.values(racksMap).forEach((r) => r.refillAll());
      seedInitialLowStock();
    },
    update(rawDt) {
      const dt = paused || levelComplete ? 0 : Math.min(0.05, rawDt) * speedMult;
      animT += rawDt;

      // Auto-reload cargo supply smoothly when stepping onto either glowing Supply Pad
      if (playerSupply < MAX_PLAYER_SUPPLY && isPlayerOnSupplyPad()) {
        reloadSupply(false);
      }

      let nearDoor = false;
      const pose = playerRobot.getPose();
      const cleanliness = getCleanliness();
      const patienceFactor = cleanliness >= 100 ? 0.8 : 1.0;

      if (dt > 0) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = currentLevel().spawnInterval;
          spawnCustomer();
        }
        spillTimer -= dt;
        if (spillTimer <= 0) {
          spillTimer = 26 + Math.random() * 14;
          spawnSpill();
        }

        const nearbyPeople = [
          pose,
          ...customers.map((c) => ({ x: c.group.position.x, z: c.group.position.z })),
        ];

        if (!cleaningRobot.isCleaningSpill() && spills.length > 0) {
          const sp = spills[0];
          cleaningRobot.cleanSpill({ x: sp.x, z: sp.z }, () => { cleanSpill(sp.id, true); });
        }
        cleaningRobot.update(dt, nearbyPeople);

        stockerRobot.update(dt, racksMap, (rid, pname) => {
          refillsCount++;
          callbacks.onToast?.(`Stocker Bot delivered ${pname} to ${rid} (4/4)`);
        });

        const waitingQueue = getQueuedCustomers();
        store.setConveyorItems(waitingQueue[0]?.collectedItems || []);
        autoBillerRobot.update(dt, waitingQueue.length > 0, animT, () => { billNextCustomer(true); });

        for (let i = customers.length - 1; i >= 0; i--) {
          const c = customers[i];
          const avoidAgents = [
            pose,
            { x: cleaningRobot.group.position.x, z: cleaningRobot.group.position.z },
            ...customers.filter((o) => o.id !== c.id).map((o) => ({ x: o.group.position.x, z: o.group.position.z })),
          ];
          if (stockerRobot.isUnlocked()) {
            avoidAgents.push({ x: stockerRobot.group.position.x, z: stockerRobot.group.position.z });
          }
          updateCustomer(c, dt, avoidAgents, patienceFactor);
          if (c.group.position.z < -10.5 && Math.abs(c.group.position.x - ENTRANCE.centerX) < 3.6) {
            nearDoor = true;
          }
          if (c.state === 'DONE') {
            c.dispose();
            customers.splice(i, 1);
          }
        }
      }

      const queuedCount = getQueuedCustomers().length;
      store.setCheckoutPrompt(queuedCount, animT);
      store.update(dt, nearDoor, animT);

      const lv = currentLevel();
      const target = playerRobot.getTarget();
      const actionCtx = getActionContext(target);
      const lowStockCount = countLowStock();
      const objective = computeObjective(pose);

      const hudPayload = {
        level: lv.level,
        levelLabel: lv.label,
        unlockLabel: lv.unlockLabel,
        served,
        target: lv.targetCustomers,
        nextCustomerSec: Math.max(0, Math.ceil(spawnTimer)),
        revenue,
        rating: Number(rating.toFixed(1)),
        streak,
        bestStreak,
        cleanliness,
        supply: playerSupply,
        maxSupply: MAX_PLAYER_SUPPLY,
        paused,
        speedMult,
        levelComplete,
        refillsCount,
        guidesCount,
        cleansCount,
        unhappyCount,
        lowStockCount,
        queuedCount,
        stockerUnlocked: stockerRobot.isUnlocked(),
        autoBillerUnlocked: autoBillerRobot.isUnlocked(),
        locatedRackId,
        actionCtx,
        objective,
        playerPose: pose,
        minimap: {
          player: pose,
          customers: customers.map((c) => ({ x: c.group.position.x, z: c.group.position.z, state: c.state })),
          cleaner: { x: cleaningRobot.group.position.x, z: cleaningRobot.group.position.z },
          stocker: stockerRobot.isUnlocked() ? { x: stockerRobot.group.position.x, z: stockerRobot.group.position.z } : null,
          biller: autoBillerRobot.isUnlocked() ? { x: autoBillerRobot.group.position.x, z: autoBillerRobot.group.position.z } : null,
          lowRacks: Object.values(racksMap).filter((r) => r.hasLowStock()).map((r) => r.rackId),
          locatedRackId,
        },
      };

      window.__TIRO_MART__ = {
        player: { x: Number(pose.x.toFixed(2)), y: Number(pose.y.toFixed(2)), z: Number(pose.z.toFixed(2)), yaw: Number(pose.yaw.toFixed(2)) },
        level: lv.level,
        served,
        targetCustomers: lv.targetCustomers,
        sales: revenue,
        rating: Number(rating.toFixed(1)),
        streak,
        supply: playerSupply,
        maxSupply: MAX_PLAYER_SUPPLY,
        cleanliness,
        guidesCount,
        refillsCount,
        unhappyCount,
        customersCount: customers.length,
        queuedCount,
        lowStockCount,
        stockerUnlocked: stockerRobot.isUnlocked(),
        autoBillerUnlocked: autoBillerRobot.isUnlocked(),
        objective,
      };

      callbacks.onHudUpdate?.(hudPayload);
    },
  };
}
