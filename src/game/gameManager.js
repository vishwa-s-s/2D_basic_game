import * as THREE from 'three';
import {
  CHECKOUT,
  CUSTOMER_SPAWN_INTERVAL,
  ELEVATOR_ZONE,
  ENTRANCE,
  OPEN_SIGN_POS,
  QUICK_SUPPLY_PAD,
  RACK_LAYOUT,
  RECEIVING_BAY,
  SPILL_SPOTS,
  STORAGE_ROOM,
  SUPPLY_DOCK,
  computePath,
  getRackApproachPoint,
} from '../data/gameConfig.js';
import {
  PRODUCTS,
  RACK_ORDER,
  getProductByName,
  getProductsForLevel,
  sampleShoppingList,
} from '../data/productCatalog.js';
import {
  LEVEL_PLAN,
  MAX_LEVEL,
  RACK_UNLOCKS,
  STAFF_ROSTER,
  STORE_UPGRADES,
  getActiveQueueCapacity,
  getBoxUnitCapacity,
  getLevelInfo,
  getMaxPlayerSupply,
  getMaxShelfStock,
  getStorageCapacity,
  getWholesaleDiscount,
  getXpForNextLevel,
} from '../data/progressionData.js';
import { createCustomer } from '../entities/customer.js';
import { isStoreOpenNow, validateWholesaleOrder } from '../systems/economy.js';
import { clearSavedState, createDefaultSaveState, loadState, saveState } from '../systems/saveManager.js';
import { createBubbleSprite } from '../world/textures.js';
import * as sfx from '../audio/sfx.js';

const PRODUCTS_MAP = new Map(PRODUCTS.map((p) => [p.name, p]));

