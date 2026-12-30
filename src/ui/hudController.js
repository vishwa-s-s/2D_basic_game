import { CHECKOUT, ENTRANCE, FLOOR, RECEIVING_BAY, STORAGE_ROOM, WORLD_BOUNDS } from '../data/gameConfig.js';
import { CATEGORY_META, CATEGORY_ORDER, PRODUCTS, RACK_ORDER } from '../data/productCatalog.js';
import { LEVEL_PLAN, RACK_UNLOCKS, STAFF_ROSTER, STORE_UPGRADES } from '../data/progressionData.js';
import * as sfx from '../audio/sfx.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createHudController(root, callbacks) {
  let activeDrawer = null; // null | 'supplier' | 'racks' | 'staff' | 'unlocks' | 'settings' | 'confirmReset'
  let supplierTab = 'order';
  let rackTab = 'closeup';
  let selectedRackId = 'K1';
  let activeCategory = 'All';
  let searchQuery = '';
  let supplierCart = {}; // productName -> qty
  let mapVisible = true;
  let joyForced = window.innerWidth <= 960 || window.matchMedia?.('(pointer: coarse)').matches;
  let toastTimer = null;
  let lastState = null;
  let lastOrdersTick = 0;
  let currentObjective = null;

  const layer = document.createElement('div');
  layer.className = 'hud-root';
  layer.innerHTML = `
    <div class="top-left hud-interactive">
      <div class="stats-row">
        <div class="pill level-pill">
          <div class="level-star">★</div>
          <div>
            <div id="hud-store" class="store-cap">TIRO MART</div>
            <div id="hud-level" class="level-title">LV 1/30</div>
            <div class="bar-bg"><div id="hud-bar" class="bar-fill"></div></div>
          </div>
        </div>
        <div class="pill stat-mini">
          <div class="stat-cap">MONEY</div>
          <div id="hud-money" class="stat-val green">₹600</div>
        </div>
        <div class="pill stat-mini">
          <div class="stat-cap" id="hud-day">DAY 1</div>
          <div id="hud-clock" class="stat-val gold">08:00 AM</div>
        </div>
        <div class="pill stat-mini">
          <div class="stat-cap" id="hud-season">SPRING</div>
          <div id="hud-weather" class="stat-val">☀️</div>
        </div>
        <button id="btn-open-badge" type="button" class="status-pill open">OPEN</button>
      </div>
      <div class="unlocks-row">
        <span id="chip-rating" class="chip active">4.5★</span>
        <span id="chip-storage" class="chip">Stock 0/40</span>
        <span id="chip-delivery" class="chip warn hidden">📦 0 Bay</span>
        <span id="chip-carry" class="chip streak hidden">Carrying Box</span>
        <span id="chip-low" class="chip">Low: 0</span>
      </div>
    </div>

    <button id="compass-pill" type="button" class="compass-pill hud-interactive hidden">
      <span id="compass-arrow" class="compass-arrow">↑</span>
      <span id="compass-text">Task</span>
    </button>

    <div class="top-right hud-interactive">
      <div id="minimap-card" class="minimap-card">
        <canvas id="minimap-canvas" width="144" height="148"></canvas>
      </div>
      <div class="tool-row">
        <button id="btn-supplier" type="button" class="btn btn-gold">Supplier</button>
        <button id="btn-racks" type="button" class="btn">Racks</button>
        <button id="btn-staff" type="button" class="btn">Staff</button>
        <button id="btn-unlocks" type="button" class="btn">Unlocks</button>
        <button id="btn-settings" type="button" class="btn">Settings</button>
        <button id="btn-map" type="button" class="btn">Map</button>
      </div>
    </div>

    <div id="reticle" class="reticle"></div>
    <div id="target-pill" class="target-pill hidden"></div>

    <div id="joystick-zone" class="joystick-zone hud-interactive ${joyForced ? '' : 'hidden'}">
      <div id="joystick-knob" class="joystick-knob"></div>
      <div id="floor-badge" class="floor-badge">GF</div>
    </div>

    <div class="action-cluster hud-interactive">
      <div class="turn-row">
        <button id="btn-zoom" type="button" class="mini-btn" aria-label="Zoom">🔍</button>
        <button id="btn-rack-view" type="button" class="mini-btn" aria-label="Rack View">📋</button>
        <button id="btn-peek" type="button" class="mini-btn" aria-label="Peek">👁</button>
        <button id="btn-turn-l" type="button" class="turn-btn ${joyForced ? '' : 'hidden'}" aria-label="Turn Left">◀</button>
        <button id="btn-turn-r" type="button" class="turn-btn ${joyForced ? '' : 'hidden'}" aria-label="Turn Right">▶</button>
      </div>
      <button id="btn-action" type="button" class="action-btn disabled">LOOK AT TARGET</button>
    </div>

    <div class="desktop-hint">WASD: Walk · Drag: Look · Z / Pinch: Zoom · E: Interact · M: Peek · Walk outside to Receiving Bay & OPEN sign</div>
  `;
  root.appendChild(layer);

  // Startup Continue / New Game overlay
  const startupModal = document.createElement('div');
  startupModal.className = 'modal-backdrop hud-interactive';
  startupModal.innerHTML = `
    <div class="modal-card startup-card">
      <div class="startup-logo">TIRO MART</div>
      <div class="startup-sub">First-Person 3D Supermarket Simulator</div>
      <div id="startup-info" class="startup-info hidden"></div>
      <div class="startup-btns">
        <button id="btn-continue" type="button" class="btn btn-green hidden">Continue Game</button>
        <button id="btn-new-game" type="button" class="btn btn-gold">Start New Store (Level 1)</button>
      </div>
    </div>
  `;
  root.appendChild(startupModal);

  // Shared modal sheet for Supplier, Racks/Storage/80-Items, Staff, Unlocks, Settings
  const drawer = document.createElement('div');
  drawer.className = 'modal-backdrop hidden hud-interactive';
  drawer.innerHTML = `
    <div class="sheet-card">
      <div class="sheet-header">
        <div id="sheet-title" class="sheet-title">Menu</div>
        <button id="btn-sheet-close" type="button" class="btn btn-red">✕</button>
      </div>
      <div id="sheet-tabs" class="sheet-tabs"></div>
      <div id="sheet-body" class="sheet-body"></div>
    </div>
  `;
  root.appendChild(drawer);

  // Explicit confirmation dialog before wiping saves
  const confirmModal = document.createElement('div');
  confirmModal.className = 'modal-backdrop hidden hud-interactive';
  confirmModal.style.zIndex = '90';
  confirmModal.innerHTML = `
    <div class="modal-card">
      <div style="font-size:20px;font-weight:900;color:#fca5a5;">Reset Saved Progress?</div>
      <div style="font-size:13px;color:#e2e8f0;margin:10px 0 16px;">Starting a New Game permanently clears your saved store, money, orders, staff, and level progress.</div>
      <div style="display:flex;gap:10px;justify-content:center;">
        <button id="btn-reset-cancel" type="button" class="btn">Keep Save</button>
        <button id="btn-reset-confirm" type="button" class="btn btn-red">Confirm New Game</button>
      </div>
    </div>
  `;
  root.appendChild(confirmModal);

  // Toast mounted outside .hud-root stacking context so it floats above all modals
  const toastEl = document.createElement('div');
  toastEl.id = 'toast';
  toastEl.className = 'toast hidden';
  toastEl.style.pointerEvents = 'none';
  root.appendChild(toastEl);

  // Element refs
  const hudStore = layer.querySelector('#hud-store');
  const hudLevel = layer.querySelector('#hud-level');
  const hudBar = layer.querySelector('#hud-bar');
  const hudMoney = layer.querySelector('#hud-money');
  const hudDay = layer.querySelector('#hud-day');
  const hudClock = layer.querySelector('#hud-clock');
  const hudSeason = layer.querySelector('#hud-season');
  const hudWeather = layer.querySelector('#hud-weather');
  const btnOpenBadge = layer.querySelector('#btn-open-badge');
  const chipRating = layer.querySelector('#chip-rating');
  const chipStorage = layer.querySelector('#chip-storage');
  const chipDelivery = layer.querySelector('#chip-delivery');
  const chipCarry = layer.querySelector('#chip-carry');
  const chipLow = layer.querySelector('#chip-low');
  const compassPill = layer.querySelector('#compass-pill');
  const compassArrow = layer.querySelector('#compass-arrow');
  const compassText = layer.querySelector('#compass-text');
  const reticle = layer.querySelector('#reticle');
  const targetPill = layer.querySelector('#target-pill');
  const btnAction = layer.querySelector('#btn-action');
  const btnZoom = layer.querySelector('#btn-zoom');
  const btnRackView = layer.querySelector('#btn-rack-view');
  const btnPeek = layer.querySelector('#btn-peek');
  const floorBadge = layer.querySelector('#floor-badge');
  const minimapCard = layer.querySelector('#minimap-card');
  const mapCanvas = layer.querySelector('#minimap-canvas');
  const mapCtx = mapCanvas.getContext('2d');
  const joyZone = layer.querySelector('#joystick-zone');
  const joyKnob = layer.querySelector('#joystick-knob');
  const sheetTitle = drawer.querySelector('#sheet-title');
  const sheetTabs = drawer.querySelector('#sheet-tabs');
  const sheetBody = drawer.querySelector('#sheet-body');

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
  }

  function closeDrawer() {
    activeDrawer = null;
    drawer.classList.add('hidden');
    confirmModal.classList.add('hidden');
    callbacks.onDrawerStateChanged?.(false);
  }

  function openDrawer(name) {
    activeDrawer = name;
    drawer.classList.remove('hidden');
    callbacks.onDrawerStateChanged?.(true);
    renderActiveDrawer();
  }

  function drawMinimap(mm) {
    if (!mapVisible) return;
    const W = mapCanvas.width;
    const H = mapCanvas.height;
    mapCtx.fillStyle = '#0f172a';
    mapCtx.fillRect(0, 0, W, H);

    const spanX = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
    const spanZ = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
    const sx = (wx) => ((wx - WORLD_BOUNDS.minX) / spanX) * (W - 8) + 4;
    const sz = (wz) => ((wz - WORLD_BOUNDS.minZ) / spanZ) * (H - 8) + 4;

    // Street band outdoors
    mapCtx.fillStyle = '#334155';
    mapCtx.fillRect(4, sz(-24.8), W - 8, sz(-18.2) - sz(-24.8));

    // Store interior floor
    mapCtx.fillStyle = '#1e293b';
    mapCtx.fillRect(sx(-FLOOR.halfW), sz(-FLOOR.halfD), sx(FLOOR.halfW) - sx(-FLOOR.halfW), sz(FLOOR.halfD) - sz(-FLOOR.halfD));

    // Storage Room
    mapCtx.fillStyle = '#0e7490';
    mapCtx.globalAlpha = 0.35;
    mapCtx.fillRect(sx(STORAGE_ROOM.x1), sz(STORAGE_ROOM.z1), sx(STORAGE_ROOM.x2) - sx(STORAGE_ROOM.x1), sz(STORAGE_ROOM.z2) - sz(STORAGE_ROOM.z1));
    mapCtx.globalAlpha = 1;

    // Entrance opening
    mapCtx.fillStyle = '#22c55e';
    mapCtx.fillRect(sx(ENTRANCE.centerX - 3), sz(-FLOOR.halfD) - 2, sx(ENTRANCE.centerX + 3) - sx(ENTRANCE.centerX - 3), 4);

    // Receiving Bay (amber dot if boxes waiting)
    mapCtx.fillStyle = mm.boxes > 0 ? '#fde047' : '#d97706';
    mapCtx.fillRect(sx(RECEIVING_BAY.x - 2), sz(RECEIVING_BAY.z - 1.3), sx(RECEIVING_BAY.x + 2) - sx(RECEIVING_BAY.x - 2), sz(RECEIVING_BAY.z + 1.3) - sz(RECEIVING_BAY.z - 1.3));

    // Billing Counter
    mapCtx.fillStyle = '#7c3aed';
    mapCtx.fillRect(sx(CHECKOUT.x - CHECKOUT.w / 2), sz(CHECKOUT.z - CHECKOUT.d / 2), sx(CHECKOUT.x + CHECKOUT.w / 2) - sx(CHECKOUT.x - CHECKOUT.w / 2), sz(CHECKOUT.z + CHECKOUT.d / 2) - sz(CHECKOUT.z - CHECKOUT.d / 2));

    // 12 Racks (locked vs unlocked vs low stock)
    const unlockedSet = new Set(mm.unlockedRacks || []);
    const lowSet = new Set(mm.lowRacks || []);
    for (const rid of RACK_ORDER) {
      const r = { F1: [-4.5, -7, 5, 2.2], S1: [-4.5, 0, 5, 2.2], K1: [-4.5, 7, 5, 2.2], F2: [3.5, -7, 5, 2.2], D1: [3.5, 0, 5, 2.2], K2: [3.5, 7, 5, 2.2], V1: [11.6, -9, 4.8, 1.6], V2: [11.6, -5.4, 4.8, 1.6], V3: [11.6, -1.8, 4.8, 1.6], V4: [11.6, 1.8, 4.8, 1.6], V5: [11.6, 5.4, 4.8, 1.6], V6: [11.6, 9, 4.8, 1.6] }[rid];
      mapCtx.fillStyle = !unlockedSet.has(rid) ? '#475569' : rid === mm.locatedRackId ? '#22d3ee' : lowSet.has(rid) ? '#ef4444' : rid.startsWith('V') ? '#22c55e' : '#94a3b8';
      mapCtx.fillRect(sx(r[0] - r[2] / 2), sz(r[1] - r[3] / 2), sx(r[0] + r[2] / 2) - sx(r[0] - r[2] / 2), sz(r[1] + r[3] / 2) - sz(r[1] - r[3] / 2));
    }

    const dot = (x, z, col, rad = 2.6) => {
      mapCtx.fillStyle = col;
      mapCtx.beginPath();
      mapCtx.arc(sx(x), sz(z), rad, 0, Math.PI * 2);
      mapCtx.fill();
    };
    for (const f of mm.fleet || []) dot(f.x, f.z, '#fb923c', 2.8);
    for (const c of mm.customers || []) {
      dot(c.x, c.z, c.state === 'AT_CHECKOUT' ? '#fde047' : c.state === 'NEEDS_HELP' ? '#22d3ee' : '#ffffff', 2.5);
    }

    const px = sx(mm.player.x);
    const pz = sz(mm.player.z);
    const ang = Math.atan2(-Math.cos(mm.player.yaw), -Math.sin(mm.player.yaw));
    mapCtx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    mapCtx.beginPath();
    mapCtx.moveTo(px, pz);
    mapCtx.arc(px, pz, 14, ang - 0.55, ang + 0.55);
    mapCtx.closePath();
    mapCtx.fill();
    mapCtx.fillStyle = '#38bdf8';
    mapCtx.beginPath();
    mapCtx.arc(px, pz, 3.6, 0, Math.PI * 2);
    mapCtx.fill();
  }

  function renderSupplierDrawer(st) {
    sheetTitle.textContent = 'Wholesale Supplier & Deliveries';
    sheetTabs.innerHTML = `
      <button type="button" class="tab-btn ${supplierTab === 'order' ? 'active' : ''}" data-tab="order">Order Catalogue</button>
      <button type="button" class="tab-btn ${supplierTab === 'orders' ? 'active' : ''}" data-tab="orders">Orders (${st.orders.length}) & Finance</button>
    `;
    sheetTabs.querySelectorAll('.tab-btn').forEach((b) => {
      b.onclick = () => { supplierTab = b.dataset.tab; renderSupplierDrawer(lastState); };
    });

    if (supplierTab === 'order') {
      const unlockedProds = PRODUCTS.filter((p) => p.unlockLevel <= st.level);
      let cartCost = 0;
      let cartUnits = 0;
      const rows = unlockedProds.map((p) => {
        const unitCost = Math.max(1, Math.round(p.wholesaleCost * (st.discount || 1)));
        const q = supplierCart[p.name] || 0;
        cartCost += unitCost * q;
        cartUnits += q;
        const info = callbacks.getProductStock?.(p.name) || { stock: 0, maxStock: 4, storage: 0 };
        return `
          <div class="list-row">
            <div style="min-width:0;">
              <div style="font-weight:800;">${esc(p.name)} <span class="tag">${p.rack}</span></div>
              <div class="muted">Wholesale ₹${unitCost} · Shelf ${info.stock}/${info.maxStock} · Storage ${info.storage}</div>
            </div>
            <div class="qty-grp">
              <button type="button" class="mini-btn" data-dec="${esc(p.name)}">−</button>
              <span class="qty-val">${q}</span>
              <button type="button" class="mini-btn" data-inc="${esc(p.name)}">+</button>
            </div>
          </div>
        `;
      }).join('');

      const freeSpace = Math.max(0, st.storageCapacity - st.storageUsed - st.pendingOrderUnits);
      const canGrant = st.money < 100 && st.storageUsed <= 2 && st.pendingOrderUnits === 0;
      sheetBody.innerHTML = `
        <div class="summary-bar">
          <div>Money: <b class="green">₹${st.money}</b></div>
          <div>Storage Free: <b>${freeSpace}/${st.storageCapacity}</b></div>
          <div>Cart: <b class="gold">${cartUnits} units · ₹${cartCost}</b></div>
        </div>
        <div class="list-stack">${rows}</div>
        <div class="sheet-footer">
          ${canGrant ? '<button id="btn-grant" type="button" class="btn btn-gold">Emergency Credit +₹300</button>' : ''}
          <button id="btn-clear-cart" type="button" class="btn">Clear</button>
          <button id="btn-place-order" type="button" class="btn btn-green">Place Order (₹${cartCost})</button>
        </div>
      `;
      sheetBody.querySelectorAll('[data-inc]').forEach((b) => {
        b.onclick = () => { const n = b.dataset.inc; supplierCart[n] = (supplierCart[n] || 0) + 2; renderSupplierDrawer(lastState); };
      });
      sheetBody.querySelectorAll('[data-dec]').forEach((b) => {
        b.onclick = () => { const n = b.dataset.dec; supplierCart[n] = Math.max(0, (supplierCart[n] || 0) - 2); if (!supplierCart[n]) delete supplierCart[n]; renderSupplierDrawer(lastState); };
      });
      sheetBody.querySelector('#btn-clear-cart').onclick = () => { supplierCart = {}; renderSupplierDrawer(lastState); };
      sheetBody.querySelector('#btn-grant')?.addEventListener('click', () => { callbacks.onEmergencyGrant?.(); renderSupplierDrawer(lastState); });
      sheetBody.querySelector('#btn-place-order').onclick = () => {
        const items = Object.entries(supplierCart).filter(([, q]) => q > 0).map(([productName, qty]) => ({ productName, qty }));
        const res = callbacks.onPlaceOrder?.(items);
        if (res?.valid) {
          supplierCart = {};
          supplierTab = 'orders';
        }
        renderSupplierDrawer(lastState);
      };
    } else {
      const ordRows = st.orders.length
        ? st.orders.map((o) => `
          <div class="list-row">
            <div>
              <div style="font-weight:800;">Order #${o.id} <span class="badge-${o.status}">${o.status.toUpperCase()}</span></div>
              <div class="muted">${o.items.map((it) => `${it.qty}× ${esc(it.productName)}`).join(', ')}</div>
            </div>
            <div style="text-align:right;">
              <div class="gold" style="font-weight:800;">₹${o.totalCost}</div>
              <div class="muted">${o.status === 'ordered' || o.status === 'in_transit' ? `ETA ${Math.ceil(o.remainingSec)}s` : o.status === 'delivered' ? 'At Bay' : 'Stored'}</div>
            </div>
          </div>
        `).join('')
        : '<div class="muted" style="padding:18px;text-align:center;">No supplier orders yet.</div>';

      sheetBody.innerHTML = `
        <div class="summary-bar">
          <div>Revenue: <b class="green">₹${st.totalRevenue}</b></div>
          <div>Expenses: <b style="color:#fca5a5;">₹${st.totalExpenses}</b></div>
          <div>Profit: <b class="gold">₹${st.profit}</b></div>
        </div>
        <div id="orders-live-body" class="list-stack">${ordRows}</div>
      `;
    }
  }

  function renderRacksDrawer(st) {
    sheetTitle.textContent = 'Racks, Close-Up View & Storage';
    sheetTabs.innerHTML = `
      <button type="button" class="tab-btn ${rackTab === 'closeup' ? 'active' : ''}" data-tab="closeup">Close-Up Rack</button>
      <button type="button" class="tab-btn ${rackTab === 'catalog' ? 'active' : ''}" data-tab="catalog">80 Items</button>
      <button type="button" class="tab-btn ${rackTab === 'storage' ? 'active' : ''}" data-tab="storage">Storage (${st.storageUsed}/${st.storageCapacity})</button>
    `;
    sheetTabs.querySelectorAll('.tab-btn').forEach((b) => {
      b.onclick = () => { rackTab = b.dataset.tab; renderRacksDrawer(lastState); };
    });

    if (rackTab === 'closeup') {
      const rackSum = callbacks.getRackSummary?.(selectedRackId);
      const pills = RACK_ORDER.map((rid) => {
        const open = st.unlockedRacks.includes(rid);
        return `<button type="button" class="chip-btn ${selectedRackId === rid ? 'active' : ''} ${open ? '' : 'locked'}" data-rack="${rid}">${open ? '' : '🔒'}${rid}</button>`;
      }).join('');

      const renderSide = (sideLabel, items) => items.map((it) => {
        const stInfo = callbacks.getProductStock?.(it.productName) || { storage: 0 };
        const canRefill = it.unlocked && it.stock < it.maxStock && stInfo.storage > 0;
        return `
          <div class="list-row compact">
            <div>
              <div style="font-weight:800;">R${it.row} · ${esc(it.productName)} ${it.unlocked ? `<span class="gold">₹${it.price}</span>` : `<span class="tag">LVL ${it.unlockLevel}</span>`}</div>
              <div class="muted">${it.unlocked ? `Shelf ${it.stock}/${it.maxStock} · Storage ${stInfo.storage}` : 'Locked slot'}</div>
            </div>
            ${it.unlocked ? `<button type="button" class="btn ${canRefill ? 'btn-green' : ''}" data-refill="${esc(it.slotKey)}" ${canRefill ? '' : 'disabled'}>Refill</button>` : ''}
          </div>
        `;
      }).join('');

      const lockMeta = RACK_UNLOCKS[selectedRackId];
      sheetBody.innerHTML = `
        <div class="pill-wrap">${pills}</div>
        ${!rackSum?.unlocked ? `
          <div class="summary-bar">
            <span>🔒 ${esc(lockMeta?.label || selectedRackId)} requires Level ${lockMeta?.minLevel}</span>
            <button id="btn-buy-rack" type="button" class="btn btn-gold">Unlock ₹${lockMeta?.cost}</button>
          </div>
        ` : ''}
        <div class="two-col">
          <div><div class="col-title">Side A</div>${renderSide('A', rackSum?.A || [])}</div>
          <div><div class="col-title">Side B</div>${renderSide('B', rackSum?.B || [])}</div>
        </div>
      `;
      sheetBody.querySelectorAll('[data-rack]').forEach((b) => {
        b.onclick = () => { selectedRackId = b.dataset.rack; renderRacksDrawer(lastState); };
      });
      sheetBody.querySelector('#btn-buy-rack')?.addEventListener('click', () => {
        callbacks.onUnlockRack?.(selectedRackId);
        renderRacksDrawer(lastState);
      });
      sheetBody.querySelectorAll('[data-refill]').forEach((b) => {
        b.onclick = () => { callbacks.onRefillSlot?.(selectedRackId, b.dataset.refill); renderRacksDrawer(lastState); };
      });
    } else if (rackTab === 'catalog') {
      const filterBtns = CATEGORY_ORDER.map((c) => `<button type="button" class="chip-btn ${activeCategory === c ? 'active' : ''}" data-cat="${c}">${c === 'All' ? 'All (80)' : CATEGORY_META[c].short}</button>`).join('');
      const q = searchQuery.trim().toLowerCase();
      const rows = PRODUCTS.filter((p) => {
        if (activeCategory !== 'All' && p.category !== activeCategory) return false;
        return !q || `${p.name} ${p.rack} ${p.category}`.toLowerCase().includes(q);
      }).map((p) => {
        const info = callbacks.getProductStock?.(p.name) || { stock: 0, maxStock: 4, storage: 0, unlocked: false };
        return `
          <button type="button" class="cat-item" data-loc="${esc(p.name)}">
            <span><b style="color:${info.unlocked ? '#fff' : '#94a3b8'};">${esc(p.name)}</b> <span class="muted">${p.rack}·${p.mirrored ? 'A/B' : p.side}·R${p.row}</span></span>
            <span>${info.unlocked ? `<span class="tag">${info.stock}/${info.maxStock} · St ${info.storage}</span>` : `<span class="tag lock">LVL ${p.unlockLevel}</span>`}</span>
          </button>
        `;
      }).join('');
      sheetBody.innerHTML = `
        <input id="cat-search" type="search" class="search-input" value="${esc(searchQuery)}" placeholder="Search 80 products or racks…" />
        <div class="pill-wrap">${filterBtns}</div>
        <div class="list-stack">${rows}</div>
      `;
      sheetBody.querySelector('#cat-search').oninput = (e) => { searchQuery = e.target.value; renderRacksDrawer(lastState); };
      sheetBody.querySelectorAll('[data-cat]').forEach((b) => { b.onclick = () => { activeCategory = b.dataset.cat; renderRacksDrawer(lastState); }; });
      sheetBody.querySelectorAll('[data-loc]').forEach((b) => {
        b.onclick = () => {
          const p = PRODUCTS.find((x) => x.name === b.dataset.loc);
          if (p) { closeDrawer(); callbacks.onLocateProduct?.(p); }
        };
      });
    } else {
      const ov = callbacks.getStorageOverview?.() || { used: 0, capacity: 40, items: {} };
      const entries = Object.entries(ov.items || {}).sort((a, b) => a[0].localeCompare(b[0]));
      sheetBody.innerHTML = `
        <div class="summary-bar"><div>Used: <b>${ov.used} / ${ov.capacity}</b></div><div>Pending Deliveries: <b>${ov.pending || 0}</b></div></div>
        <div class="list-stack">
          ${entries.length ? entries.map(([n, q]) => `<div class="list-row"><b>${esc(n)}</b><span class="gold" style="font-weight:900;">${q} units</span></div>`).join('') : '<div class="muted" style="padding:18px;text-align:center;">Storage Room is empty. Order stock from Supplier!</div>'}
        </div>
      `;
    }
  }

  function renderStaffDrawer(st) {
    sheetTitle.textContent = 'Hire Staff & Robots (11 Roles)';
    sheetTabs.innerHTML = '';
    const rows = STAFF_ROSTER.map((d) => {
      const cur = st.staff?.[d.id] || { hired: false, tier: 0 };
      const locked = st.level < d.minLevel;
      const maxed = cur.hired && cur.tier >= 3;
      const nextCost = !cur.hired ? d.hireCost : d.upgradeCosts[cur.tier - 1];
      return `
        <div class="list-row">
          <div style="min-width:0;">
            <div style="font-weight:800;">${d.icon} ${esc(d.name)} ${cur.hired ? `<span class="badge-received">TIER ${cur.tier}</span>` : `<span class="tag">LVL ${d.minLevel} · ₹${d.hireCost}</span>`}</div>
            <div class="muted">${esc(d.desc)}</div>
          </div>
          <button type="button" class="btn ${!locked && !maxed ? 'btn-green' : ''}" data-staff="${d.id}" ${locked || maxed ? 'disabled' : ''}>
            ${maxed ? 'MAX' : locked ? `LVL ${d.minLevel} · ₹${d.hireCost}` : `${cur.hired ? 'Upgrade' : 'Hire'} ₹${nextCost}`}
          </button>
        </div>
      `;
    }).join('');
    sheetBody.innerHTML = `<div class="list-stack">${rows}</div>`;
    sheetBody.querySelectorAll('[data-staff]').forEach((b) => {
      b.onclick = () => { callbacks.onHireStaff?.(b.dataset.staff); renderStaffDrawer(lastState); };
    });
  }

  function renderUnlocksDrawer(st) {
    sheetTitle.textContent = '30-Level Unlocks & Upgrades';
    sheetTabs.innerHTML = '';
    const nextPlan = LEVEL_PLAN.find((l) => l.level === Math.min(30, st.level + 1));

    const rackRows = RACK_ORDER.filter((rid) => !st.unlockedRacks.includes(rid)).map((rid) => {
      const m = RACK_UNLOCKS[rid];
      const ok = st.level >= m.minLevel;
      return `
        <div class="list-row">
          <div><b>${esc(m.label)}</b><div class="muted">Requires Level ${m.minLevel} · ₹${m.cost}</div></div>
          <button type="button" class="btn ${ok ? 'btn-gold' : ''}" data-urack="${rid}" ${ok ? '' : 'disabled'}>${ok ? `Unlock ₹${m.cost}` : `LVL ${m.minLevel} · ₹${m.cost}`}</button>
        </div>
      `;
    }).join('');

    const upRows = STORE_UPGRADES.map((u) => {
      const bought = st.purchasedUpgrades.includes(u.id);
      const ok = !bought && st.level >= u.minLevel;
      return `
        <div class="list-row">
          <div><b>${esc(u.name)}</b> ${bought ? '<span class="badge-received">OWNED</span>' : `<span class="tag">LVL ${u.minLevel} · ₹${u.cost}</span>`}<div class="muted">${esc(u.desc)}</div></div>
          <button type="button" class="btn ${ok ? 'btn-green' : ''}" data-upg="${u.id}" ${ok ? '' : 'disabled'}>${bought ? '✓' : ok ? `₹${u.cost}` : `LVL ${u.minLevel} · ₹${u.cost}`}</button>
        </div>
      `;
    }).join('');

    const roadmapRows = LEVEL_PLAN.map((lp) => `
      <div class="list-row compact ${lp.level <= st.level ? 'done-row' : ''}">
        <div><b>LV ${lp.level}: ${esc(lp.title)}</b><div class="muted">${esc(lp.shelfUnlock)} · ${esc(lp.featureUnlock)}</div></div>
        <span class="tag">${lp.level <= st.level ? '✓' : `${lp.xpRequired} XP`}</span>
      </div>
    `).join('');

    sheetBody.innerHTML = `
      ${nextPlan ? `<div class="summary-bar"><div>Next: <b class="gold">LV ${nextPlan.level} ${esc(nextPlan.title)}</b> — ${esc(nextPlan.featureUnlock)}</div></div>` : ''}
      ${rackRows ? `<div class="col-title">Locked Store Bays</div><div class="list-stack">${rackRows}</div>` : ''}
      <div class="col-title" style="margin-top:8px;">Store Upgrades & Floors</div>
      <div class="list-stack">${upRows}</div>
      <div class="col-title" style="margin-top:8px;">30-Level Roadmap</div>
      <div class="list-stack">${roadmapRows}</div>
    `;
    sheetBody.querySelectorAll('[data-urack]').forEach((b) => { b.onclick = () => { callbacks.onUnlockRack?.(b.dataset.urack); renderUnlocksDrawer(lastState); }; });
    sheetBody.querySelectorAll('[data-upg]').forEach((b) => { b.onclick = () => { callbacks.onBuyUpgrade?.(b.dataset.upg); renderUnlocksDrawer(lastState); }; });
  }

  function renderSettingsDrawer(st) {
    sheetTitle.textContent = 'Store & Graphics Settings';
    sheetTabs.innerHTML = '';
    const ss = st.storeSettings;
    const g = st.graphics;
    const nameLocked = st.level < 2;
    const hoursLocked = st.level < 4;

    sheetBody.innerHTML = `
      <div class="settings-grid">
        <div class="field-box">
          <label class="field-lbl">Store Name ${nameLocked ? '(Unlocks LVL 2)' : ''}</label>
          <div style="display:flex;gap:6px;">
            <input id="inp-store-name" type="text" maxlength="20" class="search-input" value="${esc(ss.storeName)}" ${nameLocked ? 'disabled' : ''} />
            <button id="btn-save-name" type="button" class="btn btn-gold" ${nameLocked ? 'disabled' : ''}>Save</button>
          </div>
        </div>
        <div class="field-box">
          <label class="field-lbl">Operating Hours ${hoursLocked ? '(Unlocks LVL 4)' : ''}</label>
          <div style="display:flex;gap:6px;align-items:center;">
            <input id="inp-open-hr" type="number" min="5" max="14" class="search-input" value="${ss.openHour}" ${hoursLocked ? 'disabled' : ''} />
            <span>to</span>
            <input id="inp-close-hr" type="number" min="15" max="24" class="search-input" value="${ss.closeHour}" ${hoursLocked ? 'disabled' : ''} />
            <button id="btn-save-hrs" type="button" class="btn" ${hoursLocked ? 'disabled' : ''}>Set</button>
          </div>
        </div>
        <div class="field-box">
          <label class="field-lbl">Store Status Override</label>
          <div class="pill-wrap">
            <button type="button" class="chip-btn ${ss.manualOverride === 'auto' ? 'active' : ''}" data-ov="auto">Auto Hours</button>
            <button type="button" class="chip-btn ${ss.manualOverride === 'open' ? 'active' : ''}" data-ov="open">Force Open</button>
            <button type="button" class="chip-btn ${ss.manualOverride === 'closed' ? 'active' : ''}" data-ov="closed">Force Closed</button>
          </div>
        </div>
        <div class="field-box">
          <label class="field-lbl">Graphics Quality (Android FPS)</label>
          <div class="pill-wrap">
            <button type="button" class="chip-btn ${g.quality === 'low' ? 'active' : ''}" data-gq="low">Low</button>
            <button type="button" class="chip-btn ${g.quality === 'medium' ? 'active' : ''}" data-gq="medium">Medium</button>
            <button type="button" class="chip-btn ${g.quality === 'high' ? 'active' : ''}" data-gq="high">High</button>
          </div>
        </div>
        <div class="field-box">
          <label class="field-lbl">Visuals & Audio</label>
          <div class="pill-wrap">
            <button id="btn-tgl-shd" type="button" class="chip-btn ${g.shadows ? 'active' : ''}">Shadows: ${g.shadows ? 'ON' : 'OFF'}</button>
            <button id="btn-tgl-wx" type="button" class="chip-btn ${g.weatherEffects ? 'active' : ''}">Weather FX: ${g.weatherEffects ? 'ON' : 'OFF'}</button>
            <button id="btn-tgl-sfx" type="button" class="chip-btn ${!g.muted ? 'active' : ''}">Audio: ${g.muted ? 'OFF' : 'ON'}</button>
          </div>
        </div>
        <div class="field-box">
          <label class="field-lbl">Touch Look Sensitivity (${Number(g.sensitivity).toFixed(1)}×)</label>
          <input id="inp-sens" type="range" min="0.5" max="1.8" step="0.1" value="${g.sensitivity}" style="width:100%;" />
        </div>
      </div>
      <div class="sheet-footer" style="margin-top:12px;">
        <button id="btn-save-now" type="button" class="btn btn-green">Save Game Now</button>
        <button id="btn-trigger-reset" type="button" class="btn btn-red">New Game (Reset)</button>
      </div>
    `;
    sheetBody.querySelector('#btn-save-name')?.addEventListener('click', () => {
      callbacks.onUpdateStoreSettings?.({ storeName: sheetBody.querySelector('#inp-store-name').value });
      showToast('Store name updated!');
    });
    sheetBody.querySelector('#btn-save-hrs')?.addEventListener('click', () => {
      callbacks.onUpdateStoreSettings?.({
        openHour: Number(sheetBody.querySelector('#inp-open-hr').value),
        closeHour: Number(sheetBody.querySelector('#inp-close-hr').value),
      });
      showToast('Operating hours saved!');
    });
    sheetBody.querySelectorAll('[data-ov]').forEach((b) => {
      b.onclick = () => { callbacks.onUpdateStoreSettings?.({ manualOverride: b.dataset.ov }); renderSettingsDrawer(lastState); };
    });
    sheetBody.querySelectorAll('[data-gq]').forEach((b) => {
      b.onclick = () => { callbacks.onUpdateGraphics?.({ quality: b.dataset.gq }); renderSettingsDrawer(lastState); };
    });
    sheetBody.querySelector('#btn-tgl-shd').onclick = () => { callbacks.onUpdateGraphics?.({ shadows: !g.shadows }); renderSettingsDrawer(lastState); };
    sheetBody.querySelector('#btn-tgl-wx').onclick = () => { callbacks.onUpdateGraphics?.({ weatherEffects: !g.weatherEffects }); renderSettingsDrawer(lastState); };
    sheetBody.querySelector('#btn-tgl-sfx').onclick = () => { callbacks.onUpdateGraphics?.({ muted: !g.muted }); renderSettingsDrawer(lastState); };
    sheetBody.querySelector('#inp-sens').onchange = (e) => { callbacks.onUpdateGraphics?.({ sensitivity: Number(e.target.value) }); };
    sheetBody.querySelector('#btn-save-now').onclick = () => {
      const ok = callbacks.onSaveNow?.();
      showToast(ok ? 'Game progress saved safely!' : 'Save failed — check storage.');
    };
    sheetBody.querySelector('#btn-trigger-reset').onclick = () => { confirmModal.classList.remove('hidden'); };
  }

  function renderActiveDrawer() {
    if (!activeDrawer || !lastState) return;
    if (activeDrawer === 'supplier') renderSupplierDrawer(lastState);
    else if (activeDrawer === 'racks') renderRacksDrawer(lastState);
    else if (activeDrawer === 'staff') renderStaffDrawer(lastState);
    else if (activeDrawer === 'unlocks') renderUnlocksDrawer(lastState);
    else if (activeDrawer === 'settings') renderSettingsDrawer(lastState);
  }

  // Virtual joystick wiring
  let joyPointerId = null;
  function updateJoy(clientX, clientY) {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    callbacks.onJoystick?.(dx / maxR, dy / maxR);
  }
  joyZone.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    joyPointerId = e.pointerId;
    try { joyZone.setPointerCapture(e.pointerId); } catch {}
    updateJoy(e.clientX, e.clientY);
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  });
  const resetJoy = (e) => {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    joyKnob.style.transform = 'translate(0px, 0px)';
    callbacks.onJoystick?.(0, 0);
  };
  joyZone.addEventListener('pointerup', resetJoy);
  joyZone.addEventListener('pointercancel', resetJoy);

  const bindTurn = (el, dir) => {
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); callbacks.onTurnHold?.(dir); });
    const stop = () => callbacks.onTurnHold?.(0);
    el.addEventListener('pointerup', stop);
    el.addEventListener('pointercancel', stop);
    el.addEventListener('pointerleave', stop);
  };
  bindTurn(layer.querySelector('#btn-turn-l'), 1);
  bindTurn(layer.querySelector('#btn-turn-r'), -1);

  // Button bindings
  layer.querySelector('#btn-supplier').onclick = () => openDrawer('supplier');
  layer.querySelector('#btn-racks').onclick = () => {
    if (lastState?.targetedRackId) selectedRackId = lastState.targetedRackId;
    rackTab = 'closeup';
    openDrawer('racks');
  };
  layer.querySelector('#btn-staff').onclick = () => openDrawer('staff');
  layer.querySelector('#btn-unlocks').onclick = () => openDrawer('unlocks');
  layer.querySelector('#btn-settings').onclick = () => openDrawer('settings');
  layer.querySelector('#btn-map').onclick = () => { mapVisible = !mapVisible; minimapCard.classList.toggle('hidden', !mapVisible); };
  btnOpenBadge.onclick = () => callbacks.onToggleOpenSign?.();
  btnZoom.onclick = () => callbacks.onToggleZoom?.();
  btnRackView.onclick = () => {
    if (lastState?.targetedRackId) selectedRackId = lastState.targetedRackId;
    rackTab = 'closeup';
    openDrawer('racks');
  };
  btnPeek.onclick = () => callbacks.onTogglePeek?.();
  btnAction.onclick = (e) => { e.stopPropagation(); sfx.unlockAudio(); callbacks.onActionClick?.(); };
  compassPill.onclick = () => callbacks.onFocusObjective?.(currentObjective);
  drawer.querySelector('#btn-sheet-close').onclick = closeDrawer;

  confirmModal.querySelector('#btn-reset-cancel').onclick = () => confirmModal.classList.add('hidden');
  confirmModal.querySelector('#btn-reset-confirm').onclick = () => {
    confirmModal.classList.add('hidden');
    closeDrawer();
    startupModal.classList.add('hidden');
    callbacks.onStartNewGame?.();
  };

  startupModal.querySelector('#btn-continue').onclick = () => {
    sfx.unlockAudio();
    startupModal.classList.add('hidden');
    callbacks.onContinueGame?.();
  };
  startupModal.querySelector('#btn-new-game').onclick = () => {
    sfx.unlockAudio();
    if (lastState?.hasSave) {
      confirmModal.classList.remove('hidden');
    } else {
      startupModal.classList.add('hidden');
      callbacks.onStartNewGame?.();
    }
  };

  // Android hardware Back button closes open dialog/drawer first, then toggles Pause
  window.__tiroMartBackButton = () => {
    if (!confirmModal.classList.contains('hidden')) {
      confirmModal.classList.add('hidden');
      return true;
    }
    if (activeDrawer) {
      closeDrawer();
      return true;
    }
    if (!startupModal.classList.contains('hidden')) {
      return false;
    }
    callbacks.onTogglePause?.();
    return true;
  };

  return {
    showToast,
    configureStartup(hasSave, summary) {
      const btnCont = startupModal.querySelector('#btn-continue');
      const btnNew = startupModal.querySelector('#btn-new-game');
      const info = startupModal.querySelector('#startup-info');
      if (hasSave && summary) {
        btnCont.classList.remove('hidden');
        btnNew.textContent = 'New Game';
        info.classList.remove('hidden');
        info.innerHTML = `Saved: <b>${esc(summary.storeName)}</b> · LV ${summary.level} · Day ${summary.day} · ${esc(summary.clock)} · <b class="green">₹${summary.money}</b>`;
      } else {
        btnCont.classList.add('hidden');
        btnNew.textContent = 'Start New Store (Level 1)';
        info.classList.add('hidden');
      }
      startupModal.classList.remove('hidden');
    },
    setTopPeekLabel(active) { btnPeek.textContent = active ? '1P' : '👁'; },
    setZoomLabel(active) { btnZoom.style.borderColor = active ? '#fde047' : ''; btnZoom.style.background = active ? '#2563eb' : ''; },
    update(st) {
      lastState = st;
      hudStore.textContent = st.storeName;
      hudLevel.textContent = `LV ${st.level}/30`;
      const xpSpan = Math.max(1, st.nextXp - st.prevXp);
      const pct = st.level >= 30 ? 100 : Math.min(100, Math.round(((st.xp - st.prevXp) / xpSpan) * 100));
      hudBar.style.width = `${pct}%`;
      hudMoney.textContent = `₹${st.money}`;
      hudDay.textContent = `DAY ${st.day}`;
      hudClock.textContent = st.clock;
      hudSeason.textContent = st.seasonName.toUpperCase();
      hudWeather.textContent = st.weatherIcon;
      btnOpenBadge.textContent = st.isOpen ? 'OPEN' : 'CLOSED';
      btnOpenBadge.className = `status-pill ${st.isOpen ? 'open' : 'closed'}`;
      floorBadge.textContent = st.floor === 0 ? 'GF' : `F${st.floor}`;

      chipRating.textContent = `${st.rating.toFixed(1)}★`;
      chipStorage.textContent = `Stock ${st.storageUsed}/${st.storageCapacity}`;
      chipLow.textContent = `Low: ${st.lowStockCount}`;
      if (st.deliveredBoxCount > 0) {
        chipDelivery.classList.remove('hidden');
        chipDelivery.textContent = `📦 ${st.deliveredBoxCount} Bay`;
      } else {
        chipDelivery.classList.add('hidden');
      }
      if (st.carriedBox) {
        chipCarry.classList.remove('hidden');
        chipCarry.textContent = `Box: ${st.carriedBox.productName} ×${st.carriedBox.qty}`;
      } else {
        chipCarry.classList.add('hidden');
      }

      btnRackView.style.borderColor = st.targetedRackId ? '#fde047' : '';

      currentObjective = st.objective;
      if (currentObjective && st.started) {
        compassPill.classList.remove('hidden');
        compassArrow.textContent = currentObjective.arrow;
        compassText.textContent = `${currentObjective.text} (${currentObjective.dist}m)`;
      } else {
        compassPill.classList.add('hidden');
      }

      const ctx = st.actionCtx;
      if (ctx && st.started) {
        reticle.classList.add('targeted');
        targetPill.classList.remove('hidden');
        if (ctx.kind === 'product_slot') {
          targetPill.innerHTML = `${esc(ctx.productName)} <span class="gold">₹${ctx.price}</span><div class="sub">${ctx.rackId} Side ${ctx.side} · R${ctx.row} · Shelf ${ctx.stock}/${ctx.maxStock} · Storage ${ctx.storageQty}</div>`;
        } else if (ctx.kind === 'open_sign') {
          targetPill.innerHTML = `Store Entrance Sign<div class="sub">Currently ${ctx.isOpen ? 'OPEN' : 'CLOSED'}</div>`;
        } else if (ctx.kind === 'delivery_box') {
          targetPill.innerHTML = `Delivery Box<div class="sub">${ctx.qty}× ${esc(ctx.productName)}</div>`;
        } else if (ctx.kind === 'unlock_rack') {
          targetPill.innerHTML = `Locked ${ctx.rackId}<div class="sub">LVL ${ctx.minLevel} · ₹${ctx.cost}</div>`;
        } else if (ctx.kind === 'unlock_upgrade') {
          targetPill.innerHTML = `${esc(ctx.name)}<div class="sub">LVL ${ctx.minLevel} · ₹${ctx.cost}</div>`;
        } else if (ctx.kind === 'elevator') {
          targetPill.innerHTML = `Elevator<div class="sub">Floor ${st.floor === 0 ? 'GF' : `F${st.floor}`}</div>`;
        } else if (ctx.kind === 'store_box') {
          targetPill.innerHTML = `Storage Drop Pad<div class="sub">Store carried delivery box</div>`;
        } else if (ctx.kind === 'billing') {
          targetPill.innerHTML = `Billing Counter<div class="sub">Queue: ${ctx.queueCount}</div>`;
        } else if (ctx.kind === 'guide_customer') {
          targetPill.innerHTML = `${esc(ctx.archetype)} Shopper<div class="sub">Find ${esc(ctx.productName)} (${ctx.rackId}) · +₹${ctx.tip}</div>`;
        } else if (ctx.kind === 'spill') {
          targetPill.innerHTML = `Floor Spill<div class="sub">Clean for +₹5</div>`;
        } else {
          targetPill.innerHTML = `${esc(ctx.stationName || 'Station')}`;
        }
        btnAction.className = `action-btn ${ctx.kind === 'billing' ? 'billing' : ''} ${ctx.canAct ? '' : 'disabled'}`;
        btnAction.textContent = ctx.label;
      } else {
        reticle.classList.remove('targeted');
        targetPill.classList.add('hidden');
        btnAction.className = 'action-btn disabled';
        btnAction.textContent = 'LOOK AT TARGET';
      }

      drawMinimap(st.minimap);

      // Live refresh only the Orders ETA rows twice per second so tab clicks are never interrupted
      if (activeDrawer === 'supplier' && supplierTab === 'orders') {
        const now = performance.now();
        if (now - lastOrdersTick >= 500) {
          lastOrdersTick = now;
          const liveBody = sheetBody.querySelector('#orders-live-body');
          if (liveBody) {
            liveBody.innerHTML = st.orders.length
              ? st.orders.map((o) => `
                <div class="list-row">
                  <div>
                    <div style="font-weight:800;">Order #${o.id} <span class="badge-${o.status}">${o.status.toUpperCase()}</span></div>
                    <div class="muted">${o.items.map((it) => `${it.qty}× ${esc(it.productName)}`).join(', ')}</div>
                  </div>
                  <div style="text-align:right;">
                    <div class="gold" style="font-weight:800;">₹${o.totalCost}</div>
                    <div class="muted">${o.status === 'ordered' || o.status === 'in_transit' ? `ETA ${Math.ceil(o.remainingSec)}s` : o.status === 'delivered' ? 'At Bay' : 'Stored'}</div>
                  </div>
                </div>
              `).join('')
              : '<div class="muted" style="padding:18px;text-align:center;">No supplier orders yet.</div>';
          }
        }
      }
    },
  };
}
