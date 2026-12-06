import * as THREE from 'three';
import { FINISH_OPTIONS, type FinishId } from '../data/catalog';

export interface DisposableResource {
  dispose(): void;
}

export class DisposableRegistry {
  private readonly resources = new Set<DisposableResource>();

  public track<T extends DisposableResource>(resource: T): T {
    this.resources.add(resource);
    return resource;
  }

  public trackMany(items: readonly DisposableResource[]): void {
    for (const item of items) {
      this.resources.add(item);
    }
  }

  public disposeAll(): void {
    for (const res of this.resources) {
      res.dispose();
    }
    this.resources.clear();
  }
}

export interface PbrStack {
  readonly map: THREE.DataTexture;
  readonly normalMap: THREE.DataTexture;
  readonly roughnessMap: THREE.DataTexture;
  readonly metalnessMap?: THREE.DataTexture;
}

function hash2DPeriodic(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function valueNoisePeriodic(u: number, v: number, freq: number, seed: number): number {
  const period = Math.max(1, Math.round(freq));
  const fx = u * period;
  const fy = v * period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fade(fx - x0);
  const ty = fade(fy - y0);

  const v00 = hash2DPeriodic(x0, y0, period, seed);
  const v10 = hash2DPeriodic(x0 + 1, y0, period, seed);
  const v01 = hash2DPeriodic(x0, y0 + 1, period, seed);
  const v11 = hash2DPeriodic(x0 + 1, y0 + 1, period, seed);

  const nx0 = v00 + (v10 - v00) * tx;
  const nx1 = v01 + (v11 - v01) * tx;
  return nx0 + (nx1 - nx0) * ty;
}

function fbmPeriodic(
  u: number,
  v: number,
  baseFreq: number,
  octaves: number,
  seed: number,
  gain = 0.5
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoisePeriodic(u, v, freq, seed + i * 97);
    norm += amp;
    freq *= 2;
    amp *= gain;
  }
  return norm > 0 ? sum / norm : 0;
}

function clampByte(v: number): number {
  const n = Math.round(v * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function createRgbaBuffer(size: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new ArrayBuffer(size * size * 4));
}

function buildNormalBuffer(
  height: Float32Array,
  size: number,
  strength: number
): Uint8Array<ArrayBuffer> {
  // Rule 2 cap: normalStrength strictly <= 0.65 so timber/stone/metal stays silky without aliasing
  const cappedStrength = Math.min(0.65, Math.max(0.05, strength));
  const out = createRgbaBuffer(size);
  const mask = size - 1;
  const sample = (x: number, y: number): number => height[(y & mask) * size + (x & mask)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * cappedStrength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * cappedStrength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + 1.0);

      const idx = (y * size + x) * 4;
      out[idx] = clampByte(nx * invLen * 0.5 + 0.5);
      out[idx + 1] = clampByte(ny * invLen * 0.5 + 0.5);
      out[idx + 2] = clampByte(nz * invLen * 0.5 + 0.5);
      out[idx + 3] = 255;
    }
  }
  return out;
}

function wrapDataTex(
  data: Uint8Array<ArrayBuffer>,
  size: number,
  colorSpace: THREE.ColorSpace,
  rx: number,
  ry: number,
  registry: DisposableRegistry
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(0.35, rx), Math.max(0.35, ry));
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return registry.track(tex);
}

/**
 * Generates procedural Tokyo/Nordic wood PBR stacks ('smoked-oak', 'cedar-walnut', 'nordic-oak')
 * with bounded micro-grain relief (normalStrength <= 0.58).
 */
