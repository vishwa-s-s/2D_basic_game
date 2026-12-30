export const RACK_ORDER = ['F1', 'F2', 'S1', 'D1', 'K1', 'K2', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];

export const CATEGORY_ORDER = ['All', 'Vegetables', 'Fruits', 'Snacks', 'Drinks', 'Kitchen groceries'];

export const CATEGORY_META = {
  Vegetables: { color: '#339e47', badge: 'VEGETABLES', short: 'Vegetables', rackCount: 6, productCount: 20 },
  Fruits: { color: '#f28529', badge: 'FRUITS', short: 'Fruits', rackCount: 2, productCount: 20 },
  Snacks: { color: '#e64742', badge: 'SNACKS', short: 'Snacks', rackCount: 1, productCount: 10 },
  Drinks: { color: '#2e8ae0', badge: 'DRINKS', short: 'Drinks', rackCount: 1, productCount: 10 },
  'Kitchen groceries': { color: '#c28529', badge: 'KITCHEN', short: 'Kitchen', rackCount: 2, productCount: 20 },
};

export const RACK_META = {
  V1: { id: 'V1', category: 'Vegetables', shortLabel: 'PRODUCE', note: 'Everyday roots & tomato staples (4 rows mirrored on both sides)' },
  V2: { id: 'V2', category: 'Vegetables', shortLabel: 'PRODUCE', note: 'Root vegetables & ginger (4 rows mirrored on both sides)' },
  V3: { id: 'V3', category: 'Vegetables', shortLabel: 'PRODUCE', note: 'Brinjal, okra & green beans (bulk mixed row 1, mirrored both sides)' },
  V4: { id: 'V4', category: 'Vegetables', shortLabel: 'PRODUCE', note: 'Cabbage, cauliflower & broccoli (bulk mixed row 1, mirrored both sides)' },
  V5: { id: 'V5', category: 'Vegetables', shortLabel: 'PRODUCE', note: 'Cucumber, bottle gourd & bitter gourd (bulk mixed row 1, mirrored both sides)' },
  V6: { id: 'V6', category: 'Vegetables', shortLabel: 'PRODUCE', note: 'Capsicum, green chilli & spinach (bulk mixed row 1, mirrored both sides)' },
  F1: { id: 'F1', category: 'Fruits', shortLabel: 'FRUIT', note: '10 tropical & orchard fruits (5 Side A + 5 Side B)' },
  F2: { id: 'F2', category: 'Fruits', shortLabel: 'FRUIT', note: '10 seasonal & citrus fruits (5 Side A + 5 Side B)' },
  S1: { id: 'S1', category: 'Snacks', shortLabel: 'SNACKS', note: '10 packaged snacks & treats (5 Side A + 5 Side B)' },
  D1: { id: 'D1', category: 'Drinks', shortLabel: 'DRINKS', note: '10 bottled & carton beverages (5 Side A + 5 Side B)' },
  K1: { id: 'K1', category: 'Kitchen groceries', shortLabel: 'STAPLES', note: '10 grains, flours, sugar, salt & dals (5 Side A + 5 Side B)' },
  K2: { id: 'K2', category: 'Kitchen groceries', shortLabel: 'SPICES', note: '10 spices, cooking oil & ghee (5 Side A + 5 Side B)' },
};

