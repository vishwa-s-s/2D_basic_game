import * as THREE from 'three';

const faceTexCache = new Map();
const pkgTexCache = new Map();
const lockedTexCache = new Map();
const boxTexCache = new Map();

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
          ctx.fillStyle = (x + y) % 2 === 0 ? '#f7f2ea' : '#eee5d9';
          ctx.fillRect(x * half, y * half, half, half);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(x * half + 6, y * half + 6, half - 18, 12);
          ctx.strokeStyle = '#d4c5b3';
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
      ctx.fillStyle = '#5da444';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(134, 212, 92, 0.35)' : 'rgba(54, 118, 38, 0.25)';
        ctx.fillRect((i * 37) % w, (i * 53) % h, 8, 8);
      }
    },
    12,
    10
  );
}

export function createSidewalkTexture() {
  return makeCanvasTex(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#d1cbc3';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#a8a096';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, w / 2, h);
      ctx.strokeRect(w / 2, 0, w / 2, h);
      ctx.strokeRect(0, h / 2, w, h / 2);
    },
    12,
    10
  );
}

export function createRoadTexture() {
  return makeCanvasTex(
    256,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#374151';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect((i * 41) % w, (i * 29) % h, 4, 4);
      }
      // Curb lines
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, w, 5);
      ctx.fillRect(0, h - 5, w, 5);
      // Dashed yellow center divider
      ctx.fillStyle = '#fbbf24';
      for (let x = 10; x < w; x += 64) {
        ctx.fillRect(x, h / 2 - 4, 34, 8);
      }
    },
    6,
    1
  );
}

export function createBuildingFacadeTexture(baseColor = '#cbd5e1') {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      for (let y = 0; y < h; y += 64) {
        ctx.fillRect(0, y, w, 4);
      }
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
          const x = 18 + col * 58;
          const y = 20 + row * 72;
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x, y, 36, 44);
          ctx.fillStyle = '#93c5fd';
          ctx.fillRect(x + 4, y + 4, 28, 36);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(x + 6, y + 6, 8, 32);
        }
      }
    },
    1,
    1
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

export function createStoreSignTexture(storeName = 'TIRO MART') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const update = (nextName) => {
    const clean = String(nextName || 'TIRO MART').trim().toUpperCase().slice(0, 20) || 'TIRO MART';
    const grad = ctx.createLinearGradient(0, 0, 0, 160);
    grad.addColorStop(0, '#dc2626');
    grad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#5c1111';

    const words = clean.split(/\s+/);
    if (words.length >= 2 && clean.length <= 16) {
      const top = words[0];
      const bot = words.slice(1).join(' ');
      ctx.font = '900 66px system-ui, -apple-system, sans-serif';
      ctx.strokeText(top, 256, 56);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(top, 256, 56);
      ctx.font = '900 48px system-ui, -apple-system, sans-serif';
      ctx.strokeText(bot, 256, 118);
      ctx.fillStyle = '#ffd82e';
      ctx.fillText(bot, 256, 118);
    } else {
      const fs = clean.length > 14 ? 42 : clean.length > 10 ? 52 : 66;
      ctx.font = `900 ${fs}px system-ui, -apple-system, sans-serif`;
      ctx.strokeText(clean, 256, 82);
      ctx.fillStyle = '#ffd82e';
      ctx.fillText(clean, 256, 82);
    }
    tex.needsUpdate = true;
  };

  update(storeName);
  return { texture: tex, update };
}

export function createCheckoutSignTexture(storeName = 'TIRO MART') {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const update = (nextName) => {
    const clean = String(nextName || 'TIRO MART').trim().toUpperCase().slice(0, 16) || 'TIRO MART';
    ctx.fillStyle = '#6d28d9';
    ctx.fillRect(0, 0, 384, 96);
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 376, 88);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde047';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(clean, 192, 29);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px system-ui, -apple-system, sans-serif';
    ctx.fillText('BILLING / PAY', 192, 64);
    tex.needsUpdate = true;
  };

  update(storeName);
  return { texture: tex, update };
}

export function createOpenSignTexture(isOpen = true) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const update = (open) => {
    ctx.fillStyle = open ? '#15803d' : '#b91c1c';
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 148, 22);
    ctx.fill();
    ctx.strokeStyle = open ? '#dcfce7' : '#fecaca';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px system-ui, -apple-system, sans-serif';
    ctx.fillText(open ? 'OPEN' : 'CLOSED', 128, 66);
    ctx.fillStyle = open ? '#fde047' : '#fed7aa';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(open ? 'WELCOME IN' : 'SEE YOU SOON', 128, 118);
    tex.needsUpdate = true;
  };

  update(isOpen);
  return { texture: tex, update };
}