export function createTimberPbrStack(
  preset: 'smoked-oak' | 'cedar-walnut' | 'nordic-oak',
  registry: DisposableRegistry,
  repeatX = 2.4,
  repeatY = 2.4,
  isSoftware = false
): PbrStack {
  const size = isSoftware ? 128 : 192;
  const seed = preset === 'smoked-oak' ? 611 : preset === 'cedar-walnut' ? 647 : 683;
  const palette =
    preset === 'smoked-oak'
      ? { light: [0.27, 0.19, 0.14], dark: [0.13, 0.09, 0.065], rough: 0.48, planks: 7 }
      : preset === 'cedar-walnut'
        ? { light: [0.44, 0.28, 0.17], dark: [0.22, 0.13, 0.08], rough: 0.42, planks: 8 }
        : { light: [0.76, 0.61, 0.43], dark: [0.55, 0.41, 0.27], rough: 0.45, planks: 6 };

  const albedo = createRgbaBuffer(size);
  const rough = createRgbaBuffer(size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const plankIdx = Math.floor(u * palette.planks);
      const localU = (u * palette.planks) % 1;
      const groove = localU < 0.022 || localU > 0.978 ? 1.0 : 0.0;
      const plankOffset = hash2DPeriodic(plankIdx, 5, 32, seed) * 3.4;

      const warp = fbmPeriodic(u * 1.4, v * 0.42, 4, 3, seed + plankIdx * 13, 0.5);
      const rings = 0.5 + 0.5 * Math.sin((u * palette.planks * 1.25 + warp * 2.1 + plankOffset) * Math.PI * 2);
      const fiber = valueNoisePeriodic(u * 32, v * 4, 4, seed + 71);
      const grain = clamp01(Math.pow(rings, 0.78) * 0.76 + fiber * 0.24);

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(lerp(palette.dark[0], palette.light[0], grain) * (1 - groove * 0.45));
      albedo[idx + 1] = clampByte(lerp(palette.dark[1], palette.light[1], grain) * (1 - groove * 0.45));
      albedo[idx + 2] = clampByte(lerp(palette.dark[2], palette.light[2], grain) * (1 - groove * 0.45));
      albedo[idx + 3] = 255;

      const rb = clampByte(clamp01(palette.rough + (1 - grain) * 0.14 + groove * 0.18));
      rough[idx] = rb;
      rough[idx + 1] = rb;
      rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      height[y * size + x] = clamp01(0.54 + (grain - 0.5) * 0.18 - groove * 0.36);
    }
  }

  const normalRgba = buildNormalBuffer(height, size, 0.55);
  return {
    map: wrapDataTex(albedo, size, THREE.SRGBColorSpace, repeatX, repeatY, registry),
    normalMap: wrapDataTex(normalRgba, size, THREE.NoColorSpace, repeatX, repeatY, registry),
    roughnessMap: wrapDataTex(rough, size, THREE.NoColorSpace, repeatX, repeatY, registry)
  };
}

/**
 * Generates Grade-5 Brushed Titanium PBR stack for AETHER ONE CNC billet cabinets.
 */
export function createGrade5TitaniumPbrStack(
  registry: DisposableRegistry,
  repeatX = 2.0,
  repeatY = 2.0,
  isSoftware = false
): PbrStack {
  const size = isSoftware ? 128 : 192;
  const seed = 317;
  const albedo = createRgbaBuffer(size);
  const rough = createRgbaBuffer(size);
  const metal = createRgbaBuffer(size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const brushH = fbmPeriodic(u * 2.0, v * 28.0, 6, 3, seed, 0.5);
      const fine = valueNoisePeriodic(u * 6.0, v * 64.0, 4, seed + 41);
      const shade = 0.88 + (brushH - 0.5) * 0.16 + (fine - 0.5) * 0.08;

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(0.71 * shade);
      albedo[idx + 1] = clampByte(0.73 * shade);
      albedo[idx + 2] = clampByte(0.76 * shade);
      albedo[idx + 3] = 255;

      const rb = clampByte(clamp01(0.24 + (brushH - 0.5) * 0.1 + (fine - 0.5) * 0.06));
      rough[idx] = rb;
      rough[idx + 1] = rb;
      rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      const mb = clampByte(0.93);
      metal[idx] = mb;
      metal[idx + 1] = mb;
      metal[idx + 2] = mb;
      metal[idx + 3] = 255;

      height[y * size + x] = clamp01(0.5 + (brushH - 0.5) * 0.16 + (fine - 0.5) * 0.08);
    }
  }

  const normalRgba = buildNormalBuffer(height, size, 0.42);
  return {
    map: wrapDataTex(albedo, size, THREE.SRGBColorSpace, repeatX, repeatY, registry),
    normalMap: wrapDataTex(normalRgba, size, THREE.NoColorSpace, repeatX, repeatY, registry),
    roughnessMap: wrapDataTex(rough, size, THREE.NoColorSpace, repeatX, repeatY, registry),
    metalnessMap: wrapDataTex(metal, size, THREE.NoColorSpace, repeatX, repeatY, registry)
  };
}

/**
 * Generates woven mineral-wool acoustic linen & carbon-cone PBR stack.
 */