// Exact 30-level product unlock mapping for all 80 existing unique products.
// Level 1 starts with strictly 6 staple products across starter racks (K1, S1, D1).
const PRODUCT_UNLOCK_LEVEL = {
  // L1 (6)
  Rice: 1, 'Wheat flour': 1, Sugar: 1, Salt: 1, Biscuits: 1, 'Mineral water': 1,
  // L2 (3)
  Chips: 2, Cookies: 2, Namkeen: 2,
  // L3 (3)
  Cola: 3, 'Lemon soda': 3, 'Orange juice': 3,
  // L4 (3)
  Maida: 4, Rava: 4, Crackers: 4,
  // L5 (4)
  Potato: 5, Onion: 5, Tomato: 5, Garlic: 5,
  // L6 (3)
  Apple: 6, Banana: 6, Orange: 6,
  // L7 (2)
  Milk: 7, 'Cold coffee': 7,
  // L8 (4)
  'Toor dal': 8, 'Moong dal': 8, 'Urad dal': 8, 'Chana dal': 8,
  // L9 (4)
  'Cooking oil': 9, Ghee: 9, 'Turmeric powder': 9, 'Chilli powder': 9,
  // L10 (3)
  Popcorn: 10, 'Mango juice': 10, Mango: 10,
  // L11 (2)
  Guava: 11, Wafers: 11,
  // L12 (4)
  Carrot: 12, Beetroot: 12, Radish: 12, Ginger: 12,
  // L13 (3)
  'Coriander powder': 13, Cumin: 13, 'Black pepper': 13,
  // L14 (2)
  Murukku: 14, 'Iced tea': 14,
  // L15 (2)
  'Apple juice': 15, 'Coconut water': 15,
  // L16 (3)
  Chocolate: 16, Papaya: 16, Pineapple: 16,
  // L17 (3)
  Watermelon: 17, Grapes: 17, Pomegranate: 17,
  // L18 (3)
  'Garam masala': 18, 'Mustard seeds': 18, Cardamom: 18,
  // L19 (2)
  Nuts: 19, Strawberry: 19,
  // L20 (3)
  Brinjal: 20, Okra: 20, 'Green beans': 20,
  // L21 (2)
  Kiwi: 21, Pear: 21,
  // L22 (3)
  Cabbage: 22, Cauliflower: 22, Broccoli: 22,
  // L23 (2)
  Muskmelon: 23, Chikoo: 23,
  // L24 (3)
  Cucumber: 24, 'Bottle gourd': 24, 'Bitter gourd': 24,
  // L25 (2)
  Peach: 25, Plum: 25,
  // L26 (2)
  Capsicum: 26, 'Green chilli': 26,
  // L27 (1)
  Lemon: 27,
  // L28 (1)
  Spinach: 28,
  // L29 (1)
  'Sweet lime': 29,
  // L30 (1)
  'Dragon fruit': 30,
};