/**
 * Generates a detailed 256x256 human face texture mapped cleanly to the front
 * hemisphere of a SphereGeometry rotated by -PI/2 around Y (so u=0.5 faces +Z).
 */
export function createHumanFaceTexture({
  skin = '#e3ab82',
  eyeColor = '#3f2a1d',
  hairColor = '#1e1b18',
  expression = 'happy',
  ageGroup = 'adult',
  hasBeard = false,
  hasGlasses = false,
} = {}) {
  const key = `${skin}|${eyeColor}|${hairColor}|${expression}|${ageGroup}|${hasBeard}|${hasGlasses}`;
  if (faceTexCache.has(key)) return faceTexCache.get(key);

  const tex = makeCanvasTex(256, 256, (ctx, w, h) => {
    // Base skin
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, w, h);

    // Subtle facial shading & warm cheeks centered at (128, 128)
    const cheekGradL = ctx.createRadialGradient(104, 140, 2, 104, 140, 20);
    cheekGradL.addColorStop(0, 'rgba(218, 108, 102, 0.28)');
    cheekGradL.addColorStop(1, 'rgba(218, 108, 102, 0)');
    ctx.fillStyle = cheekGradL;
    ctx.fillRect(82, 118, 44, 44);

    const cheekGradR = ctx.createRadialGradient(152, 140, 2, 152, 140, 20);
    cheekGradR.addColorStop(0, 'rgba(218, 108, 102, 0.28)');
    cheekGradR.addColorStop(1, 'rgba(218, 108, 102, 0)');
    ctx.fillStyle = cheekGradR;
    ctx.fillRect(130, 118, 44, 44);

    // Forehead & jaw soft contour
    const jawShade = ctx.createRadialGradient(128, 126, 28, 128, 126, 78);
    jawShade.addColorStop(0, 'rgba(255,255,255,0.06)');
    jawShade.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = jawShade;
    ctx.fillRect(0, 0, w, h);

    // Eyes (sclera + iris + pupil + catchlight)
    const drawEye = (ex, ey) => {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 11.5, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,22,14,0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.arc(ex, ey, 5.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex, ey, 2.7, 0, Math.PI * 2);
      ctx.fill();

      // Catchlight sparkle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 2.0, ey - 1.8, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Upper lash line
      ctx.strokeStyle = '#1f1612';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ex, ey + 1.5, 11.5, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    };
    drawEye(109, 118);
    drawEye(147, 118);

    // Eyebrows varied by expression
    ctx.strokeStyle = ageGroup === 'senior' ? '#9ca3af' : hairColor;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    if (expression === 'annoyed') {
      ctx.beginPath(); ctx.moveTo(97, 102); ctx.lineTo(118, 108); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(159, 102); ctx.lineTo(138, 108); ctx.stroke();
    } else if (expression === 'thinking') {
      ctx.beginPath(); ctx.moveTo(97, 102); ctx.lineTo(118, 104); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(137, 100); ctx.lineTo(159, 98); ctx.stroke();
    } else if (expression === 'happy') {
      ctx.beginPath(); ctx.quadraticCurveTo(108, 96, 119, 104);
      ctx.beginPath(); ctx.moveTo(97, 104); ctx.quadraticCurveTo(108, 97, 119, 103); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(137, 103); ctx.quadraticCurveTo(148, 97, 159, 104); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(97, 104); ctx.lineTo(119, 104); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(137, 104); ctx.lineTo(159, 104); ctx.stroke();
    }

    // Subtle nose shading & nostrils
    ctx.fillStyle = 'rgba(110, 56, 36, 0.22)';
    ctx.beginPath();
    ctx.ellipse(128, 134, 6.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(85, 38, 22, 0.48)';
    ctx.beginPath(); ctx.arc(124, 141, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(132, 141, 1.9, 0, Math.PI * 2); ctx.fill();

    // Senior gentle expression lines
    if (ageGroup === 'senior') {
      ctx.strokeStyle = 'rgba(85, 45, 30, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(112, 89); ctx.lineTo(144, 89); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(106, 140); ctx.lineTo(113, 154); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(150, 140); ctx.lineTo(143, 154); ctx.stroke();
    }

    // Beard/mustache shadow for varied personas
    if (hasBeard) {
      ctx.fillStyle = ageGroup === 'senior' ? 'rgba(160,165,175,0.65)' : 'rgba(38,26,20,0.42)';
      ctx.beginPath();
      ctx.ellipse(128, 165, 28, 22, 0, 0, Math.PI);
      ctx.fill();
      ctx.fillRect(114, 148, 28, 5);
    }

    // Mouth / lips
    ctx.lineCap = 'round';
    if (expression === 'happy') {
      ctx.fillStyle = '#a8474c';
      ctx.beginPath();
      ctx.moveTo(112, 155);
      ctx.quadraticCurveTo(128, 168, 144, 155);
      ctx.quadraticCurveTo(128, 160, 112, 155);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(116, 156);
      ctx.quadraticCurveTo(128, 162, 140, 156);
      ctx.fill();
    } else if (expression === 'annoyed') {
      ctx.strokeStyle = '#8a3538';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(115, 161);
      ctx.quadraticCurveTo(128, 151, 141, 161);
      ctx.stroke();
    } else if (expression === 'thinking') {
      ctx.fillStyle = '#9b484b';
      ctx.beginPath();
      ctx.ellipse(130, 157, 7.5, 4.2, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#9c484c';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(114, 156);
      ctx.quadraticCurveTo(128, 160, 142, 156);
      ctx.stroke();
    }

    // Optional stylish eyeglasses
    if (hasGlasses) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(95, 108, 28, 19);
      ctx.strokeRect(133, 108, 28, 19);
      ctx.beginPath(); ctx.moveTo(123, 116); ctx.lineTo(133, 116); ctx.stroke();
    }
  });

  faceTexCache.set(key, tex);
  return tex;
}

export function createPackageLabelTexture(product) {
  const key = `${product.name}|${product.c1}|${product.c2}`;
  if (pkgTexCache.has(key)) return pkgTexCache.get(key);

  const tex = makeCanvasTex(128, 64, (ctx, w, h) => {
    ctx.fillStyle = product.c1 || '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = product.c2 || '#0f172a';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 14, w, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 18, w - 12, h - 34);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    const shortName = product.name.length > 11 ? product.name.slice(0, 10) + '.' : product.name;
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(shortName, w / 2, h / 2 + 2);
  });

  pkgTexCache.set(key, tex);
  return tex;
}

export function createLockedBannerTexture(title, minLevel, cost) {
  const key = `${title}|${minLevel}|${cost}`;
  if (lockedTexCache.has(key)) return lockedTexCache.get(key);

  const tex = makeCanvasTex(384, 144, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(6, 6, w - 12, h - 12, 20);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde047';
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.fillText(`🔒 ${title}`, w / 2, 46);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(`LVL ${minLevel}  •  ₹${cost}`, w / 2, 96);
  });

  lockedTexCache.set(key, tex);
  return tex;
}