export function createAcousticFabricPbrStack(
  registry: DisposableRegistry,
  repeatX = 4.0,
  repeatY = 4.0,
  isSoftware = false
): PbrStack {
  const size = isSoftware ? 128 : 192;
  const albedo = createRgbaBuffer(size);
  const rough = createRgbaBuffer(size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warpThread = 0.5 + 0.5 * Math.sin(u * 48 * Math.PI * 2);
      const weftThread = 0.5 + 0.5 * Math.sin(v * 48 * Math.PI * 2);
      const weave = ((x >> 2) + (y >> 2)) & 1 ? warpThread : weftThread;
      const mottling = fbmPeriodic(u, v, 6, 3, 909, 0.5);

      const lum = 0.16 + weave * 0.06 + (mottling - 0.5) * 0.04;
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(lum * 0.98);
      albedo[idx + 1] = clampByte(lum * 1.01);
      albedo[idx + 2] = clampByte(lum * 1.07);
      albedo[idx + 3] = 255;

      const rb = clampByte(clamp01(0.84 - weave * 0.1));
      rough[idx] = rb;
      rough[idx + 1] = rb;
      rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      height[y * size + x] = clamp01(0.45 + weave * 0.2);
    }
  }

  const normalRgba = buildNormalBuffer(height, size, 0.48);
  return {
    map: wrapDataTex(albedo, size, THREE.SRGBColorSpace, repeatX, repeatY, registry),
    normalMap: wrapDataTex(normalRgba, size, THREE.NoColorSpace, repeatX, repeatY, registry),
    roughnessMap: wrapDataTex(rough, size, THREE.NoColorSpace, repeatX, repeatY, registry)
  };
}

export function createWaveguideGrilleTexture(
  registry: DisposableRegistry,
  isSoftware = false
): THREE.CanvasTexture {
  const cw = isSoftware ? 192 : 256;
  const ch = isSoftware ? 96 : 128;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, ch);
    grad.addColorStop(0, '#dfe4ed');
    grad.addColorStop(0.5, '#c4cbd7');
    grad.addColorStop(1, '#dfe4ed');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);

    const cols = isSoftware ? 32 : 44;
    const rows = isSoftware ? 12 : 16;
    const dx = cw / cols;
    const dy = ch / rows;
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * dx + (r % 2 === 0 ? dx * 0.5 : 0);
        const y = r * dy;
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.beginPath();
        ctx.arc(x, y + 0.4, 1.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#12151d';
        ctx.beginPath();
        ctx.arc(x, y, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return registry.track(tex);
}

export function paintLaserSpecPlateCanvas(
  canvas: HTMLCanvasElement,
  engravingText: string,
  finishId: FinishId
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const logicalW = 480;
  const logicalH = 180;
  const sx = canvas.width / logicalW;
  const sy = canvas.height / logicalH;
  const isLightPlate = finishId !== 'obsidian';
  const finishSvg = FINISH_OPTIONS[finishId].svg;

  ctx.save();
  ctx.scale(sx, sy);

  const bg = ctx.createLinearGradient(0, 0, logicalW, logicalH);
  if (finishId === 'obsidian') {
    bg.addColorStop(0, '#1d2029');
    bg.addColorStop(0.45, '#353b48');
    bg.addColorStop(1, '#181b22');
  } else if (finishId === 'champagne') {
    bg.addColorStop(0, '#856b47');
    bg.addColorStop(0.5, '#e8d4b2');
    bg.addColorStop(1, '#7a603d');
  } else {
    bg.addColorStop(0, finishSvg.bodyDark);
    bg.addColorStop(0.5, finishSvg.bodyLight);
    bg.addColorStop(1, finishSvg.bodyDark);
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, logicalW, logicalH);

  ctx.strokeStyle = isLightPlate ? 'rgba(18,19,22,0.42)' : 'rgba(244,242,237,0.34)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 12, logicalW - 28, logicalH - 24);

  ctx.fillStyle = '#e04e2b';
  ctx.fillRect(logicalW * 0.5 - 30, 10, 60, 5);

  const fgColor = isLightPlate ? '#111318' : '#f4f2ed';
  const mutedColor = isLightPlate ? 'rgba(17,19,24,0.68)' : 'rgba(244,242,237,0.68)';

  ctx.fillStyle = mutedColor;
  ctx.font = '600 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('AETHER ONE · GRADE-5 Ti', 32, 38);
  ctx.textAlign = 'right';
  ctx.fillText('TOKYO / NORDIC V7', logicalW - 32, 38);

  const display = (engravingText || '').trim().toUpperCase() || 'SANCTUARY EDITION';
  ctx.fillStyle = fgColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${display.length > 13 ? 32 : 39}px monospace`;
  ctx.fillText(display, logicalW * 0.5, logicalH * 0.56);

  ctx.fillStyle = mutedColor;
  ctx.font = '500 12.5px monospace';
  ctx.fillText('640W TRI-AMPED GaN · 24HZ–38KHZ · ±1.2DB', logicalW * 0.5, logicalH - 22);
  ctx.restore();
}

/**
 * Rule 2 Mandatory UV Normalizer: projects world/local box UVs across top AND side faces
 * of LatheGeometry / ExtrudeGeometry so bevels and caps never exhibit zebra-stripes.
 */
export function normalizeWorldBoxUVs<T extends THREE.BufferGeometry>(
  geometry: T,
  texelsPerMeter = 1.35
): T {
  geometry.computeVertexNormals();
  const pos = geometry.getAttribute('position');
  const norm = geometry.getAttribute('normal');
  if (!pos || !norm) return geometry;

  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));

    let u = 0;
    let v = 0;
    if (ay >= ax && ay >= az) {
      u = px * texelsPerMeter;
      v = pz * texelsPerMeter;
    } else if (ax >= ay && ax >= az) {
      u = pz * texelsPerMeter;
      v = py * texelsPerMeter;
    } else {
      u = px * texelsPerMeter;
      v = py * texelsPerMeter;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

interface EnvPanel {
  pos: [number, number, number];
  look: [number, number, number];
  size: [number, number];
  hex: string;
  intensity: number;
}

function buildSanctuaryPmremTarget(
  pmrem: THREE.PMREMGenerator,
  zenithHex: string,
  horizonHex: string,
  groundHex: string,
  panels: readonly EnvPanel[],
  isSoftware = false
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  const domeGeo = new THREE.SphereGeometry(42, isSoftware ? 14 : 20, isSoftware ? 10 : 14);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(zenithHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uGround: { value: new THREE.Color(groundHex) }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = h >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizon * 0.72, uGround, pow(clamp(-h, 0.0, 1.0), 0.45));
        gl_FragColor = vec4(c, 1.0);
      }
    `
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const mats: THREE.Material[] = [domeMat];
  for (const p of panels) {
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.hex).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const mesh = new THREE.Mesh(planeGeo, m);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.scale.set(p.size[0], p.size[1], 1);
    mesh.lookAt(p.look[0], p.look[1], p.look[2]);
    envScene.add(mesh);
    mats.push(m);
  }

  const target = pmrem.fromScene(envScene, 0.03);
  domeGeo.dispose();
  planeGeo.dispose();
  for (const m of mats) m.dispose();
  return target;
}

