/**
 * Atomic dual-persistence save manager for TIRO MART.
 * Writes through Android's native file-backed SaveBridge when available
 * (surviving force-stops & updates) and mirrors to localStorage with a
 * checksummed backup copy so corrupted writes never reset player progress.
 */

export const SCHEMA_VERSION = 2;
export const SAVE_KEY = 'tiromart_save_v2';
export const BACKUP_KEY = 'tiromart_save_v2_bak';

const STARTER_RACKS = ['K1', 'S1', 'D1'];
const STARTER_PRODUCTS = ['Rice', 'Wheat flour', 'Sugar', 'Salt', 'Biscuits', 'Mineral water'];
const STAFF_IDS = [
  'human_biller',
  'cleaning_robot',
  'restocking_robot',
  'stock_scanner',
  'cargo_robot',
  'smart_cashier',
  'customer_assistant',
  'inventory_sorter',
  'multifloor_transport',
  'advanced_service',
  'supervisor_robot',
];

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map((v) => stableStringify(v)).join(',') + ']';
  const keys = Object.keys(value).filter((k) => k !== 'checksum').sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
}

export function computeChecksum(payloadObj) {
  const str = stableStringify(payloadObj);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function createDefaultSaveState() {
  const staff = {};
  for (const sid of STAFF_IDS) {
    staff[sid] = { hired: false, tier: 0 };
  }
  const storageStock = {};
  for (const name of STARTER_PRODUCTS) {
    storageStock[name] = 5;
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    savedAt: Date.now(),
    checksum: '',
    level: 1,
    xp: 0,
    day: 1,
    timeMinutes: 480, // 08:00 AM
    money: 600,
    totalRevenue: 0,
    totalExpenses: 0,
    rating: 4.5,
    streak: 0,
    bestStreak: 0,
    servedTotal: 0,
    servedThisLevel: 0,
    refillsCount: 0,
    guidesCount: 0,
    cleansCount: 0,
    unhappyCount: 0,
    unlockedRacks: [...STARTER_RACKS],
    purchasedUpgrades: [],
    unlockedFloors: [0],
    storageLevel: 1,
    shelfStocks: {},
    storageStock,
    orders: [],
    nextOrderId: 1,
    carriedBox: null,
    playerSupply: 8,
    staff,
    storeSettings: {
      storeName: 'TIRO MART',
      openHour: 8,
      closeHour: 22,
      manualOverride: 'auto',
      signOpen: true,
    },
    weather: {
      current: 'sunny',
      seasonIndex: 0,
      timerSec: 110,
    },
    playerPose: {
      x: -8.6,
      y: 1.4,
      z: -10.2,
      yaw: -2.42,
      pitch: -0.04,
      floor: 0,
    },
    graphics: {
      quality: 'medium',
      shadows: true,
      weatherEffects: true,
      sensitivity: 1.0,
      muted: false,
    },
  };
}

export function validateSaveObject(obj) {
  if (!obj || typeof obj !== 'object') return false;
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion < 1) return false;
  if (typeof obj.level !== 'number' || !Number.isFinite(obj.level) || obj.level < 1 || obj.level > 30) return false;
  if (typeof obj.money !== 'number' || !Number.isFinite(obj.money) || obj.money < 0) return false;
  if (typeof obj.xp !== 'number' || !Number.isFinite(obj.xp) || obj.xp < 0) return false;
  if (obj.schemaVersion >= 2) {
    if (typeof obj.checksum !== 'string' || obj.checksum.length < 4) return false;
    const expected = computeChecksum(obj);
    if (obj.checksum !== expected) return false;
  }
  return true;
}

