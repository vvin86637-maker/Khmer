import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  thatchAlbedo: THREE.CanvasTexture;
  thatchBump: THREE.CanvasTexture;
  soilAlbedo: THREE.CanvasTexture;
  soilBump: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  plasterAlbedo: THREE.CanvasTexture;
  chalkboardAlbedo: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  fireflyGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createWoodPlankPair(anisotropy: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  const planks = 6;
  const plankH = size / planks;

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const toneShift = (seededNoise(p, 1, 13) - 0.5) * 16;
    const r = Math.round(68 + toneShift);
    const g = Math.round(45 + toneShift * 0.7);
    const b = Math.round(30 + toneShift * 0.5);

    cCtx.fillStyle = `rgb(${r},${g},${b})`;
    cCtx.fillRect(0, y0, size, plankH);

    bCtx.fillStyle = 'rgb(140,140,140)';
    bCtx.fillRect(0, y0, size, plankH);

    for (let i = 0; i < 28; i++) {
      const gy = y0 + seededNoise(p, i, 29) * plankH;
      const alpha = 0.08 + seededNoise(i, p, 41) * 0.14;
      cCtx.fillStyle = `rgba(22,14,9,${alpha})`;
      cCtx.fillRect(0, gy, size, 1.5);
      bCtx.fillStyle = `rgba(95,95,95,${alpha * 1.4})`;
      bCtx.fillRect(0, gy, size, 1.5);
    }

    cCtx.fillStyle = 'rgba(12,8,5,0.85)';
    cCtx.fillRect(0, y0, size, 2);
    bCtx.fillStyle = 'rgb(30,30,30)';
    bCtx.fillRect(0, y0, size, 2);
  }

  return {
    albedo: configureTexture(colorCanvas, true, 2, 2, anisotropy),
    bump: configureTexture(bumpCanvas, false, 2, 2, anisotropy),
  };
}

function createThatchPair(anisotropy: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#473925';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(110,110,110)';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 520; i++) {
    const x = seededNoise(i, 1, 7) * size;
    const y = seededNoise(i, 2, 11) * size;
    const len = 16 + seededNoise(i, 3, 19) * 26;
    const shade = Math.round(52 + seededNoise(i, 4, 23) * 44);
    cCtx.strokeStyle = `rgb(${shade + 16}, ${shade + 5}, ${Math.round(shade * 0.68)})`;
    cCtx.lineWidth = 1.6;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + (seededNoise(i, 5, 31) - 0.5) * 5, y + len);
    cCtx.stroke();

    const bVal = Math.round(90 + seededNoise(i, 6, 37) * 120);
    bCtx.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x, y + len);
    bCtx.stroke();
  }

  return {
    albedo: configureTexture(colorCanvas, true, 3, 3, anisotropy),
    bump: configureTexture(bumpCanvas, false, 3, 3, anisotropy),
  };
}

function createSoilAndGrassPair(anisotropy: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#33291e';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(125,125,125)';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = seededNoise(i, 10, 3) * size;
    const y = seededNoise(i, 20, 5) * size;
    const r = 1 + seededNoise(i, 30, 9) * 3.5;
    const tone = seededNoise(i, 40, 12);
    cCtx.fillStyle =
      tone > 0.55
        ? 'rgba(72, 54, 38, 0.35)'
        : tone > 0.25
          ? 'rgba(26, 34, 21, 0.32)'
          : 'rgba(18, 14, 10, 0.42)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bv = Math.round(90 + tone * 85);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    albedo: configureTexture(colorCanvas, true, 24, 24, anisotropy),
    bump: configureTexture(bumpCanvas, false, 24, 24, anisotropy),
  };
}

function createWeatheredStonePair(anisotropy: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#5c564b';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(135,135,135)';
  bCtx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * 64;
    for (let c = -1; c < 3; c++) {
      const x = c * 128 + offset;
      const v = Math.round((seededNoise(r, c, 77) - 0.5) * 18);
      cCtx.fillStyle = `rgb(${92 + v}, ${86 + v}, ${76 + v})`;
      cCtx.fillRect(x + 2, y + 2, 124, rowH - 4);
      bCtx.fillStyle = `rgb(${135 + v}, ${135 + v}, ${135 + v})`;
      bCtx.fillRect(x + 2, y + 2, 124, rowH - 4);
    }
    // Mortar seam
    cCtx.fillStyle = 'rgba(20, 22, 16, 0.72)';
    cCtx.fillRect(0, y, size, 3);
    bCtx.fillStyle = 'rgb(40,40,40)';
    bCtx.fillRect(0, y, size, 3);
  }

  // Moss & weathering speckles
  for (let i = 0; i < 420; i++) {
    const x = seededNoise(i, 7, 15) * size;
    const y = seededNoise(i, 9, 21) * size;
    const r = 1 + seededNoise(i, 11, 33) * 4;
    cCtx.fillStyle =
      i % 4 === 0 ? 'rgba(38, 58, 28, 0.28)' : 'rgba(28, 25, 22, 0.24)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  return {
    albedo: configureTexture(colorCanvas, true, 2, 2, anisotropy),
    bump: configureTexture(bumpCanvas, false, 2, 2, anisotropy),
  };
}

