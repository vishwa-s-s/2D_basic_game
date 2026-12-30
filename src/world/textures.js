import * as THREE from 'three';

function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createFloorTileTexture() {
  return makeCanvasTex(
    256,
    256,
    (ctx, w) => {
      const half = w / 2;
      for (let y = 0; y < 2; y++) {
        for (let x = 0; x < 2; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#f6efe6' : '#ede2d4';
          ctx.fillRect(x * half, y * half, half, half);
          ctx.strokeStyle = '#d4c3b0';
          ctx.lineWidth = 4;
          ctx.strokeRect(x * half + 2, y * half + 2, half - 4, half - 4);
        }
      }
    },
    12,
    10
  );
}

export function createCeilingPanelTexture() {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      for (let i = 0; i <= 4; i++) {
        const p = (i * w) / 4;
        ctx.beginPath();
        ctx.moveTo(p, 0); ctx.lineTo(p, h);
        ctx.moveTo(0, p); ctx.lineTo(w, p);
        ctx.stroke();
      }
    },
    6,
    5
  );
}

export function createGrassTexture() {
  return makeCanvasTex(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#62a847';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(134, 212, 92, 0.35)' : 'rgba(62, 128, 42, 0.25)';
        ctx.fillRect((i * 37) % w, (i * 53) % h, 8, 8);
      }
    },
    10,
    8
  );
}

export function createSidewalkTexture() {
  return makeCanvasTex(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#cdc6bd';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#a8a096';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, w / 2, h);
      ctx.strokeRect(w / 2, 0, w / 2, h);
      ctx.strokeRect(0, h / 2, w, h / 2);
    },
    10,
    8
  );
}

export function createAwningTexture() {
  return makeCanvasTex(
    256,
    128,
    (ctx, w, h) => {
      const stripes = 8;
      const sw = w / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fff7ed';
        ctx.fillRect(i * sw, 0, sw, h);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, h - 18, w, 18);
    },
    2,
    1
  );
}

export function createWatermelonTexture() {
  return makeCanvasTex(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#2d7c34';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#73be4d';
    for (let x = 0; x < w; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 8, h * 0.35, x - 4, h * 0.65, x + 6, h);
      ctx.lineTo(x + 14, h);
      ctx.bezierCurveTo(x + 4, h * 0.65, x + 16, h * 0.35, x + 8, 0);
      ctx.closePath();
      ctx.fill();
    }
  });
}

export function createStoreSignTexture() {
  return makeCanvasTex(512, 160, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#dc2626');
    grad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#5c1111';
    ctx.strokeText('TIRO', w * 0.5, 58);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('TIRO', w * 0.5, 58);
    ctx.font = '900 54px system-ui, -apple-system, sans-serif';
    ctx.strokeText('MART', w * 0.5, 118);
    ctx.fillStyle = '#ffd82e';
    ctx.fillText('MART', w * 0.5, 118);
  });
}

export function createDoorBadgeTexture(label) {
  return makeCanvasTex(256, 96, (ctx, w, h) => {
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.roundRect(6, 6, w - 12, h - 12, 18);
    ctx.fill();
    ctx.strokeStyle = '#dcfce7';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w * 0.5, h * 0.5 + 2);
  });
}

export function createCategoryBannerTexture(text, bg, accent) {
  return makeCanvasTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(8, 12, w - 16, h - 24, 24);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(16, 12, w - 32, 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = text.length > 12 ? '800 42px system-ui, -apple-system, sans-serif' : '900 52px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w * 0.5, h * 0.5 + 6);
  });
}

export function createRackHeaderTexture(rackId, shortLabel, accent) {
  return makeCanvasTex(384, 112, (ctx, w, h) => {
    ctx.fillStyle = '#172554';
    ctx.beginPath();
    ctx.roundRect(6, 6, w - 12, h - 12, 18);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(12, 6, w - 24, 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = '900 56px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'left';
    ctx.fillText(rackId, 28, h * 0.5 + 7);
    ctx.font = '800 38px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(shortLabel, w - 26, h * 0.5 + 7);
  });
}

export function createRowBadgeTexture(num, accent) {
  return makeCanvasTex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 36px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), w / 2, h / 2 + 2);
  });
}