export function migrateSave(raw) {
  const def = createDefaultSaveState();
  if (!raw || typeof raw !== 'object') return def;

  const num = (v, fallback, min = -Infinity, max = Infinity) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;

  const staff = { ...def.staff };
  if (raw.staff && typeof raw.staff === 'object') {
    for (const sid of STAFF_IDS) {
      const entry = raw.staff[sid];
      if (entry && typeof entry === 'object') {
        staff[sid] = {
          hired: !!entry.hired,
          tier: entry.hired ? Math.max(1, Math.min(3, Math.round(num(entry.tier, 1, 1, 3)))) : 0,
        };
      }
    }
  }
  // Legacy v1 flag migration
  if (raw.stockerUnlocked && !staff.restocking_robot.hired) {
    staff.restocking_robot = { hired: true, tier: 1 };
  }
  if (raw.autoBillerUnlocked && !staff.smart_cashier.hired) {
    staff.smart_cashier = { hired: true, tier: 1 };
  }

  const unlockedRacks = Array.isArray(raw.unlockedRacks)
    ? Array.from(new Set([...STARTER_RACKS, ...raw.unlockedRacks.filter((x) => typeof x === 'string')]))
    : [...def.unlockedRacks];

  const unlockedFloors = Array.isArray(raw.unlockedFloors)
    ? Array.from(new Set([0, ...raw.unlockedFloors.filter((f) => f === 0 || f === 1 || f === 2)])).sort()
    : [0];

  const purchasedUpgrades = Array.isArray(raw.purchasedUpgrades)
    ? Array.from(new Set(raw.purchasedUpgrades.filter((u) => typeof u === 'string')))
    : [];

  const storageStock = {};
  const srcStorage = raw.storageStock && typeof raw.storageStock === 'object' ? raw.storageStock : def.storageStock;
  for (const [k, v] of Object.entries(srcStorage)) {
    const qty = Math.max(0, Math.round(num(v, 0, 0, 999)));
    if (qty > 0) storageStock[k] = qty;
  }

  const shelfStocks = {};
  if (raw.shelfStocks && typeof raw.shelfStocks === 'object') {
    for (const [k, v] of Object.entries(raw.shelfStocks)) {
      shelfStocks[k] = Math.max(0, Math.round(num(v, 0, 0, 12)));
    }
  }

  const orders = Array.isArray(raw.orders)
    ? raw.orders
        .filter((o) => o && typeof o === 'object' && Array.isArray(o.items) && o.items.length > 0)
        .map((o) => ({
          id: Math.max(1, Math.round(num(o.id, 1, 1, 1e9))),
          status: ['ordered', 'in_transit', 'delivered', 'received'].includes(o.status) ? o.status : 'ordered',
          items: o.items.map((it) => ({
            productName: String(it.productName || ''),
            qty: Math.max(1, Math.round(num(it.qty, 1, 1, 99))),
            unitCost: Math.max(1, num(it.unitCost, 10, 1, 99999)),
          })),
          totalCost: Math.max(0, num(o.totalCost, 0, 0, 1e9)),
          totalUnits: Math.max(1, Math.round(num(o.totalUnits, 1, 1, 999))),
          remainingSec: Math.max(0, num(o.remainingSec, 0, 0, 3600)),
          etaSec: Math.max(1, num(o.etaSec, 20, 1, 3600)),
          createdAt: num(o.createdAt, Date.now(), 0, 1e15),
          boxIds: Array.isArray(o.boxIds) ? o.boxIds.map((b) => String(b)) : [],
        }))
    : [];

  const ss = raw.storeSettings && typeof raw.storeSettings === 'object' ? raw.storeSettings : {};
  const cleanName = typeof ss.storeName === 'string' && ss.storeName.trim().length > 0
    ? ss.storeName.trim().slice(0, 20)
    : def.storeSettings.storeName;

  const w = raw.weather && typeof raw.weather === 'object' ? raw.weather : {};
  const p = raw.playerPose && typeof raw.playerPose === 'object' ? raw.playerPose : {};
  const g = raw.graphics && typeof raw.graphics === 'object' ? raw.graphics : {};

  return {
    schemaVersion: SCHEMA_VERSION,
    savedAt: num(raw.savedAt, Date.now(), 0, 1e15),
    checksum: '',
    level: Math.round(num(raw.level, def.level, 1, 30)),
    xp: Math.round(num(raw.xp, def.xp, 0, 1e9)),
    day: Math.round(num(raw.day, def.day, 1, 99999)),
    timeMinutes: num(raw.timeMinutes, def.timeMinutes, 0, 1439.9),
    money: Math.round(num(raw.money, def.money, 0, 1e9)),
    totalRevenue: Math.round(num(raw.totalRevenue, num(raw.revenue, 0, 0, 1e9), 0, 1e9)),
    totalExpenses: Math.round(num(raw.totalExpenses, 0, 0, 1e9)),
    rating: Number(num(raw.rating, def.rating, 1.0, 5.0).toFixed(2)),
    streak: Math.round(num(raw.streak, 0, 0, 9999)),
    bestStreak: Math.round(num(raw.bestStreak, 0, 0, 9999)),
    servedTotal: Math.round(num(raw.servedTotal, num(raw.served, 0, 0, 1e6), 0, 1e6)),
    servedThisLevel: Math.round(num(raw.servedThisLevel, 0, 0, 1e6)),
    refillsCount: Math.round(num(raw.refillsCount, 0, 0, 1e6)),
    guidesCount: Math.round(num(raw.guidesCount, 0, 0, 1e6)),
    cleansCount: Math.round(num(raw.cleansCount, 0, 0, 1e6)),
    unhappyCount: Math.round(num(raw.unhappyCount, 0, 0, 1e6)),
    unlockedRacks,
    purchasedUpgrades,
    unlockedFloors,
    storageLevel: Math.round(num(raw.storageLevel, def.storageLevel, 1, 4)),
    shelfStocks,
    storageStock,
    orders,
    nextOrderId: Math.max(1, Math.round(num(raw.nextOrderId, orders.length + 1, 1, 1e9))),
    carriedBox:
      raw.carriedBox && typeof raw.carriedBox === 'object' && raw.carriedBox.productName
        ? {
            productName: String(raw.carriedBox.productName),
            qty: Math.max(1, Math.round(num(raw.carriedBox.qty, 1, 1, 99))),
            orderId: num(raw.carriedBox.orderId, 0, 0, 1e9),
          }
        : null,
    playerSupply: Math.round(num(raw.playerSupply, def.playerSupply, 0, 16)),
    staff,
    storeSettings: {
      storeName: cleanName,
      openHour: Math.round(num(ss.openHour, def.storeSettings.openHour, 5, 14)),
      closeHour: Math.round(num(ss.closeHour, def.storeSettings.closeHour, 15, 24)),
      manualOverride: ['auto', 'open', 'closed'].includes(ss.manualOverride) ? ss.manualOverride : 'auto',
      signOpen: typeof ss.signOpen === 'boolean' ? ss.signOpen : true,
    },
    weather: {
      current: ['sunny', 'cloudy', 'rain', 'fog'].includes(w.current) ? w.current : 'sunny',
      seasonIndex: Math.round(num(w.seasonIndex, 0, 0, 3)),
      timerSec: num(w.timerSec, 110, 5, 600),
    },
    playerPose: {
      x: num(p.x, def.playerPose.x, -23.0, 23.0),
      y: num(p.y, def.playerPose.y, 1.0, 12.0),
      z: num(p.z, def.playerPose.z, -29.0, 12.4),
      yaw: num(p.yaw, def.playerPose.yaw, -100, 100),
      pitch: num(p.pitch, def.playerPose.pitch, -1.2, 1.2),
      floor: Math.round(num(p.floor, 0, 0, 2)),
    },
    graphics: {
      quality: ['low', 'medium', 'high'].includes(g.quality) ? g.quality : 'medium',
      shadows: typeof g.shadows === 'boolean' ? g.shadows : true,
      weatherEffects: typeof g.weatherEffects === 'boolean' ? g.weatherEffects : true,
      sensitivity: num(g.sensitivity, 1.0, 0.4, 2.0),
      muted: typeof g.muted === 'boolean' ? g.muted : false,
    },
  };
}

