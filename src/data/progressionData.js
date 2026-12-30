/**
 * Complete 30-level TIRO MART progression, rack unlocks, purchasable upgrades,
 * and 11 hireable staff/robot definitions.
 */

export const MAX_LEVEL = 30;

function computeXpCurve() {
  const arr = [0];
  let total = 0;
  for (let lv = 2; lv <= MAX_LEVEL; lv++) {
    total += 40 * lv;
    arr.push(total);
  }
  return arr;
}

const XP_REQUIRED = computeXpCurve();

const RAW_PLAN = [
  [1, 'Starter Shop', 'K1/S1/D1 starter rows', '6 grocery staples, Service Robot, Supplier & Billing'],
  [2, 'Snacks Corner', 'S1 snack rows + Larger Boxes', 'Store Name customization unlocked'],
  [3, 'Cold Beverages', 'D1 bottle rows', 'Hire Human Biller (Checkout)'],
  [4, 'Staples & Bakery', 'K1 flour/rava & S1 crackers', 'Store Hours & interactive OPEN/CLOSED board'],
  [5, 'Fresh Produce', 'Unlock Vegetable Bay V1', 'Hire Cleaning Robot'],
  [6, 'Orchard Fruits', 'Unlock Fruit Bay F1', 'Shopping Baskets upgrade'],
  [7, 'Chilled Dairy', 'D1 milk & cold coffee rows', 'Refrigerated Display upgrade'],
  [8, 'Pulses & Grains', 'K1 dal rows expansion', 'Hire Restocking Robot'],
  [9, 'Oils & Spices', 'Unlock Spices & Oil Bay K2', 'Expanded Ground-Floor Storage'],
  [10, 'Breakfast Boom', 'Popcorn, Mango & juice rows', 'Floor 1 Mezzanine + Stairs'],
  [11, 'Aisle Tech', 'Guava & Wafers rows', 'Hire Stock Scanner Robot'],
  [12, 'Root Produce', 'Unlock Vegetable Bay V2', 'Larger Supplier Orders'],
  [13, 'Bulk Spice Care', 'K2 spice rows', 'Bulk Stock Shelves (4→6/slot)'],
  [14, 'Packaged Express', 'Murukku & Iced tea rows', 'Hire Cargo Robot'],
  [15, 'Chilled Treats', 'Apple juice & Coconut water', 'Freezer Section upgrade'],
  [16, 'Sweet & Tropical', 'Chocolate, Papaya, Pineapple', 'Faster Checkout upgrade'],
  [17, 'Premium Fruits', 'Watermelon, Grapes, Pomegranate', 'Hire Smart Cashier Robot'],
  [18, 'Kitchen Reserve', 'Garam masala, Mustard, Cardamom', 'Advanced Storage Room'],
  [19, 'Treats & Queues', 'Unlock Fruit Bay F2 (Nuts/Berries)', 'Improved Queue Capacity (4→6)'],
  [20, 'Upper Gallery', 'Unlock Vegetable Bay V3', 'Floor 2 + Elevator + Customer Assistant'],
  [21, 'Fresh Imports', 'F2 Kiwi & Pear rows', 'Larger Shopping Carts'],
  [22, 'Kitchen Greens', 'Unlock Vegetable Bay V4', 'Faster Restocking upgrades'],
  [23, 'Sorting Hub', 'F2 Muskmelon & Chikoo rows', 'Hire Inventory Sorting Robot'],
  [24, 'Gourd Harvest', 'Unlock Vegetable Bay V5', 'Automated Receiving Station'],
  [25, 'Seasonal Loyalty', 'F2 Peach & Plum rows', 'Customer Loyalty System'],
  [26, 'Multi-Floor Ops', 'Unlock Vegetable Bay V6', 'Hire Multi-Floor Transport Robot'],
  [27, 'Special Offers', 'F2 Lemon row & promos', 'Auto Price-Label Updates'],
  [28, 'Warehouse Max', 'V6 Spinach row', 'Expanded Warehouse Room'],
  [29, 'Elite Service', 'F2 Sweet lime row', 'Hire Advanced Service Robot'],
  [30, 'Grand Supermarket', 'F2 Dragon fruit (80/80!)', 'Hire Supervisor Robot'],
];

