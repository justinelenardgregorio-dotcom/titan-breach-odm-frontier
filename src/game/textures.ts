import * as THREE from 'three';
import { RegimentId } from './types';

export interface ProceduralTextureSet {
  cobble: THREE.CanvasTexture;
  cobbleNormal: THREE.CanvasTexture;
  cobbleRoughness: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  wallMasonry: THREE.CanvasTexture;
  wallNormal: THREE.CanvasTexture;
  halfTimber: THREE.CanvasTexture;
  halfTimberNormal: THREE.CanvasTexture;
  roofTiles: THREE.CanvasTexture;
  roofNormal: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  treeBarkNormal: THREE.CanvasTexture;
  foliageCanopy: THREE.CanvasTexture;
  titanSkin: THREE.CanvasTexture;
  titanSkinNormal: THREE.CanvasTexture;
  colossalMuscle: THREE.CanvasTexture;
  colossalMuscleNormal: THREE.CanvasTexture;
  clothNormal: THREE.CanvasTexture;
  bladeSteel: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  animeToonRamp: THREE.DataTexture;
  cloakCrests: Record<RegimentId, THREE.CanvasTexture>;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height/albedo canvas into a tangent-space Normal Map via Sobel filtering.
 */
function createNormalMapFromCanvas(
  srcCanvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  strength = 2.4
): THREE.CanvasTexture {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const srcCtx = srcCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sampleLuma = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    const idx = (wy * w + wx) * 4;
    return (srcData[idx] * 0.299 + srcData[idx + 1] * 0.587 + srcData[idx + 2] * 0.114) / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleLuma(x - 1, y - 1);
      const t = sampleLuma(x, y - 1);
      const tr = sampleLuma(x + 1, y - 1);
      const l = sampleLuma(x - 1, y);
      const r = sampleLuma(x + 1, y);
      const bl = sampleLuma(x - 1, y + 1);
      const b = sampleLuma(x, y + 1);
      const br = sampleLuma(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return configureTexture(outCanvas, repeatX, repeatY, maxAnisotropy, false);
}

function createRoughnessFromHeight(
  heightCanvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  minRough = 0.42,
  maxRough = 0.96
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcData = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  for (let i = 0; i < srcData.length; i += 4) {
    const luma = srcData[i] / 255;
    // Higher ridges (polished cobble tops) are smoother; recessed crevices are rougher
    const rough = THREE.MathUtils.lerp(maxRough, minRough, luma);
    const val = Math.round(THREE.MathUtils.clamp(rough, 0, 1) * 255);
    dst[i] = val;
    dst[i + 1] = val;
    dst[i + 2] = val;
    dst[i + 3] = 255;
  }
  outCtx.putImageData(outImg, 0, 0);
  return configureTexture(outCanvas, repeatX, repeatY, maxAnisotropy, false);
}

function createCloakTexture(regiment: RegimentId, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  if (regiment === 'survey') {
    baseGrad.addColorStop(0, '#1c3e26');
    baseGrad.addColorStop(0.7, '#183621');
    baseGrad.addColorStop(1, '#112517');
  } else if (regiment === 'garrison') {
    baseGrad.addColorStop(0, '#5a1d24');
    baseGrad.addColorStop(0.7, '#4c181e');
    baseGrad.addColorStop(1, '#361015');
  } else {
    baseGrad.addColorStop(0, '#1b3b34');
    baseGrad.addColorStop(0.7, '#152f29');
    baseGrad.addColorStop(1, '#0e211d');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Heavy wool twill weave + subtle weathering creases
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, 512, 1);
  }
  for (let x = 0; x < 512; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(x, 0, 2, 512);
  }

  // Fold shading near sides
  const sideShade = ctx.createLinearGradient(0, 0, 512, 0);
  sideShade.addColorStop(0, 'rgba(0,0,0,0.28)');
  sideShade.addColorStop(0.18, 'rgba(0,0,0,0.02)');
  sideShade.addColorStop(0.5, 'rgba(255,255,255,0.05)');
  sideShade.addColorStop(0.82, 'rgba(0,0,0,0.02)');
  sideShade.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = sideShade;
  ctx.fillRect(0, 0, 512, 512);

  if (regiment === 'military_police') {
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 12;
    ctx.strokeRect(14, 14, 484, 484);
  } else {
    // Stitched hem border
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, 480, 480);
    ctx.setLineDash([]);
  }

