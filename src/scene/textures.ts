import * as THREE from 'three';

function finalizeColorTex(canvas: HTMLCanvasElement, maxAniso: number, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createGraniteTextures(maxAniso: number): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d343d';
  ctx.fillRect(0, 0, size, size);

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Deterministic subtle honed mineral speckle
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.9;
    const v = 34 + Math.floor(rand() * 32);
    ctx.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
    ctx.fillRect(x, y, r, r);
    const bv = 108 + Math.floor(rand() * 44);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, r, r);
  }
  // Faint matte grid seams like modular epoxy lab slabs
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const map = finalizeColorTex(c, maxAniso, true);
  map.repeat.set(3, 2);
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  bumpMap.anisotropy = maxAniso;
  return { map, bumpMap };
}

export function createWoodTexture(maxAniso: number, baseHex = '#9a6b43', streakHex = '#7c512e'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = streakHex;
  for (let y = 0; y < 256; y += 3) {
    ctx.globalAlpha = 0.14 + Math.sin(y * 0.17) * 0.08 + ((y * 37) % 10) * 0.012;
    ctx.lineWidth = 1.5 + ((y * 13) % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.018 + y * 0.08) * 3.5);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finalizeColorTex(c, maxAniso, true);
}

export function createLabTileTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e6ecf2';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#d3dce6';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = finalizeColorTex(c, maxAniso, true);
  tex.repeat.set(8, 3);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createBuretteScaleTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 1024);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';

  const topPad = 48;
  const bottomPad = 48;
  const span = 1024 - topPad - bottomPad;
  for (let ml = 0; ml <= 50; ml++) {
    const y = topPad + (ml / 50) * span;
    const isMajor = ml % 5 === 0;
    const len = isMajor ? 56 : 26;
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(96, y);
    ctx.lineTo(96 + len, y);
    ctx.stroke();
    if (isMajor) {
      ctx.fillText(String(ml), 160, y);
    }
  }
  return finalizeColorTex(c, maxAniso);
}

export function createRulerScaleTexture(maxAniso: number, maxCm = 100): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f3ebd8';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.strokeStyle = '#1e293b';
  ctx.fillStyle = '#0f172a';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';

  const pad = 28;
  const span = 1024 - pad * 2;
  const step = maxCm > 150 ? 10 : 1;
  for (let v = 0; v <= maxCm; v += step) {
    const x = pad + (v / maxCm) * span;
    const isMajor = maxCm > 150 ? v % 50 === 0 : v % 10 === 0;
    const isMid = maxCm > 150 ? v % 25 === 0 : v % 5 === 0;
    const h = isMajor ? 48 : isMid ? 32 : 18;
    ctx.lineWidth = isMajor ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    if (isMajor) {
      ctx.fillText(String(v), x, 78);
    }
  }
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(maxCm > 150 ? 'cm (4-wire scale)' : 'cm', 512, 112);
  return finalizeColorTex(c, maxAniso);
}

export function createMeterDialTexture(
  maxAniso: number,
  label: string,
  minVal: number,
  maxVal: number,
  accentHex = '#b91c1c'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eceff3';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 368);

  const cx = 256;
  const cy = 310;
  const r = 212;

  // Arc
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();

  const ticks = 10;
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= ticks; i++) {
    const t = i / ticks;
    const angle = Math.PI * (1.18 + t * 0.64);
    const inner = i % 2 === 0 ? r - 26 : r - 14;
    ctx.strokeStyle = i === ticks / 2 && minVal < 0 ? accentHex : '#0f172a';
    ctx.lineWidth = i % 2 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
    ctx.stroke();

    if (i % 2 === 0) {
      const val = minVal + (maxVal - minVal) * t;
      const str = Number.isInteger(val) ? String(val) : val.toFixed(1);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(str, cx + Math.cos(angle) * (r - 54), cy + Math.sin(angle) * (r - 54));
    }
  }

  ctx.fillStyle = accentHex;
  ctx.font = '700 50px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(label, cx, 212);

  return finalizeColorTex(c, maxAniso);
}

export function createCrossPaperTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fafaf9';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 492);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(140, 140);
  ctx.lineTo(372, 372);
  ctx.moveTo(372, 140);
  ctx.lineTo(140, 372);
  ctx.stroke();
  return finalizeColorTex(c, maxAniso);
}

export function createProtractorBoardTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f9f8f4';
  ctx.fillRect(0, 0, 1024, 1024);

  const cx = 512;
  const cy = 512;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Degree ring
  const r = 390;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const inner = isMajor ? r - 24 : r - 11;
    ctx.lineWidth = isMajor ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r);
    ctx.stroke();
    if (isMajor) {
      ctx.fillText(`${deg}°`, cx + Math.cos(rad) * (r + 30), cy + Math.sin(rad) * (r + 30));
    }
  }
  return finalizeColorTex(c, maxAniso);
}

export function createLabelTexture(maxAniso: number, title: string, subtitle: string, accent = '#1d4ed8'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 192);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 22);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 188);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, 256, 98);
  ctx.fillStyle = '#475569';
  ctx.font = '500 28px "IBM Plex Mono", monospace';
  ctx.fillText(subtitle, 256, 146);
  return finalizeColorTex(c, maxAniso);
}