export function createGameManager(scene, store, racksMap, playerRobot, robotFleet, weatherSystem, pedestrianManager, callbacks) {
  const initialLoad = loadState();
  let hasSavedGame = initialLoad.found;
  let recoveredFromBackup = initialLoad.recoveredFromBackup;
  let state = initialLoad.state;
  let started = false;

  let paused = false;
  let speedMult = 1;
  let locatedRackId = '';
  let spawnTimer = 2.0;
  let spillTimer = 26.0;
  let nextCustomerId = 1;
  let nextSpillId = 1;
  let periodicSaveTimer = 0;
  let truckLeaveTimer = 0;
  let animT = 0;

  const customers = [];
  const spills = [];
  const deliveredBoxes = []; // [{ boxId, orderId, productName, qty }]

  const spillGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.03, 18);
  const spillMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72 });

  function getUsedStorage() {
    let total = 0;
    for (const qty of Object.values(state.storageStock)) total += qty;
    return total;
  }

  function getPendingOrderUnits() {
    let total = 0;
    for (const o of state.orders) {
      if (o.status === 'ordered' || o.status === 'in_transit' || o.status === 'delivered') {
        total += o.totalUnits || 0;
      }
    }
    return total;
  }

  function getCurrentStorageCapacity() {
    return getStorageCapacity(state.purchasedUpgrades, robotFleet.getStorageBonus() / 20);
  }

  function getMaxSupply() {
    return getMaxPlayerSupply(state.purchasedUpgrades);
  }

  function isStoreOpen() {
    return isStoreOpenNow({
      manualOverride: state.storeSettings.manualOverride,
      openHour: state.storeSettings.openHour,
      closeHour: state.storeSettings.closeHour,
      currentHour: weatherSystem.getHourFloat(),
    });
  }

  function buildOrderBoxes(order) {
    const cap = getBoxUnitCapacity(state.purchasedUpgrades);
    const out = [];
    let idx = 1;
    for (const item of order.items) {
      let rem = item.qty;
      while (rem > 0) {
        const take = Math.min(cap, rem);
        out.push({ boxId: `${order.id}-${idx++}`, orderId: order.id, productName: item.productName, qty: take });
        rem -= take;
      }
    }
    return out;
  }

  function rebuildWorldFromState(restoreFreshStocks = false) {
    // Clear active dynamic entities
    for (const c of customers) c.dispose();
    customers.length = 0;
    for (const sp of spills) scene.remove(sp.mesh);
    spills.length = 0;
    deliveredBoxes.length = 0;

    // Graphics & audio
    sfx.setMuted(!!state.graphics.muted);
    playerRobot.setTouchSensitivity(state.graphics.sensitivity);
    weatherSystem.setQuality(state.graphics.quality, state.graphics.weatherEffects);
    pedestrianManager.setQuality(state.graphics.quality);
    callbacks.onGraphicsChanged?.(state.graphics);

    // Store signs, floors, queue capacity & promotions
    store.setStoreName(state.storeSettings.storeName);
    store.setOpenSign(isStoreOpen());
    const f1 = state.unlockedFloors.includes(1);
    const f2 = state.unlockedFloors.includes(2);
    store.setFloorUnlocked(1, f1);
    store.setFloorUnlocked(2, f2);
    playerRobot.setFloor1Unlocked(f1);
    store.setQueueCapacity(getActiveQueueCapacity(state.purchasedUpgrades));
    store.setSpecialOffersVisible(state.purchasedUpgrades.includes('special_offers'));

    // Robot fleet sync
    robotFleet.syncFromState(state.staff);

    // Weather restore
    weatherSystem.restoreState({
      day: state.day,
      timeMinutes: state.timeMinutes,
      weather: state.weather.current,
      seasonIndex: state.weather.seasonIndex,
      timerSec: state.weather.timerSec,
    });

    // Racks, slot locks, max stock & cold displays
    const maxShelf = getMaxShelfStock(state.purchasedUpgrades);
    const hasCold = state.purchasedUpgrades.includes('freezer_section')
      ? 'freeze'
      : state.purchasedUpgrades.includes('refrigerated_display')
        ? 'chill'
        : 'none';

    for (const rid of RACK_ORDER) {
      const rack = racksMap[rid];
      const meta = RACK_UNLOCKS[rid] || { minLevel: 1, cost: 0 };
      const unlocked = state.unlockedRacks.includes(rid);
      rack.setMaxStock(maxShelf);
      rack.setRackUnlocked(unlocked, meta.minLevel, meta.cost);
      if (rid === 'D1') rack.setColdEffect(hasCold);

      for (const s of rack.getSlots()) {
        const slotOpen = unlocked && s.unlockLevel <= state.level;
        s.setUnlocked(slotOpen);
        if (slotOpen) {
          if (!restoreFreshStocks && typeof state.shelfStocks[s.slotKey] === 'number') {
            s.setStock(state.shelfStocks[s.slotKey]);
          } else {
            s.setStock(Math.min(maxShelf, 3));
          }
        }
      }
    }

    // Reconstruct delivered physical boxes on Receiving Bay
    for (const o of state.orders) {
      if (o.status === 'delivered') {
        const allBoxes = buildOrderBoxes(o);
        const kept = o.boxIds && o.boxIds.length > 0 ? allBoxes.filter((b) => o.boxIds.includes(b.boxId)) : allBoxes;
        for (const bx of kept) {
          if (state.carriedBox && bx.boxId === state.carriedBox.boxId) continue;
          deliveredBoxes.push(bx);
        }
      }
    }
    store.setDeliveryBoxes(deliveredBoxes);
    store.setStorageFillRatio(getUsedStorage() / Math.max(1, getCurrentStorageCapacity()));

    // Player pose, supply & carried box
    playerRobot.setPose(state.playerPose);
    playerRobot.setSupplyVisual(state.playerSupply, getMaxSupply());
    playerRobot.setCarriedBox(state.carriedBox);
  }

  function snapshotDynamicState() {
    const pose = playerRobot.getPose();
    state.playerPose = {
      x: Number(pose.x.toFixed(2)),
      y: Number(pose.y.toFixed(2)),
      z: Number(pose.z.toFixed(2)),
      yaw: Number(pose.yaw.toFixed(3)),
      pitch: Number(pose.pitch.toFixed(3)),
      floor: pose.floor || 0,
    };
    state.day = weatherSystem.getDay();
    state.timeMinutes = Number(weatherSystem.getTimeMinutes().toFixed(2));
    state.weather = {
      current: weatherSystem.getWeather(),
      seasonIndex: weatherSystem.getState().seasonIndex,
      timerSec: Number(weatherSystem.getState().timerSec.toFixed(1)),
    };
    state.storeSettings.signOpen = isStoreOpen();

    const snapStocks = {};
    for (const r of Object.values(racksMap)) {
      for (const s of r.getSlots()) {
        if (s.isUnlocked()) snapStocks[s.slotKey] = s.getStock();
      }
    }
    state.shelfStocks = snapStocks;
  }

  function saveNow(reason = 'manual') {
    if (!started && reason !== 'init') return false;
    snapshotDynamicState();
    const res = saveState(state);
    if (res.ok) hasSavedGame = true;
    return res.ok;
  }

  // Register lifecycle save hooks so closing/switching apps flushes state immediately
  window.__tiroMartFlushSave = (reason) => saveNow(reason || 'lifecycle');
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveNow('visibilityHidden');
  });
  window.addEventListener('pagehide', () => saveNow('pagehide'));
  window.addEventListener('beforeunload', () => saveNow('beforeunload'));

  function getUnlockedShoppableProducts() {
    const list = [];
    const seen = new Set();
    for (const rid of state.unlockedRacks) {
      const rack = racksMap[rid];
      if (!rack || !rack.isUnlocked()) continue;
      for (const s of rack.getSlots()) {
        if (s.isUnlocked() && !seen.has(s.productName)) {
          seen.add(s.productName);
          list.push(s.product);
        }
      }
    }
    return list;
  }

  function getLiveStockSummary(productName) {
    let shelf = 0;
    let maxShelf = getMaxShelfStock(state.purchasedUpgrades);
    let unlocked = false;
    for (const r of Object.values(racksMap)) {
      const slot = r.findSlotForProduct(productName);
      if (slot) {
        unlocked = slot.isUnlocked();
        shelf = slot.getStock();
        maxShelf = slot.maxStock;
        break;
      }
    }
    return {
      stock: shelf,
      maxStock: maxShelf,
      storage: state.storageStock[productName] || 0,
      unlocked,
    };
  }

  function awardXp(baseAmount) {
    if (state.level >= MAX_LEVEL) return;
    const gain = Math.round(baseAmount * robotFleet.getXpBonusMultiplier());
    state.xp += gain;
    let leveled = false;
    while (state.level < MAX_LEVEL && state.xp >= getXpForNextLevel(state.level)) {
      state.level++;
      state.servedThisLevel = 0;
      leveled = true;
      // Reveal newly unlocked product rows on already-unlocked racks & grant small starter stock
      const newProds = getProductsForLevel(state.level);
      for (const np of newProds) {
        if (state.unlockedRacks.includes(np.rack)) {
          const rack = racksMap[np.rack];
          const maxShelf = getMaxShelfStock(state.purchasedUpgrades);
          for (const s of rack.getSlots()) {
            if (s.productName === np.name) {
              s.setUnlocked(true);
              s.setStock(Math.min(maxShelf, 2));
            }
          }
          state.storageStock[np.name] = (state.storageStock[np.name] || 0) + 4;
        }
      }
    }
    if (leveled) {
      const info = getLevelInfo(state.level);
      sfx.playLevelUp();
      callbacks.onToast?.(`🎉 LEVEL ${state.level}: ${info.title}! Check Unlocks!`);
      saveNow('levelUp');
    }
  }

  function getQueuedCustomers() {
    return customers.filter((c) => c.state === 'AT_CHECKOUT').sort((a, b) => a.queueSlotIndex - b.queueSlotIndex);
  }

  function getCleanliness() {
    return Math.max(40, 100 - spills.length * 25);
  }

  function refillSlotFromInventory(rackId, slotKey, silent = false) {
    const rack = racksMap[rackId];
    const slot = rack?.getSlot(slotKey);
    if (!slot || !slot.isUnlocked()) return false;
    const needed = slot.maxStock - slot.getStock();
    if (needed <= 0) {
      if (!silent) callbacks.onToast?.(`${slot.productName} shelf is already full!`);
      return false;
    }

    let added = 0;
    // 1. Prefer carried delivery box if matching product
    if (state.carriedBox && state.carriedBox.productName === slot.productName && state.carriedBox.qty > 0) {
      const take = Math.min(needed, state.carriedBox.qty);
      added += rack.refillSlot(slotKey, take);
      state.carriedBox.qty -= take;
      if (state.carriedBox.qty <= 0) {
        markBoxReceived(state.carriedBox.orderId, state.carriedBox.boxId);
        state.carriedBox = null;
        playerRobot.setCarriedBox(null);
      } else {
        playerRobot.setCarriedBox(state.carriedBox);
      }
    }

    // 2. Draw remaining from Storage Room inventory
    const stillNeed = slot.maxStock - slot.getStock();
    const inStorage = state.storageStock[slot.productName] || 0;
    if (stillNeed > 0 && inStorage > 0) {
      const take = Math.min(stillNeed, inStorage);
      added += rack.refillSlot(slotKey, take);
      state.storageStock[slot.productName] = inStorage - take;
      if (state.storageStock[slot.productName] <= 0) delete state.storageStock[slot.productName];
    }

    if (added > 0) {
      state.refillsCount++;
      store.setStorageFillRatio(getUsedStorage() / Math.max(1, getCurrentStorageCapacity()));
      playerRobot.triggerActionPulse();
      sfx.playRestock();
      awardXp(6);
      if (locatedRackId === rackId) clearBeacon();
      if (!silent) {
        callbacks.onToast?.(`Refilled ${slot.productName} (+${added} → ${slot.getStock()}/${slot.maxStock})`);
      }
      saveNow('refill');
      return true;
    }

    if (!silent) {
      callbacks.onToast?.(`Out of ${slot.productName} in Storage! Order from Supplier.`);
    }
    return false;
  }

  function markBoxReceived(orderId, boxId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    if (Array.isArray(order.boxIds)) {
      order.boxIds = order.boxIds.filter((id) => id !== boxId);
      if (order.boxIds.length === 0) order.status = 'received';
    } else {
      order.status = 'received';
    }
  }

  function storeCarriedBox() {
    if (!state.carriedBox) return false;
    const b = state.carriedBox;
    state.storageStock[b.productName] = (state.storageStock[b.productName] || 0) + b.qty;
    markBoxReceived(b.orderId, b.boxId);
    state.carriedBox = null;
    playerRobot.setCarriedBox(null);
    playerRobot.triggerActionPulse();
    store.setStorageFillRatio(getUsedStorage() / Math.max(1, getCurrentStorageCapacity()));
    sfx.playRestock();
    awardXp(8);
    callbacks.onToast?.(`Stored ${b.qty}× ${b.productName} in Storage Room!`);
    saveNow('storeBox');
    return true;
  }

  function clearBeacon() {
    if (locatedRackId && racksMap[locatedRackId]) racksMap[locatedRackId].setBeacon(false);
    locatedRackId = '';
  }

  function guideCustomer(cust, actor = 'Player') {
    if (!cust || cust.state !== 'NEEDS_HELP') return false;
    const it = cust.currentItem();
    if (!it) return false;
    const tip = Math.round(15 * cust.tipMult);
    state.money += tip;
    state.totalRevenue += tip;
    state.guidesCount++;
    state.rating = Math.min(5.0, state.rating + 0.1);
    cust.boostPatience(cust.maxPatience * 0.55);
    cust.celebrate();
    cust.state = 'WALKING_TO_RACK';
    cust.setBubble(`Thanks! → ${it.rack} (+₹${tip})`, '#15803d', '#86efac');
    cust.path = computePath(cust.group.position, getRackApproachPoint(it.rack, it.targetSide));
    if (actor === 'Player') playerRobot.triggerActionPulse();
    sfx.playAssist();
    awardXp(10);
    callbacks.onToast?.(`${actor} guided ${cust.archetype} to ${it.name} (+₹${tip})`);
    saveNow('guide');
    return true;
  }

  function billNextCustomer(actorName = null, extraTipRatio = 0) {
    const queued = getQueuedCustomers();
    if (!queued.length) return false;
    const cust = queued[0];
    const ratio = cust.getPatienceRatio();
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const streakMult = state.streak >= 5 ? 3 : state.streak >= 3 ? 2 : 1;

    let orderValue = cust.totalPrice;
    if (state.purchasedUpgrades.includes('loyalty_system')) orderValue *= 1.2;
    if (state.purchasedUpgrades.includes('special_offers')) orderValue *= 1.12;
    if (state.purchasedUpgrades.includes('refrigerated_display') && cust.collectedItems.some((i) => i.category === 'Drinks')) {
      orderValue *= 1.1;
    }
    if (state.purchasedUpgrades.includes('freezer_section') && cust.collectedItems.some((i) => i.rack === 'D1')) {
      orderValue *= 1.05;
    }
    if (state.unlockedFloors.includes(1)) extraTipRatio += 0.15;

    const fastTip = ratio > 0.4 ? Math.round((10 * cust.tipMult * streakMult) + orderValue * extraTipRatio) : 0;
    const total = Math.round(orderValue) + fastTip;

    cust.state = 'EXITING';
    cust.queueSlotIndex = -1;
    cust.markPaid();
    cust.celebrate();
    cust.setBubble(fastTip > 0 ? `✓ Paid ₹${total}!` : `✓ Paid ₹${total}`, '#15803d', '#86efac');
    cust.path = computePath(cust.group.position, ENTRANCE.exitTarget);

    const remaining = customers.filter((c) => c.state === 'AT_CHECKOUT' && c.id !== cust.id).sort((a, b) => a.queueSlotIndex - b.queueSlotIndex);
    remaining.forEach((rc, idx) => {
      rc.queueSlotIndex = idx;
      rc.state = 'WALKING_TO_CHECKOUT';
      rc.path = computePath(rc.group.position, CHECKOUT.queueSlots[idx]);
    });

    state.servedTotal++;
    state.servedThisLevel++;
    state.money += total;
    state.totalRevenue += total;
    state.rating = Math.min(5.0, state.rating + (ratio > 0.45 ? 0.1 : 0.05));
    store.animateCheckoutScan();
    if (!actorName) playerRobot.triggerActionPulse();
    sfx.playCheckout();
    awardXp(18);
    callbacks.onToast?.(`${actorName || 'Billed'} ${cust.archetype} #${cust.id} (+₹${total})`);
    saveNow('bill');
    return true;
  }

  function cleanSpill(spillId, actorName = null) {
    const idx = spills.findIndex((s) => s.id === spillId);
    if (idx < 0) return false;
    const sp = spills[idx];
    scene.remove(sp.mesh);
    spills.splice(idx, 1);
    state.cleansCount++;
    state.money += 5;
    state.totalRevenue += 5;
    sfx.playClean();
    awardXp(5);
    callbacks.onToast?.(actorName ? `${actorName} scrubbed spill! (+₹5)` : 'Aisle spill cleaned! (+₹5)');
    saveNow('clean');
    return true;
  }

  function unlockRack(rackId) {
    if (state.unlockedRacks.includes(rackId)) return false;
    const meta = RACK_UNLOCKS[rackId];
    if (!meta) return false;
    if (state.level < meta.minLevel) {
      callbacks.onToast?.(`${meta.label} requires Level ${meta.minLevel}.`);
      return false;
    }
    if (state.money < meta.cost) {
      callbacks.onToast?.(`Need ₹${meta.cost} to unlock ${meta.label}.`);
      return false;
    }
    state.money -= meta.cost;
    state.totalExpenses += meta.cost;
    state.unlockedRacks.push(rackId);

    const rack = racksMap[rackId];
    rack.setRackUnlocked(true, meta.minLevel, meta.cost);
    const maxShelf = getMaxShelfStock(state.purchasedUpgrades);
    for (const s of rack.getSlots()) {
      if (s.unlockLevel <= state.level) {
        s.setUnlocked(true);
        s.setStock(Math.min(maxShelf, 2));
        state.storageStock[s.productName] = (state.storageStock[s.productName] || 0) + 4;
      }
    }
    store.setStorageFillRatio(getUsedStorage() / Math.max(1, getCurrentStorageCapacity()));
    sfx.playLevelUp();
    awardXp(25);
    callbacks.onToast?.(`Unlocked ${meta.label}!`);
    saveNow('unlockRack');
    return true;
  }

  function purchaseUpgrade(upgradeId) {
    if (state.purchasedUpgrades.includes(upgradeId)) return false;
    const up = STORE_UPGRADES.find((u) => u.id === upgradeId);
    if (!up) return false;
    if (state.level < up.minLevel) {
      callbacks.onToast?.(`${up.name} requires Level ${up.minLevel}.`);
      return false;
    }
    if (state.money < up.cost) {
      callbacks.onToast?.(`Need ₹${up.cost} for ${up.name}.`);
      return false;
    }
    state.money -= up.cost;
    state.totalExpenses += up.cost;
    state.purchasedUpgrades.push(upgradeId);

    if (upgradeId === 'floor_1') {
      if (!state.unlockedFloors.includes(1)) state.unlockedFloors.push(1);
      store.setFloorUnlocked(1, true);
      playerRobot.setFloor1Unlocked(true);
    } else if (upgradeId === 'floor_2') {
      if (!state.unlockedFloors.includes(2)) state.unlockedFloors.push(2);
      store.setFloorUnlocked(2, true);
    } else if (upgradeId === 'bulk_shelves') {
      Object.values(racksMap).forEach((r) => r.setMaxStock(6));
    } else if (upgradeId === 'refrigerated_display') {
      racksMap.D1?.setColdEffect('chill');
    } else if (upgradeId === 'freezer_section') {
      racksMap.D1?.setColdEffect('freeze');
    } else if (upgradeId === 'queue_capacity') {
      store.setQueueCapacity(6);
    } else if (upgradeId === 'special_offers') {
      store.setSpecialOffersVisible(true);
    } else if (upgradeId === 'storage_room_2') {
      state.storageLevel = Math.max(state.storageLevel, 2);
    } else if (upgradeId === 'storage_room_3') {
      state.storageLevel = Math.max(state.storageLevel, 3);
    } else if (upgradeId === 'storage_room_4') {
      state.storageLevel = 4;
    }

    store.setStorageFillRatio(getUsedStorage() / Math.max(1, getCurrentStorageCapacity()));
    sfx.playLevelUp();
    awardXp(22);
    callbacks.onToast?.(`Purchased ${up.name}!`);
    saveNow('upgrade');
    return true;
  }

  function hireOrUpgradeStaff(staffId) {
    const def = STAFF_ROSTER.find((s) => s.id === staffId);
    if (!def) return false;
    const cur = state.staff[staffId] || { hired: false, tier: 0 };
    if (state.level < def.minLevel) {
      callbacks.onToast?.(`${def.name} unlocks at Level ${def.minLevel}.`);
      return false;
    }
    const cost = !cur.hired ? def.hireCost : def.upgradeCosts[cur.tier - 1];
    if (!cost) {
      callbacks.onToast?.(`${def.name} is already MAX tier!`);
      return false;
    }
    if (state.money < cost) {
      callbacks.onToast?.(`Need ₹${cost} for ${def.name}.`);
      return false;
    }
    state.money -= cost;
    state.totalExpenses += cost;
    state.staff[staffId] = { hired: true, tier: cur.hired ? cur.tier + 1 : 1 };
    robotFleet.syncFromState(state.staff);
    sfx.playLevelUp();
    awardXp(20);
    callbacks.onToast?.(`${cur.hired ? 'Upgraded' : 'Hired'} ${def.name} (Tier ${state.staff[staffId].tier})!`);
    saveNow('staff');
    return true;
  }

  function placeWholesaleOrder(cartItems) {
    const check = validateWholesaleOrder({
      cartItems,
      money: state.money,
      level: state.level,
      storageCapacity: getCurrentStorageCapacity(),
      usedStorage: getUsedStorage(),
      pendingUnits: getPendingOrderUnits(),
      discount: getWholesaleDiscount(state.purchasedUpgrades),
      productsByName: PRODUCTS_MAP,
    });
    if (!check.valid) {
      callbacks.onToast?.(check.reason);
      return check;
    }

    // Deduct money strictly ONCE per order
    state.money -= check.totalCost;
    state.totalExpenses += check.totalCost;

    const etaBase = 16 + Math.min(20, check.totalUnits * 0.8);
    const eta = Math.max(8, Math.round(etaBase * weatherSystem.getDeliveryTimeMultiplier() * robotFleet.getDeliveryEtaMultiplier()));

    const order = {
      id: state.nextOrderId++,
      status: 'ordered',
      items: check.items,
      totalCost: check.totalCost,
      totalUnits: check.totalUnits,
      remainingSec: eta,
      etaSec: eta,
      createdAt: Date.now(),
      boxIds: [],
    };
    state.orders.unshift(order);
    if (state.orders.length > 25) state.orders.length = 25;

    sfx.playRestock();
    callbacks.onToast?.(`Order #${order.id} placed (₹${order.totalCost}, ETA ${eta}s)`);
    saveNow('order');
    return { valid: true, order };
  }

  function claimEmergencyGrant() {
    if (state.money >= 100 || getUsedStorage() > 2 || getPendingOrderUnits() > 0) {
      callbacks.onToast?.('Emergency credit is only available when nearly broke & out of stock.');
      return false;
    }
    state.money += 300;
    callbacks.onToast?.('Emergency Supplier Credit: +₹300 granted!');
    saveNow('emergencyGrant');
    return true;
  }

  function toggleOpenSign() {
    const currentlyOpen = isStoreOpen();
    state.storeSettings.manualOverride = currentlyOpen ? 'closed' : 'open';
    state.storeSettings.signOpen = !currentlyOpen;
    store.setOpenSign(!currentlyOpen);
    sfx.playClick();
    callbacks.onToast?.(`Store is now ${!currentlyOpen ? 'OPEN' : 'CLOSED'} (manual override)`);
    saveNow('openSign');
    return !currentlyOpen;
  }

  function updateStoreSettings(patch) {
    if (typeof patch.storeName === 'string') {
      if (state.level < 2) {
        callbacks.onToast?.('Store name customization unlocks at Level 2.');
      } else {
        const clean = patch.storeName.trim().slice(0, 20) || 'TIRO MART';
        state.storeSettings.storeName = clean;
        store.setStoreName(clean);
      }
    }
    if (typeof patch.openHour === 'number' || typeof patch.closeHour === 'number') {
      if (state.level < 4) {
        callbacks.onToast?.('Store operating hours unlock at Level 4.');
      } else {
        if (typeof patch.openHour === 'number') state.storeSettings.openHour = Math.max(5, Math.min(14, patch.openHour));
        if (typeof patch.closeHour === 'number') state.storeSettings.closeHour = Math.max(15, Math.min(24, patch.closeHour));
      }
    }
    if (['auto', 'open', 'closed'].includes(patch.manualOverride)) {
      state.storeSettings.manualOverride = patch.manualOverride;
    }
    store.setOpenSign(isStoreOpen());
    saveNow('settings');
  }

  function updateGraphicsSettings(patch) {
    Object.assign(state.graphics, patch);
    sfx.setMuted(!!state.graphics.muted);
    playerRobot.setTouchSensitivity(state.graphics.sensitivity);
    weatherSystem.setQuality(state.graphics.quality, state.graphics.weatherEffects);
    pedestrianManager.setQuality(state.graphics.quality);
    callbacks.onGraphicsChanged?.(state.graphics);
    saveNow('graphics');
  }

  function getActionContext(target) {
    const queued = getQueuedCustomers();
    if (target?.interactableType === 'open_sign') {
      return {
        kind: 'open_sign',
        isOpen: isStoreOpen(),
        canAct: true,
        label: isStoreOpen() ? 'SET CLOSED' : 'SET OPEN',
      };
    }
    if (target?.interactableType === 'delivery_box') {
      return {
        kind: 'delivery_box',
        boxId: target.boxId,
        orderId: target.orderId,
        productName: target.productName,
        qty: target.qty,
        canAct: !state.carriedBox,
        label: state.carriedBox ? 'HANDS FULL' : `PICK UP ${target.productName}`,
      };
    }
    if (target?.interactableType === 'unlock_rack') {
      const meta = RACK_UNLOCKS[target.rackId];
      const eligible = meta && state.level >= meta.minLevel && state.money >= meta.cost;
      return {
        kind: 'unlock_rack',
        rackId: target.rackId,
        label: meta ? `UNLOCK ${target.rackId} (₹${meta.cost})` : 'LOCKED',
        minLevel: meta?.minLevel || 1,
        cost: meta?.cost || 0,
        canAct: !!eligible,
      };
    }
    if (target?.interactableType === 'unlock_upgrade') {
      const up = STORE_UPGRADES.find((u) => u.id === target.upgradeId);
      const eligible = up && state.level >= up.minLevel && state.money >= up.cost;
      return {
        kind: 'unlock_upgrade',
        upgradeId: target.upgradeId,
        name: up?.name || target.upgradeId,
        minLevel: up?.minLevel || 1,
        cost: up?.cost || 0,
        canAct: !!eligible,
        label: up ? `UNLOCK (₹${up.cost})` : 'LOCKED',
      };
    }
    if (target?.interactableType === 'elevator') {
      return { kind: 'elevator', canAct: true, label: 'RIDE ELEVATOR' };
    }
    if (target?.interactableType === 'supply_station') {
      if (state.carriedBox && target.stationName === SUPPLY_DOCK.label) {
        return { kind: 'store_box', canAct: true, label: `STORE ${state.carriedBox.productName}` };
      }
      return {
        kind: 'supply',
        stationName: target.stationName,
        canAct: state.playerSupply < getMaxSupply(),
        label: state.playerSupply < getMaxSupply() ? `RELOAD ${getMaxSupply()}/${getMaxSupply()}` : 'SUPPLY FULL',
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
        return { kind: 'billing', queueCount: queued.length, canAct: queued.length > 0, label: queued.length ? `BILL ₹${queued[0].totalPrice}` : 'NO QUEUE' };
      }
    }
    if (target?.interactableType === 'product_slot') {
      const r = racksMap[target.rackId];
      const slot = r?.getSlot(target.slotKey);
      if (slot && slot.isUnlocked()) {
        const needs = slot.getStock() < slot.maxStock;
        const hasBox = state.carriedBox?.productName === slot.productName && state.carriedBox.qty > 0;
        const inStor = state.storageStock[slot.productName] || 0;
        const canAct = needs && (hasBox || inStor > 0);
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
          storageQty: inStor,
          canAct,
          label: !needs ? `FULL (${slot.getStock()}/${slot.maxStock})` : canAct ? `REFILL ${slot.productName}` : 'ORDER STOCK',
        };
      }
    }
    if (target?.interactableType === 'billing_counter') {
      return { kind: 'billing', queueCount: queued.length, canAct: queued.length > 0, label: queued.length ? `BILL ₹${queued[0].totalPrice}` : 'NO QUEUE' };
    }
    if (target?.interactableType === 'spill') {
      return { kind: 'spill', spillId: target.spillId, canAct: true, label: 'CLEAN SPILL +₹5' };
    }
    const pose = playerRobot.getPose();
    if (queued.length > 0 && Math.hypot(pose.x - CHECKOUT.billingStandZone.x, pose.z - CHECKOUT.billingStandZone.z) <= CHECKOUT.billingStandZone.radius) {
      return { kind: 'billing', queueCount: queued.length, canAct: true, label: `BILL ₹${queued[0].totalPrice}` };
    }
    return null;
  }

  function computeObjective(pose) {
    const queued = getQueuedCustomers();
    let best = null;
    if (state.carriedBox) {
      best = { kind: 'store_box', text: `Store ${state.carriedBox.productName} box`, x: STORAGE_ROOM.dropPoint.x, z: STORAGE_ROOM.dropPoint.z };
    } else if (queued.length > 0) {
      best = { kind: 'billing', text: `${queued.length} waiting at Billing`, x: CHECKOUT.x + 1.6, z: CHECKOUT.z };
    } else if (deliveredBoxes.length > 0) {
      best = { kind: 'delivery', text: `${deliveredBoxes.length} box(es) at Receiving`, x: RECEIVING_BAY.x, z: RECEIVING_BAY.z };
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
      }
    }
    if (!best) return null;
    const dx = best.x - pose.x;
    const dz = best.z - pose.z;
    const targetAng = Math.atan2(-dx, -dz);
    const rel = ((targetAng - pose.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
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

  function spawnCustomer() {
    if (!isStoreOpen() || customers.length >= 6) return;
    const pool = getUnlockedShoppableProducts();
    if (!pool.length) return;
    const extra = state.purchasedUpgrades.includes('larger_carts') ? 2 : state.purchasedUpgrades.includes('shopping_baskets') ? 1 : 0;
    const list = sampleShoppingList(1 + Math.min(1, extra), 2 + extra, pool);
    const cust = createCustomer(nextCustomerId++, list, scene);
    const first = cust.currentItem();
    if (first) {
      cust.state = 'WALKING_TO_RACK';
      cust.path = computePath(cust.group.position, getRackApproachPoint(first.rack, first.targetSide));
    }
    customers.push(cust);
    sfx.playEnter();
    callbacks.onToast?.(`${cust.archetype} #${cust.id} entered for ${first ? first.name : 'items'}`);
  }

  function spawnSpill() {
    if (spills.length >= 2) return;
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
    spills.push({ id, x: spot.x, z: spot.z, mesh });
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
      const qCap = getActiveQueueCapacity(state.purchasedUpgrades);
      const usedSlots = new Set(customers.map((c) => c.queueSlotIndex));
      let slotIdx = 0;
      for (let i = 0; i < qCap; i++) {
        if (!usedSlots.has(i)) { slotIdx = i; break; }
      }
      cust.queueSlotIndex = slotIdx;
      cust.state = 'WALKING_TO_CHECKOUT';
      cust.setBubble(null);
      cust.path = computePath(cust.group.position, CHECKOUT.queueSlots[slotIdx]);
    }
  }

  function updateOrders(dt) {
    let anyTransit = false;
    let transitProgress = 0;
    let anyDelivered = false;
    for (const o of state.orders) {
      if (o.status === 'ordered' || o.status === 'in_transit') {
        o.remainingSec = Math.max(0, o.remainingSec - dt);
        const ratio = 1 - o.remainingSec / Math.max(1, o.etaSec);
        if (ratio >= 0.4 && o.status === 'ordered') {
          o.status = 'in_transit';
          callbacks.onToast?.(`🚚 Order #${o.id} truck is arriving!`);
          saveNow('orderTransit');
        }
        if (o.status === 'in_transit') {
          anyTransit = true;
          transitProgress = Math.max(transitProgress, (ratio - 0.4) / 0.6);
        }
        if (o.remainingSec <= 0) {
          o.status = 'delivered';
          const boxes = buildOrderBoxes(o);
          if (state.purchasedUpgrades.includes('auto_receiving')) {
            for (const bx of boxes) {
              state.storageStock[bx.productName] = (state.storageStock[bx.productName] || 0) + bx.qty;
            }
            o.status = 'received';
            o.boxIds = [];
            store.setStorageFillRatio(getUsedStorage() / Math.max(1, getCurrentStorageCapacity()));
            callbacks.onToast?.(`⚡ Auto-Receiving stored Order #${o.id}!`);
          } else {
            o.boxIds = boxes.map((b) => b.boxId);
            deliveredBoxes.push(...boxes);
            store.setDeliveryBoxes(deliveredBoxes);
            truckLeaveTimer = 4.0;
            callbacks.onToast?.(`📦 Order #${o.id} delivered at Receiving Bay!`);
          }
          saveNow('orderDelivered');
        }
      } else if (o.status === 'delivered') {
        anyDelivered = true;
      }
    }

    if (anyTransit) {
      store.setTruckState('arriving', transitProgress);
    } else if (anyDelivered && truckLeaveTimer <= 0) {
      store.setTruckState('parked', 1);
    } else if (truckLeaveTimer > 0) {
      truckLeaveTimer -= dt;
      store.setTruckState('leaving', 1 - Math.max(0, truckLeaveTimer) / 4.0);
    } else {
      store.setTruckState('hidden', 0);
    }
  }

  function updateCustomer(cust, dt, avoidAgents, patienceFactor) {
    const pose = playerRobot.getPose();
    const isMoving = cust.path.length > 0;
    let isReaching = false;
    let lookTarget = null;

    if (cust.state === 'NEEDS_HELP' || cust.state === 'WAITING_RESTOCK' || cust.state === 'AT_CHECKOUT') {
      cust.patience -= dt * patienceFactor;
      if (cust.patience <= 0) {
        cust.state = 'LEAVING_UNHAPPY';
        cust.queueSlotIndex = -1;
        cust.setBubble('Too slow! Leaving…', '#991b1b', '#fca5a5', false);
        cust.path = computePath(cust.group.position, ENTRANCE.exitTarget);
        state.streak = 0;
        state.unhappyCount++;
        state.rating = Math.max(1.0, state.rating - 0.2);
        callbacks.onToast?.(`${cust.archetype} #${cust.id} left unhappy!`);
      }
    }

    if (isMoving) {
      const stillMoving = cust.moveWithSteering(dt, avoidAgents);
      if (!stillMoving) {
        const it = cust.currentItem();
        if (cust.state === 'WALKING_TO_RACK' && it) {
          const slot = racksMap[it.rack]?.findSlotForProduct(it.name, it.targetSide);
          if (!slot || !slot.isUnlocked() || slot.getStock() <= 0) {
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
      } else if (cust.state === 'WALKING_TO_RACK' && !cust.helpRequestedOnce && cust.archetype === 'Browser' && cust.path.length === 1 && cust.group.position.z > -10) {
        const it = cust.currentItem();
        if (it && Math.random() < 0.7 * dt) {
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
      const slot = it ? racksMap[it.rack]?.findSlotForProduct(it.name, it.targetSide) : null;
      lookTarget = pose;
      cust.setBubble(`📦 Empty: ${it?.name}`, '#b91c1c', '#fde047', true, '#ef4444', cust.getPatienceRatio());
      if (slot && slot.isUnlocked() && slot.getStock() > 0) {
        if (cust.waitedForEmptyRack) {
          const tip = Math.round(10 * cust.tipMult);
          state.money += tip;
          state.totalRevenue += tip;
          state.rating = Math.min(5.0, state.rating + 0.05);
          cust.boostPatience(15);
          cust.waitedForEmptyRack = false;
          callbacks.onToast?.(`Saved sale for ${cust.archetype}! (+₹${tip})`);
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

  // Initial visual sync so the live store renders beautifully behind the Startup Overlay
  rebuildWorldFromState(false);

  return {
    getHasSave: () => hasSavedGame,
    getRecoveredFromBackup: () => recoveredFromBackup,
    getStartupSummary: () => ({
      level: state.level,
      day: state.day,
      money: state.money,
      storeName: state.storeSettings.storeName,
      clock: weatherSystem.formatClock(),
    }),
    continueGame() {
      started = true;
      paused = false;
      playerRobot.setUiBlocked(false);
      saveNow('continue');
      callbacks.onToast?.(recoveredFromBackup ? 'Recovered progress from backup save!' : `Welcome back to ${state.storeSettings.storeName}!`);
    },
    startNewGame() {
      clearSavedState();
      state = createDefaultSaveState();
      hasSavedGame = false;
      recoveredFromBackup = false;
      started = true;
      paused = false;
      spawnTimer = 2.0;
      rebuildWorldFromState(true);
      playerRobot.setUiBlocked(false);
      saveNow('init');
      callbacks.onToast?.('New store opened at Level 1!');
    },
    saveNow,
    getPickableCustomers: () => customers.map((c) => c.hitMesh),
    getPickableSpills: () => spills.map((s) => s.mesh),
    getLiveStockSummary,
    getRackSummary: (rackId) => racksMap[rackId]?.getFullRackSummary() || null,
    getStorageOverview: () => ({
      used: getUsedStorage(),
      capacity: getCurrentStorageCapacity(),
      pending: getPendingOrderUnits(),
      items: state.storageStock,
    }),
    refillSlotFromUi: (rackId, slotKey) => refillSlotFromInventory(rackId, slotKey, false),
    locateProduct(prod) {
      clearBeacon();
      locatedRackId = prod.rack;
      racksMap[locatedRackId]?.setBeacon(true);
      const ap = getRackApproachPoint(prod.rack, prod.side);
      playerRobot.faceWorldPoint(ap.x, ap.z);
      callbacks.onToast?.(`Beacon on ${prod.rack} (Side ${prod.side}, Row ${prod.row}) for ${prod.name}`);
    },
    focusObjective(obj) {
      if (obj) playerRobot.faceWorldPoint(obj.x, obj.z);
    },
    performInteraction(target) {
      if (!started) return false;
      const ctx = getActionContext(target);
      if (!ctx) return false;
      if (ctx.kind === 'open_sign') { toggleOpenSign(); return true; }
      if (ctx.kind === 'delivery_box') {
        if (state.carriedBox) { callbacks.onToast?.('Drop your current box in Storage first!'); return false; }
        const idx = deliveredBoxes.findIndex((b) => b.boxId === ctx.boxId);
        if (idx < 0) return false;
        const bx = deliveredBoxes.splice(idx, 1)[0];
        state.carriedBox = bx;
        playerRobot.setCarriedBox(bx);
        store.setDeliveryBoxes(deliveredBoxes);
        sfx.playPickup();
        callbacks.onToast?.(`Picked up ${bx.qty}× ${bx.productName} — take to Storage Room!`);
        saveNow('pickBox');
        return true;
      }
      if (ctx.kind === 'store_box') return storeCarriedBox();
      if (ctx.kind === 'supply') {
        if (state.playerSupply >= getMaxSupply()) return false;
        state.playerSupply = getMaxSupply();
        playerRobot.setSupplyVisual(state.playerSupply, getMaxSupply());
        playerRobot.triggerActionPulse();
        sfx.playRestock();
        callbacks.onToast?.(`Charge full (${state.playerSupply}/${getMaxSupply()})`);
        saveNow('supply');
        return true;
      }
      if (ctx.kind === 'unlock_rack') return unlockRack(ctx.rackId);
      if (ctx.kind === 'unlock_upgrade') return purchaseUpgrade(ctx.upgradeId);
      if (ctx.kind === 'elevator') {
        const curF = playerRobot.getPose().floor || 0;
        const floors = state.unlockedFloors;
        const nextIdx = (floors.indexOf(curF) + 1) % floors.length;
        playerRobot.teleportToFloor(floors[nextIdx]);
        sfx.playClick();
        callbacks.onToast?.(`Elevator → ${floors[nextIdx] === 0 ? 'Ground Floor' : `Floor ${floors[nextIdx]}`}`);
        saveNow('elevator');
        return true;
      }
      if (ctx.kind === 'guide_customer') {
        return guideCustomer(customers.find((c) => c.id === ctx.customerId), 'Player');
      }
      if (ctx.kind === 'product_slot') return refillSlotFromInventory(ctx.rackId, ctx.slotKey, false);
      if (ctx.kind === 'billing') return billNextCustomer(null, 0);
      if (ctx.kind === 'spill') {
        playerRobot.triggerActionPulse();
        return cleanSpill(ctx.spillId, null);
      }
      return false;
    },
    placeWholesaleOrder,
    claimEmergencyGrant,
    unlockRack,
    purchaseUpgrade,
    hireOrUpgradeStaff,
    updateStoreSettings,
    updateGraphicsSettings,
    toggleOpenSign,
    togglePause() { paused = !paused; },
    toggleSpeed() { speedMult = speedMult === 1 ? 2 : 1; },
    update(rawDt) {
      const dt = !started || paused ? 0 : Math.min(0.05, rawDt) * speedMult;
      animT += rawDt;

      // Auto-deposit carried box when walking directly into Storage Room
      const pose = playerRobot.getPose();
      if (started && state.carriedBox && pose.floor === 0 && pose.x < -9.8 && pose.z > 6.2) {
        storeCarriedBox();
      }
      if (started && state.playerSupply < getMaxSupply() && Math.hypot(pose.x - QUICK_SUPPLY_PAD.x, pose.z - QUICK_SUPPLY_PAD.z) <= QUICK_SUPPLY_PAD.radius) {
        state.playerSupply = getMaxSupply();
        playerRobot.setSupplyVisual(state.playerSupply, getMaxSupply());
      }

      if (dt > 0) {
        weatherSystem.update(dt);
        pedestrianManager.update(dt, animT);
        updateOrders(dt);

        const openNow = isStoreOpen();
        store.setOpenSign(openNow);

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = Math.round(CUSTOMER_SPAWN_INTERVAL / weatherSystem.getTurnoutMultiplier());
          if (openNow) spawnCustomer();
        }
        spillTimer -= dt;
        if (spillTimer <= 0) {
          spillTimer = 30 + Math.random() * 14;
          spawnSpill();
        }

        const waitingQueue = getQueuedCustomers();
        store.setConveyorItems(waitingQueue[0]?.collectedItems || []);

        robotFleet.update(dt, animT, {
          queuedCount: waitingQueue.length,
          spills,
          fasterCheckout: state.purchasedUpgrades.includes('faster_checkout'),
          fasterRestock: state.purchasedUpgrades.includes('faster_restock'),
          floor1Unlocked: state.unlockedFloors.includes(1),
          floor2Unlocked: state.unlockedFloors.includes(2),
          getStorageQty: (name) => state.storageStock[name] || 0,
          findLowestStockedSlot() {
            let best = null;
            let bestScore = Infinity;
            for (const r of Object.values(racksMap)) {
              for (const s of r.getLowStockSlots(2)) {
                if ((state.storageStock[s.productName] || 0) > 0 && s.getStock() < bestScore) {
                  bestScore = s.getStock();
                  best = { rack: r, slot: s };
                }
              }
            }
            return best;
          },
          onRobotRefillSlot: (rid, skey) => refillSlotFromInventory(rid, skey, true),
          onBillNext: (who, tipRatio) => billNextCustomer(who, tipRatio),
          onCleanSpill: (sid, who) => cleanSpill(sid, who),
          getNextDeliveredBox: () => deliveredBoxes[0] || null,
          onCargoDeliverBox(boxId) {
            const idx = deliveredBoxes.findIndex((b) => b.boxId === boxId);
            if (idx >= 0) {
              const bx = deliveredBoxes.splice(idx, 1)[0];
              state.storageStock[bx.productName] = (state.storageStock[bx.productName] || 0) + bx.qty;
              markBoxReceived(bx.orderId, bx.boxId);
              store.setDeliveryBoxes(deliveredBoxes);
              store.setStorageFillRatio(getUsedStorage() / Math.max(1, getCurrentStorageCapacity()));
              callbacks.onToast?.(`Cargo Bot stored ${bx.qty}× ${bx.productName}`);
              saveNow('cargoStore');
            }
          },
          getNeedyCustomer() {
            const c = customers.find((cu) => cu.state === 'NEEDS_HELP');
            return c ? { id: c.id, x: c.group.position.x, z: c.group.position.z } : null;
          },
          onGuideCustomer: (cid, who) => guideCustomer(customers.find((c) => c.id === cid), who),
          onMultiFloorEarn(amount) {
            state.money += amount;
            state.totalRevenue += amount;
          },
        });

        const cleanFactor = getCleanliness() >= 100 ? 0.8 : 1.0;
        const fleetAvoid = robotFleet.getAvoidPoints();
        for (let i = customers.length - 1; i >= 0; i--) {
          const c = customers[i];
          const avoid = [
            pose,
            ...fleetAvoid,
            ...customers.filter((o) => o.id !== c.id).map((o) => ({ x: o.group.position.x, z: o.group.position.z })),
          ];
          updateCustomer(c, dt, avoid, cleanFactor);
          if (c.state === 'DONE') {
            c.dispose();
            customers.splice(i, 1);
          }
        }

        periodicSaveTimer += rawDt;
        if (periodicSaveTimer >= 8.0) {
          periodicSaveTimer = 0;
          saveNow('periodic');
        }
      }

      let nearDoor = Math.hypot(pose.x - ENTRANCE.centerX, pose.z + 13.0) < 3.4;
      for (const c of customers) {
        if (Math.abs(c.group.position.z + 13.0) < 3.2 && Math.abs(c.group.position.x - ENTRANCE.centerX) < 3.6) {
          nearDoor = true;
          break;
        }
      }
      store.setCheckoutPrompt(getQueuedCustomers().length, animT);
      store.update(dt, nearDoor, animT);

      const lvInfo = getLevelInfo(state.level);
      const nextXp = getXpForNextLevel(state.level);
      const prevXp = lvInfo.xpRequired;
      const target = playerRobot.getTarget();
      const actionCtx = getActionContext(target);
      const openNow = isStoreOpen();
      const wMeta = weatherSystem.getWeatherMeta();
      const season = weatherSystem.getSeason();
      const lowStockCount = Object.values(racksMap).reduce((sum, r) => sum + r.getLowStockSlots(2).length, 0);

      const hudPayload = {
        started,
        hasSave: hasSavedGame,
        recoveredFromBackup,
        storeName: state.storeSettings.storeName,
        level: state.level,
        levelTitle: lvInfo.title,
        xp: state.xp,
        prevXp,
        nextXp,
        day: weatherSystem.getDay(),
        clock: weatherSystem.formatClock(),
        weatherLabel: wMeta.label,
        weatherIcon: wMeta.icon,
        seasonName: season.name,
        seasonIcon: season.icon,
        isOpen: openNow,
        money: state.money,
        totalRevenue: state.totalRevenue,
        totalExpenses: state.totalExpenses,
        profit: state.totalRevenue - state.totalExpenses,
        rating: state.rating,
        streak: state.streak,
        servedTotal: state.servedTotal,
        floor: pose.floor || 0,
        carriedBox: state.carriedBox,
        deliveredBoxCount: deliveredBoxes.length,
        orders: state.orders,
        storageUsed: getUsedStorage(),
        storageCapacity: getCurrentStorageCapacity(),
        pendingOrderUnits: getPendingOrderUnits(),
        unlockedRacks: state.unlockedRacks,
        purchasedUpgrades: state.purchasedUpgrades,
        unlockedFloors: state.unlockedFloors,
        staff: state.staff,
        storeSettings: state.storeSettings,
        graphics: state.graphics,
        lowStockCount,
        queuedCount: getQueuedCustomers().length,
        paused,
        speedMult,
        locatedRackId,
        actionCtx,
        targetedRackId: target?.rackId || null,
        objective: computeObjective(pose),
        discount: getWholesaleDiscount(state.purchasedUpgrades),
        zoomed: playerRobot.isZoomed(),
        minimap: {
          player: pose,
          customers: customers.map((c) => ({ x: c.group.position.x, z: c.group.position.z, state: c.state })),
          fleet: Object.values(robotFleet.getUnitPositions()).filter(Boolean),
          boxes: deliveredBoxes.length,
          unlockedRacks: state.unlockedRacks,
          lowRacks: Object.values(racksMap).filter((r) => r.hasLowStock()).map((r) => r.rackId),
          locatedRackId,
        },
      };

      window.__TIRO_MART__ = {
        started,
        storeName: state.storeSettings.storeName,
        level: state.level,
        xp: state.xp,
        day: hudPayload.day,
        clock: hudPayload.clock,
        weather: wMeta.label,
        isOpen: openNow,
        money: state.money,
        totalRevenue: state.totalRevenue,
        totalExpenses: state.totalExpenses,
        servedTotal: state.servedTotal,
        storageUsed: hudPayload.storageUsed,
        storageCapacity: hudPayload.storageCapacity,
        ordersCount: state.orders.length,
        deliveredBoxes: deliveredBoxes.length,
        unlockedRacks: [...state.unlockedRacks],
        hiredStaff: robotFleet.getHiredList().length,
        player: { x: Number(pose.x.toFixed(2)), y: Number(pose.y.toFixed(2)), z: Number(pose.z.toFixed(2)), floor: pose.floor || 0 },
        customersCount: customers.length,
        queuedCount: hudPayload.queuedCount,
      };

      callbacks.onHudUpdate?.(hudPayload);
    },
  };
}