/**
 * Pre-bakes BOTH Tokyo Smoked-Oak Sanctuary & Scandinavian Daylight Noon PMREM IBLs
 * once at startup so lighting transitions execute in 0ms with zero cubemap rebuilds.
 */
export function createDualSanctuaryPmrem(
  renderer: THREE.WebGLRenderer,
  registry: DisposableRegistry,
  isSoftware = false
): { sanctuaryTex: THREE.Texture; daylightTex: THREE.Texture } {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const sanctuaryTarget = buildSanctuaryPmremTarget(
    pmrem,
    '#1c1816',
    '#332720',
    '#120e0b',
    [
      { pos: [0, 20, 1], look: [0, 0, 0], size: [26, 8], hex: '#ffebd2', intensity: 4.4 },
      { pos: [18, 9, 12], look: [0, 1.5, 0], size: [14, 15], hex: '#ffd199', intensity: 3.5 },
      { pos: [-18, 9, -10], look: [0, 1.5, 0], size: [12, 14], hex: '#9ec5f8', intensity: 2.4 },
      { pos: [0, -14, 8], look: [0, 0, 0], size: [22, 12], hex: '#593e2b', intensity: 0.85 }
    ],
    isSoftware
  );

  const daylightTarget = buildSanctuaryPmremTarget(
    pmrem,
    '#c6d8ec',
    '#eef3f8',
    '#c8beae',
    [
      { pos: [0, 24, 0], look: [0, 0, 0], size: [28, 28], hex: '#ffffff', intensity: 3.3 },
      { pos: [20, 13, 9], look: [0, 1.5, 0], size: [18, 12], hex: '#fffaf0', intensity: 3.0 },
      { pos: [-20, 11, -9], look: [0, 1.5, 0], size: [16, 11], hex: '#d8e8fa', intensity: 2.1 }
    ],
    isSoftware
  );

  pmrem.dispose();
  registry.track(sanctuaryTarget);
  registry.track(daylightTarget);

  return {
    sanctuaryTex: sanctuaryTarget.texture,
    daylightTex: daylightTarget.texture
  };
}