  // Embroidered Shield Emblem
  const cx = 256;
  const cy = 228;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 84, cy - 92);
  ctx.lineTo(cx + 84, cy - 92);
  ctx.lineTo(cx + 84, cy + 20);
  ctx.quadraticCurveTo(cx + 78, cy + 98, cx, cy + 128);
  ctx.quadraticCurveTo(cx - 78, cy + 98, cx - 84, cy + 20);
  ctx.closePath();
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 7;
  ctx.strokeStyle = regiment === 'military_police' ? '#fbbf24' : '#e2e8f0';
  ctx.stroke();

  if (regiment === 'survey') {
    const drawWing = (dir: number, color: string, offsetX: number, offsetY: number) => {
      ctx.fillStyle = color;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.ellipse(
          cx + dir * (22 + i * 11) + offsetX,
          cy - 34 + i * 16 + offsetY,
          36 - i * 4,
          8.5,
          dir * (-0.38 + i * 0.08),
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    };
    drawWing(-1, '#2563eb', -4, 6);
    drawWing(1, '#2563eb', 4, 6);
    drawWing(-1, '#f8fafc', 0, -4);
    drawWing(1, '#f8fafc', 0, -4);
  } else if (regiment === 'garrison') {
    const drawRose = (rx: number, ry: number) => {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(rx, ry, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rx, ry, 18, 0.3, Math.PI * 1.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, ry, 9, 0, Math.PI * 1.5);
      ctx.stroke();
    };
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy + 8);
    ctx.lineTo(cx, cy + 78);
    ctx.moveTo(cx + 32, cy - 10);
    ctx.lineTo(cx, cy + 78);
    ctx.stroke();
    drawRose(cx - 30, cy - 12);
    drawRose(cx + 30, cy - 28);
  } else {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx + 4, cy + 16, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 12);
    ctx.lineTo(cx + 22, cy - 42);
    ctx.lineTo(cx + 28, cy + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 34);
    ctx.lineTo(cx + 52, cy - 78);
    ctx.lineTo(cx + 22, cy - 22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Anime 4-Step Ramp (kept available for subtle rim/cell elements)
  const rampBytes = new Uint8Array([96, 152, 214, 255]);
  const animeToonRamp = new THREE.DataTexture(rampBytes, 4, 1, THREE.RedFormat);
  animeToonRamp.minFilter = THREE.NearestFilter;
  animeToonRamp.magFilter = THREE.NearestFilter;
  animeToonRamp.generateMipmaps = false;
  animeToonRamp.needsUpdate = true;

  // 2. Brushed Ultrahard Snap-Blade Steel
  const bladeCanvas = document.createElement('canvas');
  bladeCanvas.width = 256;
  bladeCanvas.height = 64;
  const bCtx = bladeCanvas.getContext('2d')!;
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 64);
  bGrad.addColorStop(0, '#f8fafc');
  bGrad.addColorStop(0.45, '#cbd5e1');
  bGrad.addColorStop(0.55, '#e2e8f0');
  bGrad.addColorStop(1, '#475569');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 200; i++) {
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
    bCtx.fillRect(0, (i * 11) % 64, 256, 1);
  }
  bCtx.strokeStyle = '#1e293b';
  bCtx.lineWidth = 2.5;
  for (let x = 28; x < 245; x += 32) {
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x - 14, 64);
    bCtx.stroke();
  }
  const bladeSteel = configureTexture(bladeCanvas, 1, 1, maxAnisotropy, true);

  // 3. Detailed Cobblestone Street + Height/Normal + Roughness
  const cobbleCanvas = document.createElement('canvas');
  cobbleCanvas.width = 512;
  cobbleCanvas.height = 512;
  const cCtx = cobbleCanvas.getContext('2d')!;
  const cobbleHeight = document.createElement('canvas');
  cobbleHeight.width = 512;
  cobbleHeight.height = 512;
  const chCtx = cobbleHeight.getContext('2d')!;

  cCtx.fillStyle = '#2d2925';
  cCtx.fillRect(0, 0, 512, 512);
  chCtx.fillStyle = '#181818';
  chCtx.fillRect(0, 0, 512, 512);

  const rows = 14;
  const cols = 10;
  const cellH = 512 / rows;
  const cellW = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offsetX = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const hash = (r * 37 + c * 53) & 255;
      const shade = 78 + (hash % 36);
      const warm = ((r + c) % 3) * 5;
      const moss = hash % 11 === 0 ? 12 : 0;
      const x = c * cellW + offsetX + 2.5;
      const y = r * cellH + 2.5;
      const w = cellW - 5;
      const h = cellH - 5;

      const stoneGrad = cCtx.createRadialGradient(
        x + w * 0.45,
        y + h * 0.42,
        2,
        x + w * 0.5,
        y + h * 0.5,
        w * 0.65
      );
      stoneGrad.addColorStop(0, `rgb(${shade + warm + 14}, ${shade + moss + 12}, ${shade + 4})`);
      stoneGrad.addColorStop(0.75, `rgb(${shade + warm}, ${shade + moss}, ${shade - 6})`);
      stoneGrad.addColorStop(1, `rgb(${shade - 22}, ${shade - 24}, ${shade - 26})`);
      cCtx.fillStyle = stoneGrad;
      cCtx.beginPath();
      cCtx.roundRect(x, y, w, h, 7);
      cCtx.fill();

      const hGrad = chCtx.createRadialGradient(
        x + w * 0.5,
        y + h * 0.5,
        2,
        x + w * 0.5,
        y + h * 0.5,
        w * 0.68
      );
      const peak = 190 + (hash % 55);
      hGrad.addColorStop(0, `rgb(${peak},${peak},${peak})`);
      hGrad.addColorStop(0.8, 'rgb(145,145,145)');
      hGrad.addColorStop(1, 'rgb(40,40,40)');
      chCtx.fillStyle = hGrad;
      chCtx.beginPath();
      chCtx.roundRect(x, y, w, h, 7);
      chCtx.fill();
    }
  }
  const cobble = configureTexture(cobbleCanvas, 28, 28, maxAnisotropy, true);
  const cobbleNormal = createNormalMapFromCanvas(cobbleHeight, 28, 28, maxAnisotropy, 3.2);
  const cobbleRoughness = createRoughnessFromHeight(cobbleHeight, 28, 28, maxAnisotropy, 0.36, 0.95);

  // 4. Natural Meadow Grass + Normal Map
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#384627';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    const v = 46 + (i % 44);
    if (i % 9 === 0) {
      gCtx.fillStyle = `rgb(${v + 18}, ${v + 14}, ${v - 14})`; // dry straw / soil speckle
    } else {
      gCtx.fillStyle = `rgb(${v - 4}, ${v + 20}, ${v - 16})`;
    }
    gCtx.fillRect(x, y, 2, 5);
  }
  const grass = configureTexture(grassCanvas, 34, 34, maxAnisotropy, true);
  const grassNormal = createNormalMapFromCanvas(grassCanvas, 34, 34, maxAnisotropy, 1.8);

  // 5. Monumental Chiseled Stone Masonry + Normal Map
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wCtx = wallCanvas.getContext('2d')!;
  const wallHeight = document.createElement('canvas');
  wallHeight.width = 512;
  wallHeight.height = 512;
  const whCtx = wallHeight.getContext('2d')!;

  wCtx.fillStyle = '#3c3934';
  wCtx.fillRect(0, 0, 512, 512);
  whCtx.fillStyle = '#202020';
  whCtx.fillRect(0, 0, 512, 512);

  const wRows = 12;
  const wCols = 6;
  const wH = 512 / wRows;
  const wW = 512 / wCols;
  for (let r = 0; r < wRows; r++) {
    const off = (r % 2) * (wW * 0.5);
    for (let c = -1; c <= wCols; c++) {
      const hash = (r * 29 + c * 41) & 255;
      const base = 104 + (hash % 30);
      const bx = c * wW + off + 2;
      const by = r * wH + 2;
      const bw = wW - 4;
      const bh = wH - 4;

      wCtx.fillStyle = `rgb(${base + 5}, ${base + 1}, ${base - 6})`;
      wCtx.fillRect(bx, by, bw, bh);
      // Weathering grime & moss streaks
      wCtx.fillStyle = hash % 5 === 0 ? 'rgba(46, 58, 36, 0.22)' : 'rgba(24, 22, 20, 0.16)';
      wCtx.fillRect(bx + 4, by + 2, bw - 8, 7);

      const hVal = 165 + (hash % 65);
      whCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      whCtx.fillRect(bx, by, bw, bh);
      whCtx.strokeStyle = 'rgb(215,215,215)';
      whCtx.lineWidth = 2;
      whCtx.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);
    }
  }
  const wallMasonry = configureTexture(wallCanvas, 6, 3, maxAnisotropy, true);
  const wallNormal = createNormalMapFromCanvas(wallHeight, 6, 3, maxAnisotropy, 2.8);

  // 6. Half-Timbered Stucco Plaster + Wood Beams + Leaded Glass Windows + Normal Map
  const timberCanvas = document.createElement('canvas');
  timberCanvas.width = 512;
  timberCanvas.height = 512;
  const tCtx = timberCanvas.getContext('2d')!;
  const timberHeight = document.createElement('canvas');
  timberHeight.width = 512;
  timberHeight.height = 512;
  const thCtx = timberHeight.getContext('2d')!;

  tCtx.fillStyle = '#ddd1bd';
  tCtx.fillRect(0, 0, 512, 512);
  thCtx.fillStyle = '#909090';
  thCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3600; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    tCtx.fillStyle = i % 2 === 0 ? 'rgba(110, 95, 75, 0.1)' : 'rgba(255, 250, 240, 0.1)';
    tCtx.fillRect(x, y, 4, 4);
    thCtx.fillStyle = i % 2 === 0 ? '#848484' : '#9c9c9c';
    thCtx.fillRect(x, y, 3, 3);
  }

  // Dark Oak Timber Beams (protruding in height map!)
  const drawBeam = (x: number, y: number, w: number, h: number) => {
    tCtx.fillStyle = '#382518';
    tCtx.fillRect(x, y, w, h);
    tCtx.fillStyle = 'rgba(255, 220, 180, 0.08)';
    tCtx.fillRect(x + 2, y + 2, Math.max(1, w - 4), 2);
    thCtx.fillStyle = '#e8e8e8';
    thCtx.fillRect(x, y, w, h);
  };
  drawBeam(0, 0, 512, 22);
  drawBeam(0, 244, 512, 24);
  drawBeam(0, 490, 512, 22);
  for (let x = 0; x <= 512; x += 128) {
    drawBeam(Math.max(0, x - 11), 0, 22, 512);
  }
  tCtx.strokeStyle = '#382518';
  tCtx.lineWidth = 14;
  tCtx.beginPath();
  tCtx.moveTo(10, 256);
  tCtx.lineTo(128, 22);
  tCtx.moveTo(502, 256);
  tCtx.lineTo(384, 22);
  tCtx.stroke();

  const winPositions = [
    [42, 72], [170, 72], [298, 72], [426, 72],
    [42, 310], [170, 310], [298, 310], [426, 310],
  ];
  for (const [wx, wy] of winPositions) {
    tCtx.fillStyle = '#23160f';
    tCtx.fillRect(wx - 5, wy - 5, 54, 86);
    const grad = tCtx.createLinearGradient(wx, wy, wx, wy + 76);
    grad.addColorStop(0, '#fcd34d');
    grad.addColorStop(0.5, '#d97706');
    grad.addColorStop(1, '#78350f');
    tCtx.fillStyle = grad;
    tCtx.fillRect(wx, wy, 44, 76);
    tCtx.fillStyle = '#23160f';
    tCtx.fillRect(wx + 20, wy, 4, 76);
    tCtx.fillRect(wx, wy + 34, 44, 4);

    // Window glass recessed in height map
    thCtx.fillStyle = '#303030';
    thCtx.fillRect(wx, wy, 44, 76);
    thCtx.fillStyle = '#f0f0f0';
    thCtx.fillRect(wx - 5, wy - 5, 54, 6);
    thCtx.fillRect(wx - 5, wy + 76, 54, 6);
  }
  const halfTimber = configureTexture(timberCanvas, 1, 1, maxAnisotropy, true);
  const halfTimberNormal = createNormalMapFromCanvas(timberHeight, 1, 1, maxAnisotropy, 2.5);

  // 7. Terracotta Shingle Roof Tiles + Normal Map
  const roofCanvas = document.createElement('canvas');
  roofCanvas.width = 256;
  roofCanvas.height = 256;
  const rCtx = roofCanvas.getContext('2d')!;
  const roofHeight = document.createElement('canvas');
  roofHeight.width = 256;
  roofHeight.height = 256;
  const rhCtx = roofHeight.getContext('2d')!;

  rCtx.fillStyle = '#6b2b1d';
  rCtx.fillRect(0, 0, 256, 256);
  rhCtx.fillStyle = '#404040';
  rhCtx.fillRect(0, 0, 256, 256);

  const sRows = 10;
  const sCols = 8;
  const sH = 256 / sRows;
  const sW = 256 / sCols;
  for (let r = 0; r < sRows; r++) {
    const off = (r % 2) * (sW * 0.5);
    for (let c = -1; c <= sCols; c++) {
      const red = 116 + ((r * 23 + c * 31) % 36);
      const green = 44 + ((r * 13 + c * 17) % 18);
      const tx = c * sW + off + 1;
      const ty = r * sH + 1;
      const tGrad = rCtx.createLinearGradient(tx, ty, tx, ty + sH - 2);
      tGrad.addColorStop(0, `rgb(${red - 18}, ${green - 8}, 24)`);
      tGrad.addColorStop(0.5, `rgb(${red}, ${green}, 32)`);
      tGrad.addColorStop(1, `rgb(${red + 16}, ${green + 8}, 40)`);
      rCtx.fillStyle = tGrad;
      rCtx.fillRect(tx, ty, sW - 2, sH - 2);

      const hGrad = rhCtx.createLinearGradient(tx, ty, tx, ty + sH - 2);
      hGrad.addColorStop(0, '#555555');
      hGrad.addColorStop(1, '#efefef');
      rhCtx.fillStyle = hGrad;
      rhCtx.fillRect(tx, ty, sW - 2, sH - 2);
    }
  }
  const roofTiles = configureTexture(roofCanvas, 3, 3, maxAnisotropy, true);
  const roofNormal = createNormalMapFromCanvas(roofHeight, 3, 3, maxAnisotropy, 3.0);

  // 8. Giant Redwood Tree Bark + Normal Map
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 256;
  barkCanvas.height = 512;
  const bkCtx = barkCanvas.getContext('2d')!;
  bkCtx.fillStyle = '#3b281b';
  bkCtx.fillRect(0, 0, 256, 512);
  for (let x = 0; x < 256; x += 4) {
    const ridge = Math.sin(x * 0.25) * 18 + ((x * 37) % 24);
    const r = Math.round(58 + ridge * 0.7);
    const g = Math.round(40 + ridge * 0.5);
    const b = Math.round(28 + ridge * 0.35);
    bkCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    bkCtx.fillRect(x, 0, 3, 512);
  }
  for (let i = 0; i < 420; i++) {
    const x = (i * 61) % 256;
    const y = (i * 113) % 512;
    bkCtx.fillStyle = i % 3 === 0 ? 'rgba(20, 14, 10, 0.45)' : 'rgba(85, 62, 42, 0.25)';
    bkCtx.fillRect(x, y, 3, 28 + (i % 34));
  }
  const treeBark = configureTexture(barkCanvas, 3, 4, maxAnisotropy, true);
  const treeBarkNormal = createNormalMapFromCanvas(barkCanvas, 3, 4, maxAnisotropy, 3.4);

  // 9. Rich Mottled Foliage Canopy Texture
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 256;
  leafCanvas.height = 256;
  const lfCtx = leafCanvas.getContext('2d')!;
  lfCtx.fillStyle = '#486b30';
  lfCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const lx = (i * 89) % 256;
    const ly = (i * 151) % 256;
    const shade = 75 + (i % 70);
    lfCtx.fillStyle = `rgb(${Math.round(shade * 0.68)}, ${Math.round(shade * 1.08)}, ${Math.round(shade * 0.42)})`;
    lfCtx.beginPath();
    lfCtx.ellipse(lx, ly, 7 + (i % 6), 4 + (i % 4), (i * 0.7) % Math.PI, 0, Math.PI * 2);
    lfCtx.fill();
  }
  const foliageCanopy = configureTexture(leafCanvas, 2, 2, maxAnisotropy, true);

  // 10. Realistic Titan Skin & Colossal Exposed Muscle Maps
  const titanCanvas = document.createElement('canvas');
  titanCanvas.width = 256;
  titanCanvas.height = 256;
  const skCtx = titanCanvas.getContext('2d')!;
  skCtx.fillStyle = '#d69c81';
  skCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const px = (i * 67) % 256;
    const py = (i * 109) % 256;
    skCtx.fillStyle = i % 2 === 0 ? 'rgba(175, 98, 78, 0.14)' : 'rgba(250, 214, 192, 0.16)';
    skCtx.fillRect(px, py, 3, 3);
  }
  for (let y = 0; y < 256; y += 12) {
    skCtx.strokeStyle = 'rgba(155, 68, 52, 0.16)';
    skCtx.lineWidth = 2;
    skCtx.beginPath();
    skCtx.moveTo(0, y);
    skCtx.bezierCurveTo(85, y + 7, 170, y - 7, 256, y);
    skCtx.stroke();
  }
  const titanSkin = configureTexture(titanCanvas, 2, 2, maxAnisotropy, true);
  const titanSkinNormal = createNormalMapFromCanvas(titanCanvas, 2, 2, maxAnisotropy, 1.5);

  const muscleCanvas = document.createElement('canvas');
  muscleCanvas.width = 256;
  muscleCanvas.height = 256;
  const msCtx = muscleCanvas.getContext('2d')!;
  msCtx.fillStyle = '#99241c';
  msCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 5) {
    msCtx.strokeStyle = y % 10 === 0 ? 'rgba(235, 118, 96, 0.52)' : 'rgba(68, 12, 10, 0.65)';
    msCtx.lineWidth = 2.5;
    msCtx.beginPath();
    msCtx.moveTo(0, y);
    msCtx.bezierCurveTo(85, y + 6, 170, y - 6, 256, y);
    msCtx.stroke();
  }
  const colossalMuscle = configureTexture(muscleCanvas, 2, 2, maxAnisotropy, true);
  const colossalMuscleNormal = createNormalMapFromCanvas(muscleCanvas, 2, 2, maxAnisotropy, 3.2);

  // 11. Subtle Woven Cloth Normal Map for Scout Uniforms
  const clothCanvas = document.createElement('canvas');
  clothCanvas.width = 128;
  clothCanvas.height = 128;
  const clCtx = clothCanvas.getContext('2d')!;
  clCtx.fillStyle = '#808080';
  clCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    clCtx.fillStyle = y % 4 === 0 ? '#989898' : '#6b6b6b';
    clCtx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 2) {
    clCtx.fillStyle = x % 4 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)';
    clCtx.fillRect(x, 0, 1, 128);
  }
  const clothNormal = createNormalMapFromCanvas(clothCanvas, 4, 4, maxAnisotropy, 1.3);

  // 12. Soft Radial Contact Shadow Texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(10, 8, 6, 0.72)');
  shGrad.addColorStop(0.55, 'rgba(10, 8, 6, 0.34)');
  shGrad.addColorStop(1, 'rgba(10, 8, 6, 0.0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  const cloakCrests: Record<RegimentId, THREE.CanvasTexture> = {
    survey: createCloakTexture('survey', maxAnisotropy),
    garrison: createCloakTexture('garrison', maxAnisotropy),
    military_police: createCloakTexture('military_police', maxAnisotropy),
  };

  return {
    cobble,
    cobbleNormal,
    cobbleRoughness,
    grass,
    grassNormal,
    wallMasonry,
    wallNormal,
    halfTimber,
    halfTimberNormal,
    roofTiles,
    roofNormal,
    treeBark,
    treeBarkNormal,
    foliageCanopy,
    titanSkin,
    titanSkinNormal,
    colossalMuscle,
    colossalMuscleNormal,
    clothNormal,
    bladeSteel,
    contactShadow,
    animeToonRamp,
    cloakCrests,
    dispose: () => {
      cobble.dispose();
      cobbleNormal.dispose();
      cobbleRoughness.dispose();
      grass.dispose();
      grassNormal.dispose();
      wallMasonry.dispose();
      wallNormal.dispose();
      halfTimber.dispose();
      halfTimberNormal.dispose();
      roofTiles.dispose();
      roofNormal.dispose();
      treeBark.dispose();
      treeBarkNormal.dispose();
      foliageCanopy.dispose();
      titanSkin.dispose();
      titanSkinNormal.dispose();
      colossalMuscle.dispose();
      colossalMuscleNormal.dispose();
      clothNormal.dispose();
      bladeSteel.dispose();
      contactShadow.dispose();
      animeToonRamp.dispose();
      cloakCrests.survey.dispose();
      cloakCrests.garrison.dispose();
      cloakCrests.military_police.dispose();
    },
  };
}