export const LEVEL_PLAN = RAW_PLAN.map(([level, title, shelfUnlock, featureUnlock]) => ({
  level,
  xpRequired: XP_REQUIRED[level - 1],
  title,
  shelfUnlock,
  featureUnlock,
}));

export const RACK_UNLOCKS = {
  K1: { minLevel: 1, cost: 0, label: 'Kitchen Staples K1' },
  S1: { minLevel: 1, cost: 0, label: 'Snacks Bay S1' },
  D1: { minLevel: 1, cost: 0, label: 'Drinks Bay D1' },
  V1: { minLevel: 5, cost: 260, label: 'Vegetable Bay V1' },
  F1: { minLevel: 6, cost: 340, label: 'Fruit Bay F1' },
  K2: { minLevel: 9, cost: 480, label: 'Spices & Oil Bay K2' },
  V2: { minLevel: 12, cost: 640, label: 'Root Produce Bay V2' },
  F2: { minLevel: 19, cost: 1100, label: 'Exotic Fruits Bay F2' },
  V3: { minLevel: 20, cost: 1200, label: 'Fresh Greens Bay V3' },
  V4: { minLevel: 22, cost: 1400, label: 'Crucifer Produce V4' },
  V5: { minLevel: 24, cost: 1600, label: 'Gourds Produce V5' },
  V6: { minLevel: 26, cost: 1800, label: 'Herbs & Peppers V6' },
};

export const STORE_UPGRADES = [
  { id: 'larger_boxes', minLevel: 2, cost: 180, name: 'Larger Delivery Boxes', desc: 'Supplier boxes hold 6 units instead of 4' },
  { id: 'shopping_baskets', minLevel: 6, cost: 400, name: 'Shopping Baskets', desc: 'Shoppers pick +1 extra item per visit' },
  { id: 'refrigerated_display', minLevel: 7, cost: 550, name: 'Refrigerated Display', desc: 'Chilled LED glow on D1 & +15% drink revenue' },
  { id: 'storage_room_2', minLevel: 9, cost: 850, name: 'Expanded Storage', desc: 'Ground-floor storage capacity 40 → 90' },
  { id: 'floor_1', minLevel: 10, cost: 1400, name: 'Floor 1 + Stairs', desc: 'Walkable mezzanine floor & +15% customer tips' },
  { id: 'larger_orders', minLevel: 12, cost: 950, name: 'Larger Supplier Orders', desc: '8 units per box & 10% wholesale discount' },
  { id: 'bulk_shelves', minLevel: 13, cost: 1200, name: 'Bulk Stock Shelves', desc: 'Shelf slot capacity increases 4 → 6' },
  { id: 'freezer_section', minLevel: 15, cost: 1450, name: 'Freezer Section', desc: 'Frost lighting on D1-B & +10% cold-item bonus' },
  { id: 'faster_checkout', minLevel: 16, cost: 1300, name: 'Faster Checkout', desc: '35% faster manual & automated billing' },
  { id: 'storage_room_3', minLevel: 18, cost: 1850, name: 'Advanced Storage Room', desc: 'Storage capacity 90 → 180' },
  { id: 'queue_capacity', minLevel: 19, cost: 1400, name: 'Expanded Queue', desc: 'Checkout queue increases from 4 → 6 slots' },
  { id: 'floor_2', minLevel: 20, cost: 2600, name: 'Floor 2 + Elevator', desc: 'Working glass elevator & +20% VIP shoppers' },
  { id: 'larger_carts', minLevel: 21, cost: 1750, name: 'Larger Shopping Carts', desc: 'Shoppers pick +2 extra items per visit' },
  { id: 'faster_restock', minLevel: 22, cost: 1900, name: 'Faster Restocking', desc: 'Robot cargo capacity 8 → 12 & quicker refills' },
  { id: 'auto_receiving', minLevel: 24, cost: 2400, name: 'Auto Receiving Station', desc: 'Delivered boxes automatically transfer to storage' },
  { id: 'loyalty_system', minLevel: 25, cost: 2500, name: 'Customer Loyalty System', desc: '+20% revenue on every billed order' },
  { id: 'special_offers', minLevel: 27, cost: 2200, name: 'Special Offers & Auto Tags', desc: 'Promo displays & +12% margin' },
  { id: 'storage_room_4', minLevel: 28, cost: 3000, name: 'Expanded Warehouse', desc: 'Storage capacity 180 → 320' },
];

