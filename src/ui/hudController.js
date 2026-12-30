import { CHECKOUT, ENTRANCE, FLOOR, QUICK_SUPPLY_PAD, RACK_LAYOUT, SUPPLY_DOCK } from '../data/gameConfig.js';
import { CATEGORY_META, CATEGORY_ORDER, PRODUCTS, RACK_ORDER } from '../data/productCatalog.js';
import * as sfx from '../audio/sfx.js';

export function createHudController(root, callbacks) {
  let activeCategory = 'All';
  let searchQuery = '';
  let mapVisible = true;
  let joyForced = window.innerWidth <= 900 || window.matchMedia?.('(pointer: coarse)').matches;
  let toastTimer = null;
  let modalShown = false;
  let currentActionCtx = null;
  let currentObjective = null;

  const layer = document.createElement('div');
  layer.className = 'hud-root';
  layer.innerHTML = `
    <div class="top-left hud-interactive">
      <div class="stats-row">
        <div class="pill level-pill">
          <div class="level-star">★</div>
          <div>
            <div id="hud-level" class="level-title">LEVEL 1</div>
            <div class="bar-bg"><div id="hud-bar" class="bar-fill"></div></div>
          </div>
        </div>
        <div class="pill stat-mini">
          <div class="stat-cap">SERVED</div>
          <div id="hud-served" class="stat-val">0/10</div>
        </div>
        <div class="pill stat-mini">
          <div class="stat-cap">NEXT</div>
          <div id="hud-next" class="stat-val gold">10s</div>
        </div>
        <div class="pill stat-mini">
          <div class="stat-cap">SALES</div>
          <div id="hud-sales" class="stat-val green">₹0</div>
        </div>
        <button id="btn-catalog" type="button" class="btn btn-gold">80 ITEMS</button>
      </div>
      <div class="unlocks-row">
        <span id="chip-rating" class="chip active">4.5★</span>
        <span id="chip-streak" class="chip streak hidden">🔥×2</span>
        <span id="chip-supply" class="chip active">Supply 8/8</span>
        <span class="chip active">Clean ✓</span>
        <span id="chip-stocker" class="chip">L2 Stocker</span>
        <span id="chip-biller" class="chip">L3 Auto-Bill</span>
        <span id="chip-low" class="chip">Low: 0</span>
      </div>
    </div>

    <button id="compass-pill" type="button" class="compass-pill hud-interactive hidden">
      <span id="compass-arrow" class="compass-arrow">↑</span>
      <span id="compass-text">Head to Billing</span>
    </button>

    <div class="top-right hud-interactive">
      <div id="minimap-card" class="minimap-card">
        <canvas id="minimap-canvas" width="144" height="124"></canvas>
      </div>
      <div class="tool-row">
        <button id="btn-map" type="button" class="btn">Map</button>
        <button id="btn-peek" type="button" class="btn">Peek</button>
        <button id="btn-pad" type="button" class="btn">Pad</button>
        <button id="btn-pause" type="button" class="btn">Pause</button>
        <button id="btn-speed" type="button" class="btn">1×</button>
        <button id="btn-mute" type="button" class="btn">SFX</button>
      </div>
    </div>

    <div id="reticle" class="reticle"></div>
    <div id="target-pill" class="target-pill hidden"></div>
    <div id="toast" class="toast hidden"></div>

    <div id="joystick-zone" class="joystick-zone hud-interactive ${joyForced ? '' : 'hidden'}">
      <div id="joystick-knob" class="joystick-knob"></div>
    </div>

    <div class="action-cluster hud-interactive">
      <div class="turn-row ${joyForced ? '' : 'hidden'}" id="turn-row">
        <button id="btn-turn-l" type="button" class="turn-btn" aria-label="Turn Left">◀</button>
        <button id="btn-turn-r" type="button" class="turn-btn" aria-label="Turn Right">▶</button>
      </div>
      <button id="btn-action" type="button" class="action-btn disabled">FACE SHELF / POS</button>
    </div>

    <div class="desktop-hint">WASD: Walk · Drag / Q: Look · E / Space: Refill / Guide / Bill · M: Top Peek</div>
  `;
  root.appendChild(layer);

  const catDrawer = document.createElement('div');
  catDrawer.className = 'catalog-drawer hidden hud-interactive';
  catDrawer.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;">
      <div>
        <div style="font-size:14px;font-weight:900;color:#fde047;">80 Product Locator</div>
        <div style="font-size:11px;color:#cbd5e1;">Tap an item to shine a guide beacon on its rack</div>
      </div>
      <button id="btn-cat-close" type="button" class="btn" style="background:#b91c1c;">✕</button>
    </div>
    <input id="cat-search" type="search" class="search-input" placeholder="Search item or rack (e.g. Apple, V3, Milk)..." />
    <div id="cat-filters" class="filter-grid"></div>
    <div id="cat-list" class="catalog-list"></div>
  `;
  root.appendChild(catDrawer);

  const modal = document.createElement('div');
  modal.className = 'modal-backdrop hidden hud-interactive';
  modal.innerHTML = `
    <div class="modal-card">
      <div style="font-size:34px;">🏆</div>
      <div id="mod-title" style="font-size:22px;font-weight:900;color:#fde047;">LEVEL 1 COMPLETE!</div>
      <div id="mod-sub" style="font-size:13px;color:#e2e8f0;margin-top:4px;">Level 2 Unlocked!</div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-cap">RATING</div><div id="mod-rating" class="stat-val gold">4.5★</div></div>
        <div class="stat-box"><div class="stat-cap">SALES</div><div id="mod-sales" class="stat-val green">₹0</div></div>
        <div class="stat-box"><div class="stat-cap">BEST STREAK</div><div id="mod-streak" class="stat-val">0</div></div>
        <div class="stat-box"><div class="stat-cap">GUIDES / REFILLS</div><div id="mod-help" class="stat-val">0 / 0</div></div>
      </div>
      <div style="display:flex;gap:10px;justify-content:center;">
        <button id="btn-mod-replay" type="button" class="btn">Replay</button>
        <button id="btn-mod-next" type="button" class="btn" style="background:#16a34a;border-color:#86efac;">Next Level →</button>
      </div>
    </div>
  `;
  root.appendChild(modal);

  // Refs
  const hudLevel = layer.querySelector('#hud-level');
  const hudBar = layer.querySelector('#hud-bar');
  const hudServed = layer.querySelector('#hud-served');
  const hudNext = layer.querySelector('#hud-next');
  const hudSales = layer.querySelector('#hud-sales');
  const chipRating = layer.querySelector('#chip-rating');
  const chipStreak = layer.querySelector('#chip-streak');
  const chipSupply = layer.querySelector('#chip-supply');
  const chipStocker = layer.querySelector('#chip-stocker');
  const chipBiller = layer.querySelector('#chip-biller');
  const chipLow = layer.querySelector('#chip-low');
  const compassPill = layer.querySelector('#compass-pill');
  const compassArrow = layer.querySelector('#compass-arrow');
  const compassText = layer.querySelector('#compass-text');
  const reticle = layer.querySelector('#reticle');
  const targetPill = layer.querySelector('#target-pill');
  const toastEl = layer.querySelector('#toast');
  const btnAction = layer.querySelector('#btn-action');
  const btnPeek = layer.querySelector('#btn-peek');
  const btnPause = layer.querySelector('#btn-pause');
  const btnSpeed = layer.querySelector('#btn-speed');
  const btnMute = layer.querySelector('#btn-mute');
  const minimapCard = layer.querySelector('#minimap-card');
  const mapCanvas = layer.querySelector('#minimap-canvas');
  const mapCtx = mapCanvas.getContext('2d');
  const joyZone = layer.querySelector('#joystick-zone');
  const joyKnob = layer.querySelector('#joystick-knob');
  const turnRow = layer.querySelector('#turn-row');

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2600);
  }

  function drawMinimap(mm) {
    if (!mapVisible) return;
    const W = mapCanvas.width;
    const H = mapCanvas.height;
    mapCtx.fillStyle = '#0f172a';
    mapCtx.fillRect(0, 0, W, H);

    const sx = (wx) => ((wx + FLOOR.halfW) / FLOOR.width) * (W - 8) + 4;
    const sz = (wz) => ((wz + FLOOR.halfD) / FLOOR.depth) * (H - 8) + 4;

    mapCtx.fillStyle = '#1e293b';
    mapCtx.fillRect(4, 4, W - 8, H - 8);

    // Entrance
    mapCtx.fillStyle = '#22c55e';
    mapCtx.fillRect(sx(ENTRANCE.centerX - 3), 2, (6 / FLOOR.width) * (W - 8), 4);

    // Cyan Supply Pads
    for (const pad of [QUICK_SUPPLY_PAD, SUPPLY_DOCK]) {
      mapCtx.fillStyle = '#06b6d4';
      mapCtx.beginPath();
      mapCtx.arc(sx(pad.x), sz(pad.z), 4.2, 0, Math.PI * 2);
      mapCtx.fill();
    }

    // Billing Counter
    mapCtx.fillStyle = '#7c3aed';
    mapCtx.fillRect(
      sx(CHECKOUT.x - CHECKOUT.w / 2),
      sz(CHECKOUT.z - CHECKOUT.d / 2),
      (CHECKOUT.w / FLOOR.width) * (W - 8),
      (CHECKOUT.d / FLOOR.depth) * (H - 8)
    );

    // 12 Racks
    const lowSet = new Set(mm.lowRacks || []);
    for (const rid of RACK_ORDER) {
      const r = RACK_LAYOUT[rid];
      mapCtx.fillStyle = rid === mm.locatedRackId ? '#22d3ee' : lowSet.has(rid) ? '#ef4444' : r.isProduce ? '#22c55e' : '#94a3b8';
      mapCtx.fillRect(
        sx(r.x - r.w / 2),
        sz(r.z - r.d / 2),
        (r.w / FLOOR.width) * (W - 8),
        (r.d / FLOOR.depth) * (H - 8)
      );
    }

    const dot = (x, z, col, rad = 3) => {
      mapCtx.fillStyle = col;
      mapCtx.beginPath();
      mapCtx.arc(sx(x), sz(z), rad, 0, Math.PI * 2);
      mapCtx.fill();
    };
    if (mm.cleaner) dot(mm.cleaner.x, mm.cleaner.z, '#2dd4bf', 3);
    if (mm.stocker) dot(mm.stocker.x, mm.stocker.z, '#fb923c', 3.2);
    if (mm.biller) dot(mm.biller.x, mm.biller.z, '#c084fc', 3.2);

    // Color-coded shoppers by live state
    for (const c of mm.customers) {
      const col = c.state === 'AT_CHECKOUT' ? '#fde047'
        : c.state === 'NEEDS_HELP' ? '#22d3ee'
          : c.state === 'WAITING_RESTOCK' ? '#f87171'
            : '#ffffff';
      dot(c.x, c.z, col, 2.8);
    }

    // Player Service Robot arrow + FOV cone
    const px = sx(mm.player.x);
    const pz = sz(mm.player.z);
    const ang = Math.atan2(-Math.cos(mm.player.yaw), -Math.sin(mm.player.yaw));
    mapCtx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    mapCtx.beginPath();
    mapCtx.moveTo(px, pz);
    mapCtx.arc(px, pz, 18, ang - 0.52, ang + 0.52);
    mapCtx.closePath();
    mapCtx.fill();

    mapCtx.fillStyle = '#38bdf8';
    mapCtx.beginPath();
    mapCtx.arc(px, pz, 4, 0, Math.PI * 2);
    mapCtx.fill();
    mapCtx.strokeStyle = '#ffffff';
    mapCtx.lineWidth = 1.5;
    mapCtx.stroke();
  }

  function renderCatalog() {
    const fEl = catDrawer.querySelector('#cat-filters');
    fEl.innerHTML = '';
    for (const cat of CATEGORY_ORDER) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn';
      if (activeCategory === cat) {
        b.style.background = '#f59e0b';
        b.style.color = '#0f172a';
      }
      b.textContent = cat === 'All' ? 'All (80)' : CATEGORY_META[cat].short;
      b.onclick = () => { activeCategory = cat; renderCatalog(); };
      fEl.appendChild(b);
    }

    const lEl = catDrawer.querySelector('#cat-list');
    lEl.innerHTML = '';
    const q = searchQuery.trim().toLowerCase();
    for (const p of PRODUCTS) {
      if (activeCategory !== 'All' && p.category !== activeCategory) continue;
      if (q && !(p.name + ' ' + p.rack + ' ' + p.category).toLowerCase().includes(q)) continue;
      const stInfo = callbacks.getProductStock?.(p.name) || { stock: 4, maxStock: 4 };
      const stCol = stInfo.stock === 0 ? '#ef4444' : stInfo.stock <= 2 ? '#d97706' : '#15803d';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-item';
      btn.innerHTML = `
        <span style="display:flex;align-items:center;gap:7px;min-width:0;">
          <span style="width:10px;height:10px;border-radius:50%;background:${p.c1};border:1px solid ${p.c2};flex-shrink:0;"></span>
          <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.name}</span>
        </span>
        <span style="display:flex;gap:4px;flex-shrink:0;font-size:10px;font-weight:800;">
          <span style="background:${stCol};border-radius:5px;padding:2px 5px;">${stInfo.stock}/${stInfo.maxStock}</span>
          <span style="background:${CATEGORY_META[p.category].color};border-radius:5px;padding:2px 5px;">${p.rack}·${p.mirrored ? 'A/B' : p.side}·R${p.row}</span>
        </span>
      `;
      btn.onclick = () => {
        catDrawer.classList.add('hidden');
        callbacks.onLocateProduct?.(p);
      };
      lEl.appendChild(btn);
    }
  }

  // Independent virtual joystick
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

  compassPill.onclick = () => callbacks.onFocusObjective?.(currentObjective);
  layer.querySelector('#btn-catalog').onclick = () => {
    catDrawer.classList.toggle('hidden');
    if (!catDrawer.classList.contains('hidden')) renderCatalog();
  };
  catDrawer.querySelector('#btn-cat-close').onclick = () => catDrawer.classList.add('hidden');
  catDrawer.querySelector('#cat-search').addEventListener('input', (e) => { searchQuery = e.target.value; renderCatalog(); });
  layer.querySelector('#btn-map').onclick = () => { mapVisible = !mapVisible; minimapCard.classList.toggle('hidden', !mapVisible); };
  btnPeek.onclick = () => callbacks.onTogglePeek?.();
  layer.querySelector('#btn-pad').onclick = () => {
    joyForced = !joyForced;
    joyZone.classList.toggle('hidden', !joyForced);
    turnRow.classList.toggle('hidden', !joyForced);
  };
  btnPause.onclick = () => callbacks.onTogglePause?.();
  btnSpeed.onclick = () => callbacks.onToggleSpeed?.();
  btnMute.onclick = () => { sfx.setMuted(!sfx.isMuted()); btnMute.textContent = sfx.isMuted() ? 'Muted' : 'SFX'; };
  btnAction.onclick = (e) => { e.stopPropagation(); callbacks.onActionClick?.(); };
  modal.querySelector('#btn-mod-next').onclick = () => { modalShown = false; modal.classList.add('hidden'); callbacks.onStartNextLevel?.(); };
  modal.querySelector('#btn-mod-replay').onclick = () => { modalShown = false; modal.classList.add('hidden'); callbacks.onReplayLevel?.(); };

  window.__tiroMartBackButton = () => {
    if (!catDrawer.classList.contains('hidden')) {
      catDrawer.classList.add('hidden');
      return true;
    }
    callbacks.onTogglePause?.();
    return true;
  };

  renderCatalog();

  return {
    showToast,
    setTopPeekLabel(active) { btnPeek.textContent = active ? '1st-P' : 'Peek'; },
    update(st) {
      hudLevel.textContent = st.levelLabel;
      hudServed.textContent = `${st.served}/${st.target}`;
      hudNext.textContent = `${st.nextCustomerSec}s`;
      hudSales.textContent = `₹${st.revenue}`;
      hudBar.style.width = `${Math.min(100, Math.round((st.served / st.target) * 100))}%`;
      btnPause.textContent = st.paused ? 'Play' : 'Pause';
      btnSpeed.textContent = `${st.speedMult}×`;

      chipRating.textContent = `${st.rating.toFixed(1)}★`;
      chipRating.className = `chip ${st.rating >= 4.0 ? 'active' : st.rating >= 3.0 ? 'warn' : 'danger'}`;

      const streakMult = st.streak >= 5 ? 3 : st.streak >= 3 ? 2 : 1;
      if (streakMult > 1) {
        chipStreak.classList.remove('hidden');
        chipStreak.textContent = `🔥×${streakMult}`;
      } else {
        chipStreak.classList.add('hidden');
      }

      chipSupply.textContent = `Supply ${st.supply}/${st.maxSupply}`;
      chipSupply.className = `chip ${st.supply === 0 ? 'danger' : st.supply <= 2 ? 'warn' : 'active'}`;

      chipStocker.classList.toggle('active', st.stockerUnlocked);
      chipStocker.textContent = st.stockerUnlocked ? 'Stocker ✓' : 'L2 Stocker';
      chipBiller.classList.toggle('active', st.autoBillerUnlocked);
      chipBiller.textContent = st.autoBillerUnlocked ? 'Auto-Bill ✓' : 'L3 Auto-Bill';
      chipLow.textContent = `Low: ${st.lowStockCount}`;

      // Compass priority objective pill
      currentObjective = st.objective;
      if (currentObjective) {
        compassPill.classList.remove('hidden');
        compassArrow.textContent = currentObjective.arrow;
        compassText.textContent = `${currentObjective.text} (${currentObjective.dist}m)`;
      } else {
        compassPill.classList.add('hidden');
      }

      // Reticle & live action button across all 5 interaction types
      currentActionCtx = st.actionCtx;
      if (currentActionCtx) {
        reticle.classList.add('targeted');
        targetPill.classList.remove('hidden');
        if (currentActionCtx.kind === 'product_slot') {
          targetPill.innerHTML = `${currentActionCtx.productName} <span style="color:#fde047;">₹${currentActionCtx.price}</span><div class="sub">${currentActionCtx.rackId} Side ${currentActionCtx.side} · Row ${currentActionCtx.row} · Stock ${currentActionCtx.stock}/${currentActionCtx.maxStock}</div>`;
          btnAction.className = `action-btn ${currentActionCtx.canAct ? '' : 'disabled'}`;
          btnAction.textContent = `[E] ${currentActionCtx.label}`;
        } else if (currentActionCtx.kind === 'guide_customer') {
          targetPill.innerHTML = `${currentActionCtx.archetype} Shopper<div class="sub">Looking for ${currentActionCtx.productName} (${currentActionCtx.rackId}) · +₹${currentActionCtx.tip}</div>`;
          btnAction.className = 'action-btn';
          btnAction.textContent = `[E] ${currentActionCtx.label}`;
        } else if (currentActionCtx.kind === 'supply') {
          targetPill.innerHTML = `${currentActionCtx.stationName}<div class="sub">Reload Robot Cargo Supply (${st.supply}/${st.maxSupply})</div>`;
          btnAction.className = `action-btn ${currentActionCtx.canAct ? '' : 'disabled'}`;
          btnAction.textContent = `[E] ${currentActionCtx.label}`;
        } else if (currentActionCtx.kind === 'billing') {
          targetPill.innerHTML = `Billing Counter<div class="sub">Queue: ${currentActionCtx.queueCount} shopper${currentActionCtx.queueCount === 1 ? '' : 's'}</div>`;
          btnAction.className = `action-btn billing ${currentActionCtx.canAct ? '' : 'disabled'}`;
          btnAction.textContent = currentActionCtx.canAct ? `[E] ${currentActionCtx.label}` : 'NO QUEUE';
        } else if (currentActionCtx.kind === 'spill') {
          targetPill.innerHTML = `Floor Spill<div class="sub">Clean for +₹5 bonus</div>`;
          btnAction.className = 'action-btn';
          btnAction.textContent = '[E] CLEAN +₹5';
        }
      } else {
        reticle.classList.remove('targeted');
        targetPill.classList.add('hidden');
        btnAction.className = 'action-btn disabled';
        btnAction.textContent = 'FACE SHELF / POS';
      }

      drawMinimap(st.minimap);

      if (st.levelComplete && !modalShown) {
        modalShown = true;
        modal.querySelector('#mod-title').textContent = `${st.levelLabel} COMPLETE!`;
        modal.querySelector('#mod-sub').textContent = `${st.unlockLabel} Unlocked!`;
        modal.querySelector('#mod-rating').textContent = `${st.rating.toFixed(1)}★`;
        modal.querySelector('#mod-sales').textContent = `₹${st.revenue}`;
        modal.querySelector('#mod-streak').textContent = String(st.bestStreak);
        modal.querySelector('#mod-help').textContent = `${st.guidesCount} / ${st.refillsCount}`;
        modal.querySelector('#btn-mod-next').textContent = st.level >= 3 ? 'Play Again →' : `Start ${st.unlockLabel} →`;
        modal.classList.remove('hidden');
      }
    },
  };
}