function createAgedPlasterTexture(anisotropy: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d4cfc3';
  ctx.fillRect(0, 0, size, size);

  // Fine mineral grain
  for (let i = 0; i < 950; i++) {
    const x = seededNoise(i, 2, 61) * size;
    const y = seededNoise(i, 4, 67) * size;
    const r = 0.8 + seededNoise(i, 6, 71) * 2.4;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(65,64,52,0.08)' : 'rgba(34,32,28,0.07)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle vertical damp monsoon streaks
  for (let i = 0; i < 24; i++) {
    const sx = seededNoise(i, 9, 83) * size;
    const sw = 2 + seededNoise(i, 11, 89) * 5;
    const sh = 40 + seededNoise(i, 13, 97) * 140;
    ctx.fillStyle = 'rgba(42, 46, 36, 0.08)';
    ctx.fillRect(sx, 0, sw, sh);
  }
  return configureTexture(canvas, true, 3, 2, anisotropy);
}

function createChalkboardTexture(anisotropy: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#18281f';
  ctx.fillRect(0, 0, 512, size);

  // Subtle chalk smudge & eerie Khmer-inspired geometric marks
  ctx.fillStyle = 'rgba(220, 226, 212, 0.14)';
  for (let i = 0; i < 18; i++) {
    ctx.fillRect(40 + i * 24, 54 + (i % 3) * 18, 16, 4);
  }
  ctx.strokeStyle = 'rgba(225, 228, 214, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(380, 128, 38, 0, Math.PI * 2);
  ctx.moveTo(350, 128);
  ctx.lineTo(410, 128);
  ctx.stroke();

  return configureTexture(canvas, true, 1, 1, anisotropy);
}

function createBarkTexture(anisotropy: number) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b2e24';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(22,16,12,0.55)' : 'rgba(75,58,44,0.35)';
    ctx.fillRect(0, y, size, 3);
  }
  return configureTexture(canvas, true, 1, 5, anisotropy);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFireflyGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(248, 255, 185, 1)');
  grad.addColorStop(0.35, 'rgba(218, 238, 120, 0.7)');
  grad.addColorStop(1, 'rgba(218, 238, 120, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextureSet(maxAnisotropy: number): ProceduralTextureSet {
  const wood = createWoodPlankPair(maxAnisotropy);
  const thatch = createThatchPair(maxAnisotropy);
  const soil = createSoilAndGrassPair(maxAnisotropy);
  const stone = createWeatheredStonePair(maxAnisotropy);
  const plasterAlbedo = createAgedPlasterTexture(maxAnisotropy);
  const chalkboardAlbedo = createChalkboardTexture(maxAnisotropy);
  const barkAlbedo = createBarkTexture(maxAnisotropy);
  const contactShadow = createContactShadowTexture();
  const fireflyGlow = createFireflyGlowTexture();

  return {
    woodAlbedo: wood.albedo,
    woodBump: wood.bump,
    thatchAlbedo: thatch.albedo,
    thatchBump: thatch.bump,
    soilAlbedo: soil.albedo,
    soilBump: soil.bump,
    stoneAlbedo: stone.albedo,
    stoneBump: stone.bump,
    plasterAlbedo,
    chalkboardAlbedo,
    barkAlbedo,
    contactShadow,
    fireflyGlow,
    dispose: () => {
      wood.albedo.dispose();
      wood.bump.dispose();
      thatch.albedo.dispose();
      thatch.bump.dispose();
      soil.albedo.dispose();
      soil.bump.dispose();
      stone.albedo.dispose();
      stone.bump.dispose();
      plasterAlbedo.dispose();
      chalkboardAlbedo.dispose();
      barkAlbedo.dispose();
      contactShadow.dispose();
      fireflyGlow.dispose();
    },
  };
}