export function createCheckoutSignTexture() {
  return makeCanvasTex(384, 96, (ctx, w, h) => {
    ctx.fillStyle = '#6d28d9';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BILLING / PAY', w * 0.5, h * 0.5 + 2);
  });
}

/**
 * Dynamic shelf-edge label clearly visible from 1.4m robot eye height showing
 * Product Name, Price (₹), and live stock quantity (e.g. 4/4, 2/4 LOW, 0/4 EMPTY).
 */
export function createDynamicShelfLabel(productName, price, stock, maxStock) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const update = (nextStock) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 96);

    const badgeBg = nextStock === 0 ? '#dc2626' : nextStock <= 2 ? '#d97706' : '#15803d';
    const badgeTxt = nextStock === 0 ? `0/${maxStock} EMPTY` : `${nextStock}/${maxStock}`;
    ctx.strokeStyle = nextStock === 0 ? '#fca5a5' : nextStock <= 2 ? '#fde047' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 506, 90);

    // Left: product name + price
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const fs = productName.length > 14 ? 30 : productName.length > 10 ? 34 : 38;
    ctx.font = `800 ${fs}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(productName, 16, 36);

    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`₹${price}`, 16, 70);

    // Right: live stock pill
    const pillW = nextStock === 0 ? 186 : 120;
    const pillX = 512 - pillW - 14;
    ctx.fillStyle = badgeBg;
    ctx.beginPath();
    ctx.roundRect(pillX, 18, pillW, 60, 12);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(badgeTxt, pillX + pillW / 2, 50);

    tex.needsUpdate = true;
  };

  update(stock);
  return { texture: tex, update };
}

export function createSupplySignTexture(label = 'SUPPLY DOCK') {
  return makeCanvasTex(384, 96, (ctx, w, h) => {
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 42px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w * 0.5, h * 0.5 + 2);
  });
}

export function createBubbleSprite(text, bgColor = '#0f172a', borderColor = '#38bdf8', textColor = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 20;
  sprite.scale.set(2.4, 0.6, 1);

  const update = (nextText, nextBg = bgColor, nextBorder = borderColor, nextColor = textColor, patienceRatio = null) => {
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = nextBg;
    ctx.beginPath();
    ctx.roundRect(14, 14, 484, 88, 28);
    ctx.fill();
    ctx.strokeStyle = nextBorder;
    ctx.lineWidth = 7;
    ctx.stroke();

    // Optional live patience bar rendered cleanly across the top inside edge
    if (patienceRatio !== null && Number.isFinite(patienceRatio)) {
      const ratio = Math.max(0, Math.min(1, patienceRatio));
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.beginPath();
      ctx.roundRect(42, 22, 428, 12, 6);
      ctx.fill();
      ctx.fillStyle = ratio > 0.55 ? '#4ade80' : ratio > 0.28 ? '#fbbf24' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(42, 22, Math.max(12, 428 * ratio), 12, 6);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(238, 102);
    ctx.lineTo(274, 102);
    ctx.lineTo(256, 122);
    ctx.closePath();
    ctx.fillStyle = nextBg;
    ctx.fill();
    ctx.fillStyle = nextColor;
    const len = nextText.length;
    const fs = len > 24 ? 26 : len > 18 ? 31 : 35;
    ctx.font = `800 ${fs}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textY = patienceRatio !== null ? 66 : 59;
    ctx.fillText(nextText, 256, textY);
    tex.needsUpdate = true;
  };

  update(text, bgColor, borderColor, textColor, null);
  sprite.userData.updateBubble = update;
  return sprite;
}