// Complete, exact 80-product catalog matching TIRO MART requirements.
const RAW_PRODUCTS = [
  // VEGETABLES (6 racks, 20 products)
  { name: 'Potato', category: 'Vegetables', rack: 'V1', side: 'A', row: 1, shapeType: 'produce_oval', c1: '#c2965c', c2: '#946b3d', mirrored: true, price: 35 },
  { name: 'Onion', category: 'Vegetables', rack: 'V1', side: 'A', row: 2, shapeType: 'produce_bulb', c1: '#b84775', c2: '#db9ead', mirrored: true, price: 42 },
  { name: 'Tomato', category: 'Vegetables', rack: 'V1', side: 'A', row: 3, shapeType: 'produce_round', c1: '#e62e29', c2: '#3d9433', mirrored: true, price: 38 },
  { name: 'Garlic', category: 'Vegetables', rack: 'V1', side: 'A', row: 4, shapeType: 'produce_garlic', c1: '#f0e6d6', c2: '#c2ad9e', mirrored: true, price: 60 },

  { name: 'Carrot', category: 'Vegetables', rack: 'V2', side: 'A', row: 1, shapeType: 'produce_taper', c1: '#f2701a', c2: '#389e33', mirrored: true, price: 48 },
  { name: 'Beetroot', category: 'Vegetables', rack: 'V2', side: 'A', row: 2, shapeType: 'produce_bulb', c1: '#8a1442', c2: '#429438', mirrored: true, price: 40 },
  { name: 'Radish', category: 'Vegetables', rack: 'V2', side: 'A', row: 3, shapeType: 'produce_taper', c1: '#f0ede6', c2: '#42a838', mirrored: true, price: 30 },
  { name: 'Ginger', category: 'Vegetables', rack: 'V2', side: 'A', row: 4, shapeType: 'produce_root', c1: '#cca161', c2: '#a37a42', mirrored: true, price: 55 },

  { name: 'Brinjal', category: 'Vegetables', rack: 'V3', side: 'A', row: 4, shapeType: 'produce_brinjal', c1: '#5c2480', c2: '#338a38', mirrored: true, price: 36 },
  { name: 'Okra', category: 'Vegetables', rack: 'V3', side: 'A', row: 3, shapeType: 'produce_pod', c1: '#47a338', c2: '#337a29', mirrored: true, price: 44 },
  { name: 'Green beans', category: 'Vegetables', rack: 'V3', side: 'A', row: 2, shapeType: 'produce_pod_thin', c1: '#57b842', c2: '#388a2e', mirrored: true, price: 52 },

  { name: 'Cabbage', category: 'Vegetables', rack: 'V4', side: 'A', row: 4, shapeType: 'produce_leaf_ball', c1: '#75c257', c2: '#b8e094', mirrored: true, price: 32 },
  { name: 'Cauliflower', category: 'Vegetables', rack: 'V4', side: 'A', row: 3, shapeType: 'produce_floret', c1: '#f0ebd6', c2: '#4da342', mirrored: true, price: 45 },
  { name: 'Broccoli', category: 'Vegetables', rack: 'V4', side: 'A', row: 2, shapeType: 'produce_floret', c1: '#2e8538', c2: '#52a84d', mirrored: true, price: 78 },

  { name: 'Cucumber', category: 'Vegetables', rack: 'V5', side: 'A', row: 4, shapeType: 'produce_gourd', c1: '#338f38', c2: '#61b857', mirrored: true, price: 30 },
  { name: 'Bottle gourd', category: 'Vegetables', rack: 'V5', side: 'A', row: 3, shapeType: 'produce_bottle_gourd', c1: '#94cc6b', c2: '#6ba347', mirrored: true, price: 34 },
  { name: 'Bitter gourd', category: 'Vegetables', rack: 'V5', side: 'A', row: 2, shapeType: 'produce_bumpy_gourd', c1: '#337a2e', c2: '#529e3d', mirrored: true, price: 46 },

  { name: 'Capsicum', category: 'Vegetables', rack: 'V6', side: 'A', row: 4, shapeType: 'produce_capsicum', c1: '#f0c224', c2: '#db382e', mirrored: true, price: 64 },
  { name: 'Green chilli', category: 'Vegetables', rack: 'V6', side: 'A', row: 3, shapeType: 'produce_chilli', c1: '#3da82e', c2: '#24751f', mirrored: true, price: 28 },
  { name: 'Spinach', category: 'Vegetables', rack: 'V6', side: 'A', row: 2, shapeType: 'produce_leaf_bunch', c1: '#2e8f33', c2: '#4db347', mirrored: true, price: 24 },

  // FRUITS (2 racks, 20 products)
  { name: 'Apple', category: 'Fruits', rack: 'F1', side: 'A', row: 4, shapeType: 'fruit_apple', c1: '#db292e', c2: '#4d9e33', mirrored: false, price: 140 },
  { name: 'Banana', category: 'Fruits', rack: 'F1', side: 'A', row: 4, shapeType: 'fruit_banana', c1: '#fad62e', c2: '#7a571f', mirrored: false, price: 50 },
  { name: 'Orange', category: 'Fruits', rack: 'F1', side: 'A', row: 3, shapeType: 'produce_round', c1: '#fa851a', c2: '#389433', mirrored: false, price: 85 },
  { name: 'Mango', category: 'Fruits', rack: 'F1', side: 'A', row: 2, shapeType: 'fruit_mango', c1: '#fab829', c2: '#e65c24', mirrored: false, price: 120 },
  { name: 'Guava', category: 'Fruits', rack: 'F1', side: 'A', row: 1, shapeType: 'produce_round', c1: '#7ac24d', c2: '#eb8585', mirrored: false, price: 65 },

  { name: 'Papaya', category: 'Fruits', rack: 'F1', side: 'B', row: 4, shapeType: 'fruit_mango', c1: '#f0942e', c2: '#70ad3d', mirrored: false, price: 70 },
  { name: 'Pineapple', category: 'Fruits', rack: 'F1', side: 'B', row: 4, shapeType: 'fruit_pineapple', c1: '#e0a329', c2: '#389938', mirrored: false, price: 90 },
  { name: 'Watermelon', category: 'Fruits', rack: 'F1', side: 'B', row: 3, shapeType: 'fruit_watermelon', c1: '#2e8538', c2: '#8fd66b', mirrored: false, price: 75 },
  { name: 'Grapes', category: 'Fruits', rack: 'F1', side: 'B', row: 2, shapeType: 'fruit_grapes', c1: '#7a3399', c2: '#478a33', mirrored: false, price: 95 },
  { name: 'Pomegranate', category: 'Fruits', rack: 'F1', side: 'B', row: 1, shapeType: 'fruit_apple', c1: '#c21f38', c2: '#941429', mirrored: false, price: 150 },

  { name: 'Kiwi', category: 'Fruits', rack: 'F2', side: 'A', row: 4, shapeType: 'produce_oval', c1: '#8f6b42', c2: '#70bd3d', mirrored: false, price: 130 },
  { name: 'Pear', category: 'Fruits', rack: 'F2', side: 'A', row: 4, shapeType: 'fruit_pear', c1: '#a8cc47', c2: '#75572e', mirrored: false, price: 115 },
  { name: 'Strawberry', category: 'Fruits', rack: 'F2', side: 'A', row: 3, shapeType: 'fruit_berry', c1: '#eb2438', c2: '#3da33d', mirrored: false, price: 160 },
  { name: 'Muskmelon', category: 'Fruits', rack: 'F2', side: 'A', row: 2, shapeType: 'fruit_melon', c1: '#e0b86b', c2: '#bd9452', mirrored: false, price: 68 },
  { name: 'Chikoo', category: 'Fruits', rack: 'F2', side: 'A', row: 1, shapeType: 'produce_oval', c1: '#9e6b3d', c2: '#7a4d29', mirrored: false, price: 80 },

  { name: 'Dragon fruit', category: 'Fruits', rack: 'F2', side: 'B', row: 4, shapeType: 'fruit_dragon', c1: '#e02e75', c2: '#52b847', mirrored: false, price: 185 },
  { name: 'Peach', category: 'Fruits', rack: 'F2', side: 'B', row: 4, shapeType: 'produce_round', c1: '#faa37a', c2: '#eb614d', mirrored: false, price: 125 },
  { name: 'Plum', category: 'Fruits', rack: 'F2', side: 'B', row: 3, shapeType: 'produce_round', c1: '#752461', c2: '#a33d80', mirrored: false, price: 110 },
  { name: 'Lemon', category: 'Fruits', rack: 'F2', side: 'B', row: 2, shapeType: 'fruit_citrus_oval', c1: '#fae029', c2: '#dbbd1f', mirrored: false, price: 30 },
  { name: 'Sweet lime', category: 'Fruits', rack: 'F2', side: 'B', row: 1, shapeType: 'produce_round', c1: '#b8d147', c2: '#8fad33', mirrored: false, price: 62 },

  // SNACKS (1 rack, 10 products)
  { name: 'Chips', category: 'Snacks', rack: 'S1', side: 'A', row: 4, shapeType: 'snack_bag', c1: '#eb332e', c2: '#ffd633', mirrored: false, price: 30 },
  { name: 'Popcorn', category: 'Snacks', rack: 'S1', side: 'A', row: 4, shapeType: 'snack_box', c1: '#fabd2e', c2: '#e03833', mirrored: false, price: 45 },
  { name: 'Biscuits', category: 'Snacks', rack: 'S1', side: 'A', row: 3, shapeType: 'snack_sleeve', c1: '#3375db', c2: '#f5d142', mirrored: false, price: 25 },
  { name: 'Cookies', category: 'Snacks', rack: 'S1', side: 'A', row: 2, shapeType: 'snack_box', c1: '#8a5229', c2: '#f0c77a', mirrored: false, price: 55 },
  { name: 'Namkeen', category: 'Snacks', rack: 'S1', side: 'A', row: 1, shapeType: 'snack_bag', c1: '#e06b1a', c2: '#fadb4d', mirrored: false, price: 40 },

  { name: 'Crackers', category: 'Snacks', rack: 'S1', side: 'B', row: 4, shapeType: 'snack_box', c1: '#eb9e2e', c2: '#3d70c2', mirrored: false, price: 48 },
  { name: 'Chocolate', category: 'Snacks', rack: 'S1', side: 'B', row: 4, shapeType: 'snack_bar', c1: '#6b338f', c2: '#ebbd47', mirrored: false, price: 65 },
  { name: 'Wafers', category: 'Snacks', rack: 'S1', side: 'B', row: 3, shapeType: 'snack_sleeve', c1: '#e6578a', c2: '#fae6b8', mirrored: false, price: 35 },
  { name: 'Nuts', category: 'Snacks', rack: 'S1', side: 'B', row: 2, shapeType: 'snack_jar', c1: '#c28542', c2: '#338a4d', mirrored: false, price: 145 },
  { name: 'Murukku', category: 'Snacks', rack: 'S1', side: 'B', row: 1, shapeType: 'snack_bag', c1: '#e6a333', c2: '#bd382e', mirrored: false, price: 52 },

  // DRINKS (1 rack, 10 products)
  { name: 'Mineral water', category: 'Drinks', rack: 'D1', side: 'A', row: 4, shapeType: 'drink_bottle', c1: '#a8e0fa', c2: '#2485e0', mirrored: false, price: 20 },
  { name: 'Cola', category: 'Drinks', rack: 'D1', side: 'A', row: 4, shapeType: 'drink_bottle', c1: '#38241f', c2: '#e02929', mirrored: false, price: 45 },
  { name: 'Lemon soda', category: 'Drinks', rack: 'D1', side: 'A', row: 3, shapeType: 'drink_bottle', c1: '#d1f585', c2: '#2ea842', mirrored: false, price: 35 },
  { name: 'Orange juice', category: 'Drinks', rack: 'D1', side: 'A', row: 2, shapeType: 'drink_carton', c1: '#fa8a1f', c2: '#fff0d1', mirrored: false, price: 75 },
  { name: 'Mango juice', category: 'Drinks', rack: 'D1', side: 'A', row: 1, shapeType: 'drink_carton', c1: '#fac224', c2: '#429e33', mirrored: false, price: 70 },

  { name: 'Apple juice', category: 'Drinks', rack: 'D1', side: 'B', row: 4, shapeType: 'drink_carton', c1: '#db383d', c2: '#f5f0db', mirrored: false, price: 80 },
  { name: 'Milk', category: 'Drinks', rack: 'D1', side: 'B', row: 4, shapeType: 'drink_carton', c1: '#f0f5fc', c2: '#3885e0', mirrored: false, price: 58 },
  { name: 'Cold coffee', category: 'Drinks', rack: 'D1', side: 'B', row: 3, shapeType: 'drink_bottle_wide', c1: '#754729', c2: '#ebd6b8', mirrored: false, price: 65 },
  { name: 'Iced tea', category: 'Drinks', rack: 'D1', side: 'B', row: 2, shapeType: 'drink_bottle_wide', c1: '#c26b24', c2: '#f5d13d', mirrored: false, price: 55 },
  { name: 'Coconut water', category: 'Drinks', rack: 'D1', side: 'B', row: 1, shapeType: 'drink_carton', c1: '#42bda8', c2: '#f5f5f0', mirrored: false, price: 50 },

  // KITCHEN GROCERIES (2 racks, 20 products)
  { name: 'Rice', category: 'Kitchen groceries', rack: 'K1', side: 'A', row: 4, shapeType: 'kitchen_sack', c1: '#f2ebd6', c2: '#388f47', mirrored: false, price: 220 },
  { name: 'Wheat flour', category: 'Kitchen groceries', rack: 'K1', side: 'A', row: 4, shapeType: 'kitchen_sack', c1: '#f0d6a8', c2: '#d65c29', mirrored: false, price: 185 },
  { name: 'Maida', category: 'Kitchen groceries', rack: 'K1', side: 'A', row: 3, shapeType: 'kitchen_sack', c1: '#f5f0e6', c2: '#3d7ad1', mirrored: false, price: 60 },
  { name: 'Rava', category: 'Kitchen groceries', rack: 'K1', side: 'A', row: 2, shapeType: 'kitchen_sack', c1: '#f5e094', c2: '#d17a29', mirrored: false, price: 55 },
  { name: 'Sugar', category: 'Kitchen groceries', rack: 'K1', side: 'A', row: 1, shapeType: 'kitchen_sack', c1: '#f0f5fa', c2: '#33a3e0', mirrored: false, price: 48 },

  { name: 'Salt', category: 'Kitchen groceries', rack: 'K1', side: 'B', row: 4, shapeType: 'kitchen_sack', c1: '#dbf0fa', c2: '#296bc7', mirrored: false, price: 28 },
  { name: 'Toor dal', category: 'Kitchen groceries', rack: 'K1', side: 'B', row: 4, shapeType: 'kitchen_sack', c1: '#f5c238', c2: '#ad571f', mirrored: false, price: 145 },
  { name: 'Moong dal', category: 'Kitchen groceries', rack: 'K1', side: 'B', row: 3, shapeType: 'kitchen_sack', c1: '#f5db5c', c2: '#479e3d', mirrored: false, price: 120 },
  { name: 'Urad dal', category: 'Kitchen groceries', rack: 'K1', side: 'B', row: 2, shapeType: 'kitchen_sack', c1: '#ebe6d6', c2: '#52525c', mirrored: false, price: 130 },
  { name: 'Chana dal', category: 'Kitchen groceries', rack: 'K1', side: 'B', row: 1, shapeType: 'kitchen_sack', c1: '#eba82e', c2: '#94471f', mirrored: false, price: 96 },

  { name: 'Turmeric powder', category: 'Kitchen groceries', rack: 'K2', side: 'A', row: 4, shapeType: 'kitchen_jar', c1: '#f5b81a', c2: '#945214', mirrored: false, price: 62 },
  { name: 'Chilli powder', category: 'Kitchen groceries', rack: 'K2', side: 'A', row: 4, shapeType: 'kitchen_jar', c1: '#d12924', c2: '#751a14', mirrored: false, price: 74 },
  { name: 'Coriander powder', category: 'Kitchen groceries', rack: 'K2', side: 'A', row: 3, shapeType: 'kitchen_jar', c1: '#a88a47', c2: '#3d8033', mirrored: false, price: 66 },
  { name: 'Cumin', category: 'Kitchen groceries', rack: 'K2', side: 'A', row: 2, shapeType: 'kitchen_jar', c1: '#946b38', c2: '#5c3d1f', mirrored: false, price: 92 },
  { name: 'Black pepper', category: 'Kitchen groceries', rack: 'K2', side: 'A', row: 1, shapeType: 'kitchen_jar', c1: '#38383d', c2: '#c23d33', mirrored: false, price: 125 },

  { name: 'Garam masala', category: 'Kitchen groceries', rack: 'K2', side: 'B', row: 4, shapeType: 'kitchen_jar', c1: '#9e4d29', c2: '#f0b83d', mirrored: false, price: 88 },
  { name: 'Mustard seeds', category: 'Kitchen groceries', rack: 'K2', side: 'B', row: 4, shapeType: 'kitchen_jar', c1: '#524233', c2: '#ebb82e', mirrored: false, price: 42 },
  { name: 'Cardamom', category: 'Kitchen groceries', rack: 'K2', side: 'B', row: 3, shapeType: 'kitchen_jar', c1: '#7aad57', c2: '#42702e', mirrored: false, price: 165 },
  { name: 'Cooking oil', category: 'Kitchen groceries', rack: 'K2', side: 'B', row: 2, shapeType: 'kitchen_oil_jug', c1: '#f5c72e', c2: '#d65c24', mirrored: false, price: 155 },
  { name: 'Ghee', category: 'Kitchen groceries', rack: 'K2', side: 'B', row: 1, shapeType: 'kitchen_ghee_tin', c1: '#f5cc3d', c2: '#c7751a', mirrored: false, price: 295 },
];