export const STAFF_ROSTER = [
  { id: 'human_biller', name: 'Human Biller', icon: '🧑', color: '#8b5cf6', minLevel: 3, hireCost: 350, upgradeCosts: [450, 750], desc: 'Operates checkout counter automatically' },
  { id: 'cleaning_robot', name: 'Cleaning Robot', icon: '🧹', color: '#0ea5e9', minLevel: 5, hireCost: 500, upgradeCosts: [600, 950], desc: 'Patrols aisles & scrubs floor spills' },
  { id: 'restocking_robot', name: 'Restocking Robot', icon: '📦', color: '#f97316', minLevel: 8, hireCost: 850, upgradeCosts: [950, 1400], desc: 'Moves stock from Storage Room to shelves' },
  { id: 'stock_scanner', name: 'Stock Scanner Robot', icon: '📡', color: '#eab308', minLevel: 11, hireCost: 1100, upgradeCosts: [1200, 1700], desc: 'Scans aisles for low stock & +10% restock bonus' },
  { id: 'cargo_robot', name: 'Cargo Robot', icon: '🚜', color: '#64748b', minLevel: 14, hireCost: 1400, upgradeCosts: [1500, 2100], desc: 'Hauls outdoor delivery boxes into Storage' },
  { id: 'smart_cashier', name: 'Smart Cashier Robot', icon: '💳', color: '#a855f7', minLevel: 17, hireCost: 1800, upgradeCosts: [1900, 2600], desc: 'Rapid automated checkout & +5% tip bonus' },
  { id: 'customer_assistant', name: 'Customer Assistant Bot', icon: '🤖', color: '#38bdf8', minLevel: 20, hireCost: 2100, upgradeCosts: [2200, 3000], desc: 'Guides lost shoppers to target racks' },
  { id: 'inventory_sorter', name: 'Inventory Sorting Robot', icon: '🗂️', color: '#10b981', minLevel: 23, hireCost: 2400, upgradeCosts: [2500, 3400], desc: '-25% delivery ETA & +20/tier storage capacity' },
  { id: 'multifloor_transport', name: 'Multi-Floor Transport Bot', icon: '🛗', color: '#06b6d4', minLevel: 26, hireCost: 2900, upgradeCosts: [3000, 4000], desc: 'Upper-floor fulfillment bonus cycles' },
  { id: 'advanced_service', name: 'Advanced Service Robot', icon: '⚡', color: '#f59e0b', minLevel: 29, hireCost: 3600, upgradeCosts: [3800, 5000], desc: 'Multifunctional refill, clean & guide assist' },
  { id: 'supervisor_robot', name: 'Supervisor Robot', icon: '👑', color: '#facc15', minLevel: 30, hireCost: 4500, upgradeCosts: [4800, 6500], desc: 'Boosts all hired robots speed & +20% XP' },
];

export function getLevelInfo(level) {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, level));
  return LEVEL_PLAN[clamped - 1];
}

export function getXpForNextLevel(level) {
  if (level >= MAX_LEVEL) return LEVEL_PLAN[MAX_LEVEL - 1].xpRequired;
  return LEVEL_PLAN[level].xpRequired;
}

export function getStorageCapacity(purchasedUpgrades = [], sorterTier = 0) {
  let cap = 40;
  if (purchasedUpgrades.includes('storage_room_4')) cap = 320;
  else if (purchasedUpgrades.includes('storage_room_3')) cap = 180;
  else if (purchasedUpgrades.includes('storage_room_2')) cap = 90;
  return cap + sorterTier * 20;
}

export function getBoxUnitCapacity(purchasedUpgrades = []) {
  if (purchasedUpgrades.includes('larger_orders')) return 8;
  if (purchasedUpgrades.includes('larger_boxes')) return 6;
  return 4;
}

export function getMaxShelfStock(purchasedUpgrades = []) {
  return purchasedUpgrades.includes('bulk_shelves') ? 6 : 4;
}

export function getMaxPlayerSupply(purchasedUpgrades = []) {
  return purchasedUpgrades.includes('faster_restock') ? 12 : 8;
}

export function getActiveQueueCapacity(purchasedUpgrades = []) {
  return purchasedUpgrades.includes('queue_capacity') ? 6 : 4;
}

export function getWholesaleDiscount(purchasedUpgrades = []) {
  return purchasedUpgrades.includes('larger_orders') ? 0.9 : 1.0;
}
