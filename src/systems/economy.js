/**
 * Pure, unit-testable wholesale order validation and store-hours helpers.
 */

export function validateWholesaleOrder({
  cartItems,
  money,
  level,
  storageCapacity,
  usedStorage,
  pendingUnits,
  discount = 1.0,
  productsByName,
}) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return { valid: false, reason: 'Select at least one product to order.' };
  }

  let totalCost = 0;
  let totalUnits = 0;
  const normalized = [];

  for (const row of cartItems) {
    const qty = Math.floor(Number(row?.qty) || 0);
    if (qty <= 0) {
      return { valid: false, reason: `Invalid quantity for ${row?.productName || 'item'}.` };
    }
    const prod = productsByName instanceof Map ? productsByName.get(row.productName) : productsByName?.[row.productName];
    if (!prod) {
      return { valid: false, reason: `Unknown product: ${row?.productName}.` };
    }
    if ((prod.unlockLevel || 1) > level) {
      return { valid: false, reason: `${prod.name} unlocks at Level ${prod.unlockLevel}.` };
    }
    const unitCost = Math.max(1, Math.round((prod.wholesaleCost || 10) * discount));
    totalCost += unitCost * qty;
    totalUnits += qty;
    normalized.push({ productName: prod.name, qty, unitCost });
  }

  if (usedStorage + pendingUnits + totalUnits > storageCapacity) {
    const free = Math.max(0, storageCapacity - usedStorage - pendingUnits);
    return { valid: false, reason: `Not enough storage space (${free} free, need ${totalUnits}).` };
  }

  if (totalCost > money) {
    return { valid: false, reason: `Insufficient funds (need ₹${totalCost}, have ₹${money}).` };
  }

  return {
    valid: true,
    items: normalized,
    totalCost,
    totalUnits,
  };
}

export function isStoreOpenNow({ manualOverride = 'auto', openHour = 8, closeHour = 22, currentHour = 8 }) {
  if (manualOverride === 'open') return true;
  if (manualOverride === 'closed') return false;
  return currentHour >= openHour && currentHour < closeHour;
}