export const PRODUCTS = RAW_PRODUCTS.map((p) => ({
  ...p,
  wholesaleCost: Math.max(8, Math.round(p.price * 0.55)),
  unlockLevel: PRODUCT_UNLOCK_LEVEL[p.name] || 1,
}));

const PRODUCT_BY_NAME = new Map(PRODUCTS.map((p) => [p.name, p]));

const RACK_ROWS = {};
for (const rid of RACK_ORDER) {
  RACK_ROWS[rid] = { A: { 1: [], 2: [], 3: [], 4: [] }, B: { 1: [], 2: [], 3: [], 4: [] } };
}
for (const p of PRODUCTS) {
  if (p.mirrored) {
    RACK_ROWS[p.rack].A[p.row].push(p);
    RACK_ROWS[p.rack].B[p.row].push(p);
  } else {
    RACK_ROWS[p.rack][p.side][p.row].push(p);
  }
}
for (const rid of ['V3', 'V4', 'V5', 'V6']) {
  const mixed = [...RACK_ROWS[rid].A[4], ...RACK_ROWS[rid].A[3], ...RACK_ROWS[rid].A[2]].map((item) => ({
    ...item,
    isBulkRef: true,
  }));
  RACK_ROWS[rid].A[1] = mixed;
  RACK_ROWS[rid].B[1] = mixed;
}