export function createDeliveryBoxTexture(label = 'TIRO SUPPLY') {
  const key = String(label || 'TIRO SUPPLY');
  if (boxTexCache.has(key)) return boxTexCache.get(key);

  const tex = makeCanvasTex(192, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c89b6e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e5cfa8';
    ctx.fillRect(0, h / 2 - 12, w, 24);
    ctx.strokeStyle = '#8b633c';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(18, 16, w - 36, 36);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde047';
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    const short = key.length > 14 ? key.slice(0, 13) + '.' : key;
    ctx.fillText(short, w / 2, 34);
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('DELIVERY BOX', w / 2, 92);
  });

  boxTexCache.set(key, tex);
  return tex;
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

export function createDynamicShelfLabel(productName, price, stock, maxStock) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const update = (nextStock, nextMax = maxStock, lockedLevel = 0) => {
    ctx.fillStyle = lockedLevel > 0 ? '#1e293b' : '#0f172a';
    ctx.fillRect(0, 0, 512, 96);

    if (lockedLevel > 0) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
      ctx.lineWidth = 5;
      ctx.strokeRect(3, 3, 506, 90);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 32px system-ui, -apple-system, sans-serif';
      ctx.fillText(productName, 16, 48);
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.roundRect(334, 18, 164, 60, 12);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(`LVL ${lockedLevel}`, 416, 50);
      tex.needsUpdate = true;
      return;
    }

    const badgeBg = nextStock === 0 ? '#dc2626' : nextStock <= 2 ? '#d97706' : '#15803d';
    const badgeTxt = nextStock === 0 ? `0/${nextMax} EMPTY` : `${nextStock}/${nextMax}`;
    ctx.strokeStyle = nextStock === 0 ? '#fca5a5' : nextStock <= 2 ? '#fde047' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 506, 90);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const fs = productName.length > 14 ? 30 : productName.length > 10 ? 34 : 38;
    ctx.font = `800 ${fs}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(productName, 16, 36);

    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`₹${price}`, 16, 70);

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

  update(stock, maxStock, 0);
  return { texture: tex, update };
}

export function createSupplySignTexture(label = 'STORAGE ROOM') {
  return makeCanvasTex(384, 96, (ctx, w, h) => {
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px system-ui, -apple-system, sans-serif';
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