function resolveBackends(storageOverride) {
  const ls = storageOverride
    ? storageOverride.localStorage || storageOverride
    : typeof window !== 'undefined'
      ? window.localStorage
      : null;
  const nativeBridge = storageOverride
    ? storageOverride.nativeBridge || null
    : typeof window !== 'undefined' && window.TiroNativeSave
      ? window.TiroNativeSave
      : null;
  return { ls, nativeBridge };
}

function parseJsonSafe(str) {
  if (!str || typeof str !== 'string') return null;
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

export function saveState(stateObj, storageOverride = null) {
  const { ls, nativeBridge } = resolveBackends(storageOverride);
  const migrated = migrateSave(stateObj);
  migrated.schemaVersion = SCHEMA_VERSION;
  migrated.savedAt = Date.now();
  migrated.checksum = computeChecksum(migrated);
  const serialized = JSON.stringify(migrated);

  let nativeOk = false;
  if (nativeBridge && typeof nativeBridge.writeSave === 'function') {
    try {
      nativeOk = !!nativeBridge.writeSave(serialized);
    } catch {
      nativeOk = false;
    }
  }

  let lsOk = false;
  if (ls && typeof ls.setItem === 'function') {
    try {
      const prev = ls.getItem(SAVE_KEY);
      if (prev) {
        const parsedPrev = parseJsonSafe(prev);
        if (validateSaveObject(parsedPrev)) {
          ls.setItem(BACKUP_KEY, prev);
        }
      }
      ls.setItem(SAVE_KEY, serialized);
      lsOk = true;
    } catch {
      lsOk = false;
    }
  }

  return { ok: nativeOk || lsOk, nativeOk, lsOk, checksum: migrated.checksum, savedAt: migrated.savedAt };
}

export function loadState(storageOverride = null) {
  const { ls, nativeBridge } = resolveBackends(storageOverride);

  // 1. Android native file-backed SaveBridge (primary durable store)
  if (nativeBridge && typeof nativeBridge.readSave === 'function') {
    try {
      const rawStr = nativeBridge.readSave();
      const parsed = parseJsonSafe(rawStr);
      if (validateSaveObject(parsed)) {
        const migrated = migrateSave(parsed);
        return { found: true, recoveredFromBackup: false, source: 'native', state: migrated };
      }
    } catch {
      // Fall through to localStorage
    }
  }

  // 2. localStorage primary
  if (ls && typeof ls.getItem === 'function') {
    try {
      const primaryRaw = parseJsonSafe(ls.getItem(SAVE_KEY));
      if (validateSaveObject(primaryRaw)) {
        return { found: true, recoveredFromBackup: false, source: 'localStorage', state: migrateSave(primaryRaw) };
      }
    } catch {
      // Fall through to backup
    }

    // 3. localStorage backup recovery
    try {
      const backupRaw = parseJsonSafe(ls.getItem(BACKUP_KEY));
      if (validateSaveObject(backupRaw)) {
        const migrated = migrateSave(backupRaw);
        // Restore validated backup back into primary cleanly
        saveState(migrated, storageOverride);
        return { found: true, recoveredFromBackup: true, source: 'backup', state: migrated };
      }
    } catch {
      // Nothing recoverable
    }
  }

  return { found: false, recoveredFromBackup: false, source: 'default', state: createDefaultSaveState() };
}

export function clearSavedState(storageOverride = null) {
  const { ls, nativeBridge } = resolveBackends(storageOverride);
  if (nativeBridge && typeof nativeBridge.clearSave === 'function') {
    try {
      nativeBridge.clearSave();
    } catch {
      // ignore
    }
  }
  if (ls && typeof ls.removeItem === 'function') {
    try {
      ls.removeItem(SAVE_KEY);
      ls.removeItem(BACKUP_KEY);
    } catch {
      // ignore
    }
  }
}