export function getRowEntries(rackId, side, row) {
  return RACK_ROWS[rackId]?.[side]?.[row] || [];
}

export function getProductsByRack(rackId) {
  return PRODUCTS.filter((p) => p.rack === rackId);
}

export function getProductByName(name) {
  return PRODUCT_BY_NAME.get(name) || null;
}

export function getProductsForLevel(level) {
  return PRODUCTS.filter((p) => p.unlockLevel === level);
}

export function getProductsUnlockedUpTo(level) {
  return PRODUCTS.filter((p) => p.unlockLevel <= level);
}

export function getTotalShelfRows() {
  let count = 0;
  for (const rid of RACK_ORDER) {
    for (const s of ['A', 'B']) {
      count += Object.keys(RACK_ROWS[rid][s]).length;
    }
  }
  return count;
}

export function sampleShoppingList(minCount = 2, maxCount = 3, allowedProducts = null) {
  const pool = Array.isArray(allowedProducts) && allowedProducts.length > 0 ? allowedProducts : PRODUCTS;
  const maxAllowed = Math.min(maxCount, pool.length);
  const minAllowed = Math.min(minCount, maxAllowed);
  const target = minAllowed + Math.floor(Math.random() * (maxAllowed - minAllowed + 1));
  const chosen = [];
  const usedNames = new Set();
  let guard = 0;
  while (chosen.length < target && guard < 120) {
    guard++;
    const p = pool[Math.floor(Math.random() * pool.length)];
    if (usedNames.has(p.name)) continue;
    usedNames.add(p.name);
    const chosenSide = p.mirrored ? (Math.random() < 0.5 ? 'A' : 'B') : p.side;
    chosen.push({ ...p, targetSide: chosenSide });
  }
  return chosen;
}
