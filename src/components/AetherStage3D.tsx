import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FINISH_OPTIONS, type FinishId, type StandId } from '../data/catalog';
import { getSharedAudioEngine } from '../engines/audioEngine';
import type { CameraPresetId, StudioLightingMoodId } from '../types/studio';
import {
  clampFrameDelta,
  createFpsTelemetrySampler,
  frameDamping,
  shouldRunRafLoop,
  subscribeReducedMotion,
  type FpsTelemetrySample
} from '../utils/studioMotion';

export type { CameraPresetId, StudioLightingMoodId };

interface AetherStage3DProps {
  finishId: FinishId;
  standId: StandId;
  explodeFactor: number; // 0 (assembled) .. 1 (fully exploded)
  wireframeMode?: boolean;
  cameraPreset?: CameraPresetId;
  lightingMood?: StudioLightingMoodId;
  engravingText?: string;
  theme: 'obsidian' | 'alabaster';
  interactive?: boolean;
  className?: string;
  activeLayerIndex?: number; // optional highlight 0..4 during anatomy scroll
  cursorHint?: string;
  animationPaused?: boolean;
  resetSignal?: number;
  onFpsTelemetry?: (sample: FpsTelemetrySample) => void;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { theta: number; phi: number; radius: number; targetY: number }
> = {
  hero: { theta: 0.24, phi: 1.24, radius: 6.75, targetY: -0.06 },
  crown: { theta: 0.22, phi: 0.5, radius: 4.15, targetY: 0.92 },
  core: { theta: -0.22, phi: 1.4, radius: 5.05, targetY: 0.06 },
  pedestal: { theta: 0.14, phi: 1.52, radius: 5.15, targetY: -0.62 },
  exploded: { theta: 0.48, phi: 1.3, radius: 7.75, targetY: 0.04 }
};

interface LightingMoodRig {
  exposure: number;
  envIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  rimLeftColor: string;
  rimLeftIntensity: number;
  rimRightColor: string;
  rimRightIntensity: number;
  underColor: string;
  underIntensity: number;
  rippleColor: string;
  wireColor: string;
  forceBlueprintWire: boolean;
}

const LIGHTING_MOOD_RIGS: Record<StudioLightingMoodId, LightingMoodRig> = {
  obsidian: {
    exposure: 1.42,
    envIntensity: 1.55,
    hemiSky: '#dde6f5',
    hemiGround: '#242730',
    hemiIntensity: 1.05,
    keyColor: '#fff8ee',
    keyIntensity: 3.4,
    rimLeftColor: '#b9d4ff',
    rimLeftIntensity: 2.8,
    rimRightColor: '#ffe3c4',
    rimRightIntensity: 2.1,
    underColor: '#e04e2b',
    underIntensity: 2.2,
    rippleColor: '#e04e2b',
    wireColor: '#e04e2b',
    forceBlueprintWire: false
  },
  daylight: {
    exposure: 1.54,
    envIntensity: 2.25,
    hemiSky: '#ffffff',
    hemiGround: '#d8d2c6',
    hemiIntensity: 1.65,
    keyColor: '#ffffff',
    keyIntensity: 3.9,
    rimLeftColor: '#e8f0ff',
    rimLeftIntensity: 2.5,
    rimRightColor: '#fff4e0',
    rimRightIntensity: 2.2,
    underColor: '#c8a97e',
    underIntensity: 1.25,
    rippleColor: '#c8a97e',
    wireColor: '#1b1d24',
    forceBlueprintWire: false
  },
  amber: {
    exposure: 1.38,
    envIntensity: 1.45,
    hemiSky: '#ffdfba',
    hemiGround: '#2e1a12',
    hemiIntensity: 1.05,
    keyColor: '#ffbe76',
    keyIntensity: 3.7,
    rimLeftColor: '#ff7b3b',
    rimLeftIntensity: 2.9,
    rimRightColor: '#ffd89c',
    rimRightIntensity: 2.4,
    underColor: '#ff5d2a',
    underIntensity: 3.1,
    rippleColor: '#f59e0b',
    wireColor: '#f59e0b',
    forceBlueprintWire: false
  },
  blueprint: {
    exposure: 1.34,
    envIntensity: 1.25,
    hemiSky: '#bae6fd',
    hemiGround: '#0c2340',
    hemiIntensity: 1.15,
    keyColor: '#e0f2fe',
    keyIntensity: 3.1,
    rimLeftColor: '#38bdf8',
    rimLeftIntensity: 3.4,
    rimRightColor: '#0ea5e9',
    rimRightIntensity: 2.6,
    underColor: '#38bdf8',
    underIntensity: 2.8,
    rippleColor: '#38bdf8',
    wireColor: '#38bdf8',
    forceBlueprintWire: true
  }
};

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const shade = 116 + Math.floor(Math.sin(y * 0.8) * 10 + (Math.random() - 0.5) * 26);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 512, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createPerforatedGrilleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // High-contrast satin metallic substrate so micro-perforations clearly pop under rim light
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#eef1f6');
    grad.addColorStop(0.5, '#d5dae3');
    grad.addColorStop(1, '#eef1f6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    const cols = 74;
    const rows = 26;
    const dx = 1024 / cols;
    const dy = 512 / rows;
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * dx + (r % 2 === 0 ? dx * 0.5 : 0);
        const y = r * dy;
        // Subtle bright CNC chamfer rim around each aperture
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.beginPath();
        ctx.arc(x, y + 0.8, 3.55, 0, Math.PI * 2);
        ctx.fill();

        // Deep acoustic pore
        ctx.fillStyle = '#141720';
        ctx.beginPath();
        ctx.arc(x, y, 2.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181b22';
    ctx.fillRect(0, 0, 256, 256);
    const step = 16;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const even = ((x + y) / step) % 2 === 0;
        ctx.fillStyle = even ? '#303440' : '#1e212a';
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 240);
    grad.addColorStop(0, 'rgba(0,0,0,0.68)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0.32)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  return new THREE.CanvasTexture(canvas);
}

function createLedArcTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.strokeStyle = '#ff6b44';
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ff542b';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(256, 256, 206, -Math.PI * 0.78, Math.PI * 0.34);
    ctx.stroke();

    ctx.shadowBlur = 0;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r1 = 174;
      const r2 = i % 4 === 0 ? 190 : 182;
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.26)';
      ctx.lineWidth = i % 4 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
      ctx.lineTo(256 + Math.cos(a) * r2, 256 + Math.sin(a) * r2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Draws the dynamic Laser Spec-Plate onto a CanvasTexture mounted physically on the 3D chassis.
 */
function paintSpecPlateCanvas(
  canvas: HTMLCanvasElement,
  engravingText: string,
  finishId: FinishId
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const isLightPlate = finishId !== 'obsidian';
  const finishSvg = FINISH_OPTIONS[finishId].svg;

  // Brushed metallic plate base gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (finishId === 'obsidian') {
    bg.addColorStop(0, '#1e212a');
    bg.addColorStop(0.38, '#363b48');
    bg.addColorStop(0.65, '#252933');
    bg.addColorStop(1, '#191b22');
  } else if (finishId === 'champagne') {
    bg.addColorStop(0, '#856b47');
    bg.addColorStop(0.45, '#e8d4b2');
    bg.addColorStop(0.7, '#c2a173');
    bg.addColorStop(1, '#7a603d');
  } else {
    bg.addColorStop(0, finishSvg.bodyDark);
    bg.addColorStop(0.45, finishSvg.bodyLight);
    bg.addColorStop(0.75, finishSvg.bodyMid);
    bg.addColorStop(1, finishSvg.bodyDark);
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal brushed machining lines
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = isLightPlate
      ? `rgba(255,255,255,${0.04 + (y % 4) * 0.015})`
      : `rgba(255,255,255,${0.02 + (y % 6) * 0.008})`;
    ctx.fillRect(0, y, w, 1);
  }

  // Precision hairline inner engraving border
  const borderColor = isLightPlate ? 'rgba(18,19,22,0.42)' : 'rgba(244,242,237,0.34)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 16, w - 36, h - 32);

  // Vermilion accent micro-bar at top center
  ctx.fillStyle = '#e04e2b';
  ctx.fillRect(w * 0.5 - 38, 14, 76, 6);

  // 4 CNC Hex Micro-Rivets
  const rivetPositions = [
    [40, 38],
    [w - 40, 38],
    [40, h - 38],
    [w - 40, h - 38]
  ];
  for (const [rx, ry] of rivetPositions) {
    ctx.fillStyle = isLightPlate ? '#4b505c' : '#101217';
    ctx.beginPath();
    ctx.arc(rx, ry, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isLightPlate ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const fgColor = isLightPlate ? '#111318' : '#f4f2ed';
  const mutedColor = isLightPlate ? 'rgba(17,19,24,0.68)' : 'rgba(244,242,237,0.68)';

  // Top & bottom technical metadata micro-etching
  ctx.fillStyle = mutedColor;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('AETHER ONE  /  AETH-01', 68, 58);

  ctx.textAlign = 'right';
  ctx.fillText('SERIES 06  ·  V6.0', w - 68, 58);

  // Custom Laser Engraved Title (centered, dynamic)
  const display = (engravingText || '').trim().toUpperCase() || 'STUDIO EDITION';
  ctx.fillStyle = fgColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = display.length > 13 ? 52 : display.length > 9 ? 60 : 66;
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;

  // Subtle laser-etched relief shadow
  ctx.shadowColor = isLightPlate ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.8)';
  ctx.shadowOffsetY = isLightPlate ? 2 : -2;
  ctx.shadowBlur = 2;
  ctx.fillText(display, w * 0.5, h * 0.56);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Bottom datum spec line
  ctx.fillStyle = mutedColor;
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText('CNC BILLET · 640W TRI-AMPED GaN · 24HZ-38KHZ', w * 0.5, h - 38);
}

export const AetherStage3D: React.FC<AetherStage3DProps> = ({
  finishId,
  standId,
  explodeFactor,
  wireframeMode = false,
  cameraPreset = 'hero',
  lightingMood = 'obsidian',
  engravingText = '',
  theme,
  interactive = true,
  className = '',
  activeLayerIndex,
  cursorHint = 'drag3d',
  animationPaused = false,
  resetSignal = 0,
  onFpsTelemetry
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Live prop refs so Three.js RAF loop reads latest values smoothly without recreating WebGL context
  const stateRef = useRef({
    finishId,
    standId,
    explodeFactor,
    wireframeMode,
    cameraPreset,
    lightingMood,
    engravingText,
    theme,
    activeLayerIndex,
    animationPaused,
    resetSignal,
    onFpsTelemetry
  });

  useEffect(() => {
    stateRef.current = {
      finishId,
      standId,
      explodeFactor,
      wireframeMode,
      cameraPreset,
      lightingMood,
      engravingText,
      theme,
      activeLayerIndex,
      animationPaused,
      resetSignal,
      onFpsTelemetry
    };
  }, [
    finishId,
    standId,
    explodeFactor,
    wireframeMode,
    cameraPreset,
    lightingMood,
    engravingText,
    theme,
    activeLayerIndex,
    animationPaused,
    resetSignal,
    onFpsTelemetry
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.42;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(container.clientWidth || 600, container.clientHeight || 600);
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio IBL using Three.js RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.035);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 1.55;

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 600) / Math.max(1, container.clientHeight || 600),
      0.1,
      50
    );

    // High-contrast architectural studio 4-point + Hemisphere lighting rig
    const hemiLight = new THREE.HemisphereLight(0xdde6f5, 0x242730, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8ee, 3.4);
    keyLight.position.set(4.8, 6.6, 5.2);
    scene.add(keyLight);

    const rimLeftLight = new THREE.DirectionalLight(0xb9d4ff, 2.8);
    rimLeftLight.position.set(-5.4, 3.6, -2.6);
    scene.add(rimLeftLight);

    const rimRightLight = new THREE.DirectionalLight(0xffe3c4, 2.1);
    rimRightLight.position.set(5.2, 2.2, -4.4);
    scene.add(rimRightLight);

    const warmUnderLight = new THREE.PointLight(0xe04e2b, 2.2, 12);
    warmUnderLight.position.set(1.4, -1.2, 2.6);
    scene.add(warmUnderLight);

    // Procedural studio textures
    const brushedTex = createBrushedMetalTexture();
    const grilleTex = createPerforatedGrilleTexture();
    const carbonTex = createCarbonWeaveTexture();
    const shadowTex = createContactShadowTexture();
    const ledArcTex = createLedArcTexture();

    // Dynamic Laser Spec-Plate CanvasTexture physically mounted on chassis
    const specPlateCanvas = document.createElement('canvas');
    specPlateCanvas.width = 1024;
    specPlateCanvas.height = 256;
    paintSpecPlateCanvas(
      specPlateCanvas,
      stateRef.current.engravingText,
      stateRef.current.finishId
    );
    const specPlateTex = new THREE.CanvasTexture(specPlateCanvas);
    specPlateTex.colorSpace = THREE.SRGBColorSpace;
    specPlateTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    let lastPaintedEngraving = stateRef.current.engravingText;
    let lastPaintedFinish = stateRef.current.finishId;

    // Shared dynamic materials interpolated per frame
    const initialPbr = FINISH_OPTIONS[stateRef.current.finishId].pbr;

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPbr.bodyColor),
      metalness: initialPbr.metalness,
      roughness: initialPbr.roughness,
      clearcoat: initialPbr.clearcoat,
      clearcoatRoughness: initialPbr.clearcoatRoughness,
      bumpMap: brushedTex,
      bumpScale: 0.008
    });

    const grilleMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPbr.grilleColor),
      metalness: 0.78,
      roughness: 0.28,
      clearcoat: 0.18,
      map: grilleTex,
      bumpMap: grilleTex,
      bumpScale: 0.028
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialPbr.accentColor),
      emissive: new THREE.Color(initialPbr.accentColor),
      emissiveIntensity: 0.72,
      metalness: 0.45,
      roughness: 0.22
    });

    const coreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPbr.coreColor),
      metalness: 0.72,
      roughness: 0.28,
      clearcoat: 0.25
    });

    const carbonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#222630'),
      map: carbonTex,
      bumpMap: carbonTex,
      bumpScale: 0.018,
      metalness: 0.38,
      roughness: 0.42
    });

    const berylliumMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e6c9a5'),
      metalness: 0.96,
      roughness: 0.12,
      clearcoat: 0.55,
      clearcoatRoughness: 0.06
    });

    const copperMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#da7b44'),
      metalness: 0.95,
      roughness: 0.18
    });

    const specPlateMat = new THREE.MeshPhysicalMaterial({
      map: specPlateTex,
      metalness: 0.72,
      roughness: 0.26,
      clearcoat: 0.32,
      clearcoatRoughness: 0.2
    });

    const wireframeOverlayMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#e04e2b'),
      wireframe: true,
      transparent: true,
      opacity: 0.28
    });

    // Root monolith container
    const monolith = new THREE.Group();
    scene.add(monolith);

    const wireframeMeshes: THREE.Mesh[] = [];
    const registerWireframeClone = (mesh: THREE.Mesh, parent: THREE.Object3D) => {
      const wf = new THREE.Mesh(mesh.geometry, wireframeOverlayMat);
      wf.position.copy(mesh.position);
      wf.rotation.copy(mesh.rotation);
      wf.scale.copy(mesh.scale).multiplyScalar(1.006);
      wf.visible = false;
      parent.add(wf);
      wireframeMeshes.push(wf);
    };

    // =========================================================================
    // LAYER 01: Beryllium Tweeter Dome + Precision Knurled Rotary Volume Crown
    // =========================================================================
    const layer1Tweeter = new THREE.Group();
    monolith.add(layer1Tweeter);

    const capPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.76, 0.0),
      new THREE.Vector2(0.84, 0.06),
      new THREE.Vector2(0.84, 0.16),
      new THREE.Vector2(0.74, 0.22),
      new THREE.Vector2(0.56, 0.22),
      new THREE.Vector2(0.52, 0.14),
      new THREE.Vector2(0.0, 0.14)
    ];
    const capGeo = new THREE.LatheGeometry(capPoints, 72);
    const capMesh = new THREE.Mesh(capGeo, bodyMat);
    capMesh.position.y = 0.88;
    layer1Tweeter.add(capMesh);
    registerWireframeClone(capMesh, layer1Tweeter);

    // Subtle gleaming chamfer collar around top cap
    const capRim = new THREE.Mesh(new THREE.TorusGeometry(0.835, 0.012, 16, 72), berylliumMat);
    capRim.rotation.x = Math.PI / 2;
    capRim.position.y = 1.03;
    layer1Tweeter.add(capRim);

    const crownGroup = new THREE.Group();
    crownGroup.position.y = 1.13;
    layer1Tweeter.add(crownGroup);

    const crownCore = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.14, 64), bodyMat);
    crownGroup.add(crownCore);
    registerWireframeClone(crownCore, crownGroup);

    const fluteGeo = new THREE.BoxGeometry(0.018, 0.11, 0.036);
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const flute = new THREE.Mesh(fluteGeo, coreMat);
      flute.position.set(Math.cos(angle) * 0.435, 0, Math.sin(angle) * 0.435);
      flute.rotation.y = -angle;
      crownGroup.add(flute);
    }

    const ledDiscMat = new THREE.MeshBasicMaterial({
      map: ledArcTex,
      transparent: true,
      opacity: 0.96
    });
    const ledDisc = new THREE.Mesh(new THREE.CircleGeometry(0.39, 64), ledDiscMat);
    ledDisc.rotation.x = -Math.PI / 2;
    ledDisc.position.y = 0.072;
    crownGroup.add(ledDisc);

    // Suspended pure beryllium tweeter dome beneath top cap (audio-reactive micro-excursion)
    const domeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.65),
      berylliumMat
    );
    domeMesh.position.y = 0.72;
    layer1Tweeter.add(domeMesh);
    registerWireframeClone(domeMesh, layer1Tweeter);

    const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 20, 72), accentMat);
    lensRing.rotation.x = Math.PI / 2;
    lensRing.position.y = 0.84;
    layer1Tweeter.add(lensRing);

    // =========================================================================
    // LAYER 02: Concentric Micro-Perforated Waveguide & Active Acoustic Core
    // =========================================================================
    const layer2Midrange = new THREE.Group();
    monolith.add(layer2Midrange);

    const grilleShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.865, 0.865, 0.84, 80, 1, true),
      grilleMat
    );
    grilleShell.position.y = 0.36;
    layer2Midrange.add(grilleShell);
    registerWireframeClone(grilleShell, layer2Midrange);

    const upperBezel = new THREE.Mesh(new THREE.TorusGeometry(0.864, 0.026, 24, 80), bodyMat);
    upperBezel.rotation.x = Math.PI / 2;
    upperBezel.position.y = 0.78;
    layer2Midrange.add(upperBezel);

    const lowerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.864, 0.026, 24, 80), bodyMat);
    lowerBezel.rotation.x = Math.PI / 2;
    lowerBezel.position.y = -0.06;
    layer2Midrange.add(lowerBezel);

    // Front-facing machined active acoustic resonator & woofer excursion diaphragm
    const frontExcursionGroup = new THREE.Group();
    frontExcursionGroup.position.set(0, 0.36, 0.855);
    layer2Midrange.add(frontExcursionGroup);

    const frontBezelRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 20, 64), berylliumMat);
    frontExcursionGroup.add(frontBezelRing);

    const frontAccentRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.012, 16, 64), accentMat);
    frontAccentRing.position.z = 0.01;
    frontExcursionGroup.add(frontAccentRing);

    const frontDiaphragm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.175, 0.032, 48),
      carbonMat
    );
    frontDiaphragm.rotation.x = Math.PI / 2;
    frontDiaphragm.position.z = 0.004;
    frontExcursionGroup.add(frontDiaphragm);

    const frontPhasePlug = new THREE.Mesh(new THREE.SphereGeometry(0.056, 32, 24), berylliumMat);
    frontPhasePlug.scale.set(1, 1, 0.65);
    frontPhasePlug.position.z = 0.024;
    frontExcursionGroup.add(frontPhasePlug);

    // Planar magnetic stator inner ring (revealed in Exploded / Core Cutaway View)
    const planarStator = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 0.34, 48, 1, true),
      coreMat
    );
    planarStator.position.y = 0.36;
    layer2Midrange.add(planarStator);

    const planarRibRing = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.018, 16, 64), berylliumMat);
    planarRibRing.rotation.x = Math.PI / 2;
    planarRibRing.position.y = 0.36;
    layer2Midrange.add(planarRibRing);

    // =========================================================================
    // LAYER 03: Milled Aerospace Enclosure + Physically Mounted Laser Spec-Plate
    // =========================================================================
    const layer3Chamber = new THREE.Group();
    monolith.add(layer3Chamber);

    const shellPoints = [
      new THREE.Vector2(0.74, -0.92),
      new THREE.Vector2(0.85, -0.84),
      new THREE.Vector2(0.875, -0.72),
      new THREE.Vector2(0.875, -0.08),
      new THREE.Vector2(0.82, -0.05),
      new THREE.Vector2(0.74, -0.05)
    ];
    const outerShell = new THREE.Mesh(new THREE.LatheGeometry(shellPoints, 80), bodyMat);
    layer3Chamber.add(outerShell);
    registerWireframeClone(outerShell, layer3Chamber);

    // Physically mounted curved Laser Spec-Plate on front chassis (+Z face)
    const specPlateGeo = new THREE.CylinderGeometry(0.884, 0.884, 0.27, 40, 1, true, -0.52, 1.04);
    const specPlateMesh = new THREE.Mesh(specPlateGeo, specPlateMat);
    specPlateMesh.position.y = -0.46;
    layer3Chamber.add(specPlateMesh);

    // Subtle machined metallic backing frame around the curved plaque
    const specPlateFrameGeo = new THREE.CylinderGeometry(
      0.88,
      0.88,
      0.296,
      40,
      1,
      true,
      -0.545,
      1.09
    );
    const specPlateFrame = new THREE.Mesh(specPlateFrameGeo, berylliumMat);
    specPlateFrame.position.y = -0.46;
    layer3Chamber.add(specPlateFrame);

    // Internal carbon fiber monocoque acoustic chamber
    const carbonChamber = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.58, 0.86, 48),
      carbonMat
    );
    carbonChamber.position.y = -0.34;
    layer3Chamber.add(carbonChamber);
    registerWireframeClone(carbonChamber, layer3Chamber);

    // Precision architectural glowing seam indicator
    const seamAccent = new THREE.Mesh(new THREE.TorusGeometry(0.879, 0.011, 16, 80), accentMat);
    seamAccent.rotation.x = Math.PI / 2;
    seamAccent.position.y = -0.08;
    layer3Chamber.add(seamAccent);

    // =========================================================================
    // LAYER 04: Dual-Opposed Copper Voice Coil Driver (Audio-Reactive Excursion)
    // =========================================================================
    const layer4Coil = new THREE.Group();
    monolith.add(layer4Coil);

    const wooferExcursionGroup = new THREE.Group();
    layer4Coil.add(wooferExcursionGroup);

    const magnetCore = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.24, 48), coreMat);
    magnetCore.position.y = -0.78;
    wooferExcursionGroup.add(magnetCore);
    registerWireframeClone(magnetCore, wooferExcursionGroup);

    for (let i = 0; i < 6; i++) {
      const coilTurn = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 16, 64), copperMat);
      coilTurn.rotation.x = Math.PI / 2;
      coilTurn.position.y = -0.68 - i * 0.042;
      wooferExcursionGroup.add(coilTurn);
    }

    const driverCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.32, 0.16, 48, 1, true),
      carbonMat
    );
    driverCone.position.y = -0.92;
    wooferExcursionGroup.add(driverCone);

    // =========================================================================
    // LAYER 05: Weighted Magnetic Isolation Pedestal / Desktop Isolator
    // =========================================================================
    const layer5Pedestal = new THREE.Group();
    monolith.add(layer5Pedestal);

    const isolatorGroup = new THREE.Group();
    layer5Pedestal.add(isolatorGroup);

    const isoRing = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.12, 64), coreMat);
    isoRing.position.y = -0.99;
    isolatorGroup.add(isoRing);

    const isoBrassFoot = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.018, 16, 64), berylliumMat);
    isoBrassFoot.rotation.x = Math.PI / 2;
    isoBrassFoot.position.y = -1.04;
    isolatorGroup.add(isoBrassFoot);

    const pedestalGroup = new THREE.Group();
    pedestalGroup.visible = false;
    layer5Pedestal.add(pedestalGroup);

    const pedTopPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 0.09, 64), bodyMat);
    pedTopPlate.position.y = -1.04;
    pedestalGroup.add(pedTopPlate);

    const levitationGlow = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.018, 16, 64), accentMat);
    levitationGlow.rotation.x = Math.PI / 2;
    levitationGlow.position.y = -1.14;
    pedestalGroup.add(levitationGlow);

    const pedColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.56, 48), bodyMat);
    pedColumn.position.y = -1.42;
    pedestalGroup.add(pedColumn);
    registerWireframeClone(pedColumn, pedestalGroup);

    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.11, 72), coreMat);
    pedBase.position.y = -1.72;
    pedestalGroup.add(pedBase);

    const pedBaseChamfer = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.016, 16, 72), bodyMat);
    pedBaseChamfer.rotation.x = Math.PI / 2;
    pedBaseChamfer.position.y = -1.67;
    pedestalGroup.add(pedBaseChamfer);

    // =========================================================================
    // AUDIO-REACTIVE 3D CONCENTRIC ACOUSTIC WAVE RIPPLES
    // =========================================================================
    const rippleGroup = new THREE.Group();
    scene.add(rippleGroup);

    const rippleRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phaseOffset: number; yBase: number }[] = [];
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#e04e2b'),
        transparent: true,
        opacity: 0.22,
        depthWrite: false
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.0085, 12, 96), mat);
      ring.rotation.x = Math.PI / 2;
      rippleGroup.add(ring);
      rippleRings.push({
        mesh: ring,
        mat,
        phaseOffset: i / 4,
        yBase: 0.34
      });
    }

    // Subtle architectural stage floor reference halo beneath speaker
    const floorHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#c8a97e'),
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    });
    const floorHalo = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.205, 96), floorHaloMat);
    floorHalo.rotation.x = -Math.PI / 2;
    floorHalo.position.y = -1.14;
    scene.add(floorHalo);

    const floorHaloOuterMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#c8a97e'),
      transparent: true,
      opacity: 0.1,
      depthWrite: false
    });
    const floorHaloOuter = new THREE.Mesh(
      new THREE.RingGeometry(1.62, 1.635, 96),
      floorHaloOuterMat
    );
    floorHaloOuter.rotation.x = -Math.PI / 2;
    floorHaloOuter.position.y = -1.14;
    scene.add(floorHaloOuter);

    // Contact shadow plane beneath monolith
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.9, 3.9),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.68
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.18;
    scene.add(shadowPlane);

    // =========================================================================
    // Camera Orbit, Pointer Drag & Smooth Interpolation State
    // =========================================================================
    const startPreset = CAMERA_PRESETS[stateRef.current.cameraPreset];
    const orbit = {
      theta: startPreset.theta,
      phi: startPreset.phi,
      radius: startPreset.radius,
      targetY: startPreset.targetY,
      targetTheta: startPreset.theta,
      targetPhi: startPreset.phi,
      targetRadius: startPreset.radius,
      targetCamY: startPreset.targetY,
      basePresetTheta: startPreset.theta,
      userHasDragged: false,
      pointerTiltX: 0,
      pointerTiltY: 0,
      dragging: false,
      lastX: 0,
      lastY: 0,
      lastPreset: stateRef.current.cameraPreset
    };

    let smoothExplode = stateRef.current.explodeFactor;
    let smoothBass = 0;
    let smoothMid = 0;
    let smoothHigh = 0;
    let rippleClock = 0;

    const targetBodyColor = new THREE.Color();
    const targetGrilleColor = new THREE.Color();
    const targetAccentColor = new THREE.Color();
    const targetCoreColor = new THREE.Color();
    const targetHemiSky = new THREE.Color();
    const targetHemiGround = new THREE.Color();
    const targetKeyColor = new THREE.Color();
    const targetRimLeftColor = new THREE.Color();
    const targetRimRightColor = new THREE.Color();
    const targetUnderColor = new THREE.Color();
    const targetRippleColor = new THREE.Color();

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      orbit.dragging = true;
      orbit.userHasDragged = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        orbit.pointerTiltX = nx * 0.07;
        orbit.pointerTiltY = ny * 0.045;
      }

      if (!interactive || !orbit.dragging) return;
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.targetTheta -= dx * 0.0085;
      orbit.targetPhi = Math.max(0.36, Math.min(2.15, orbit.targetPhi - dy * 0.0065));
    };

    const onPointerUp = (e: PointerEvent) => {
      orbit.dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, entry.contentRect.width);
        const h = Math.max(100, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    ro.observe(container);

    let isVisible = true;
    let isDisposed = false;
    let reducedMotion = false;
    let rafId = 0;
    let lastTimestamp = performance.now();
    let elapsed = 0;
    let lastResetSignal = stateRef.current.resetSignal;
    let lastPausedReported = false;
    const fpsSampler = createFpsTelemetrySampler(500);
    let scheduleOrPause = () => {};

    const unsubReduced = subscribeReducedMotion((reduced) => {
      reducedMotion = reduced;
    });

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        scheduleOrPause();
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const sharedAudio = getSharedAudioEngine();

    const animate = (nowMs: number) => {
      rafId = 0;
      if (isDisposed || !shouldRunRafLoop({ isVisible, isDocumentHidden: document.hidden })) {
        fpsSampler.reset();
        stateRef.current.onFpsTelemetry?.({ fps: 0, frameMs: 0, paused: true });
        return;
      }

      const dt = clampFrameDelta(nowMs, lastTimestamp, 0.05);
      lastTimestamp = nowMs;
      const st = stateRef.current;

      if (st.animationPaused) {
        if (!lastPausedReported) {
          lastPausedReported = true;
          fpsSampler.reset();
          st.onFpsTelemetry?.({ fps: 0, frameMs: 0, paused: true });
        }
      } else {
        if (lastPausedReported) {
          lastPausedReported = false;
          fpsSampler.reset();
        }
        const sample = fpsSampler.record(nowMs);
        if (sample) {
          st.onFpsTelemetry?.(sample);
        }
      }

      const animDt = st.animationPaused ? 0 : reducedMotion ? dt * 0.25 : dt;
      elapsed += animDt;

      // Redraw dynamic Laser Spec-Plate CanvasTexture whenever engraving or finish changes
      if (lastPaintedEngraving !== st.engravingText || lastPaintedFinish !== st.finishId) {
        lastPaintedEngraving = st.engravingText;
        lastPaintedFinish = st.finishId;
        paintSpecPlateCanvas(specPlateCanvas, st.engravingText, st.finishId);
        specPlateTex.needsUpdate = true;
      }

      // Apply new camera preset cleanly when prop changes or reset requested
      const resetTriggered = st.resetSignal !== lastResetSignal;
      if (resetTriggered) {
        lastResetSignal = st.resetSignal;
      }
      if (orbit.lastPreset !== st.cameraPreset || resetTriggered) {
        orbit.lastPreset = st.cameraPreset;
        const p = CAMERA_PRESETS[st.cameraPreset];
        orbit.targetTheta = p.theta;
        orbit.basePresetTheta = p.theta;
        orbit.targetPhi = p.phi;
        orbit.targetRadius = p.radius;
        orbit.targetCamY = p.targetY;
        orbit.userHasDragged = false;
      }

      // Gentle front-hemisphere showcase sweep when not manually orbited (calmed under reduced-motion or pause)
      if (!orbit.dragging && !orbit.userHasDragged && !reducedMotion && !st.animationPaused) {
        orbit.targetTheta = orbit.basePresetTheta + Math.sin(elapsed * 0.36) * 0.28;
      } else if (!orbit.dragging && orbit.userHasDragged && !reducedMotion && !st.animationPaused) {
        orbit.targetTheta += animDt * 0.06;
      }

      const damp = frameDamping(6.5, dt);
      orbit.theta += (orbit.targetTheta - orbit.theta) * damp;
      orbit.phi += (orbit.targetPhi - orbit.phi) * damp;
      orbit.radius += (orbit.targetRadius - orbit.radius) * damp;
      orbit.targetY += (orbit.targetCamY - orbit.targetY) * damp;

      // Interpolate Studio Lighting Mood Rig
      const rig = LIGHTING_MOOD_RIGS[st.lightingMood];
      const lightLerp = 1 - Math.exp(-5.5 * dt);

      renderer.toneMappingExposure += (rig.exposure - renderer.toneMappingExposure) * lightLerp;
      scene.environmentIntensity += (rig.envIntensity - scene.environmentIntensity) * lightLerp;

      targetHemiSky.set(rig.hemiSky);
      targetHemiGround.set(rig.hemiGround);
      hemiLight.color.lerp(targetHemiSky, lightLerp);
      hemiLight.groundColor.lerp(targetHemiGround, lightLerp);
      hemiLight.intensity += (rig.hemiIntensity - hemiLight.intensity) * lightLerp;

      targetKeyColor.set(rig.keyColor);
      keyLight.color.lerp(targetKeyColor, lightLerp);
      keyLight.intensity += (rig.keyIntensity - keyLight.intensity) * lightLerp;

      targetRimLeftColor.set(rig.rimLeftColor);
      rimLeftLight.color.lerp(targetRimLeftColor, lightLerp);
      rimLeftLight.intensity += (rig.rimLeftIntensity - rimLeftLight.intensity) * lightLerp;

      targetRimRightColor.set(rig.rimRightColor);
      rimRightLight.color.lerp(targetRimRightColor, lightLerp);
      rimRightLight.intensity += (rig.rimRightIntensity - rimRightLight.intensity) * lightLerp;

      targetUnderColor.set(rig.underColor);
      warmUnderLight.color.lerp(targetUnderColor, lightLerp);
      warmUnderLight.intensity += (rig.underIntensity - warmUnderLight.intensity) * lightLerp;

      // Smoothly interpolate PBR finish material parameters
      const pbr = FINISH_OPTIONS[st.finishId].pbr;
      targetBodyColor.set(pbr.bodyColor);
      targetGrilleColor.set(pbr.grilleColor);
      targetAccentColor.set(st.lightingMood === 'blueprint' ? '#38bdf8' : pbr.accentColor);
      targetCoreColor.set(pbr.coreColor);

      const matLerp = 1 - Math.exp(-7.5 * dt);
      bodyMat.color.lerp(targetBodyColor, matLerp);
      bodyMat.metalness += (pbr.metalness - bodyMat.metalness) * matLerp;
      bodyMat.roughness += (pbr.roughness - bodyMat.roughness) * matLerp;
      bodyMat.clearcoat += (pbr.clearcoat - bodyMat.clearcoat) * matLerp;
      bodyMat.clearcoatRoughness += (pbr.clearcoatRoughness - bodyMat.clearcoatRoughness) * matLerp;

      grilleMat.color.lerp(targetGrilleColor, matLerp);
      accentMat.color.lerp(targetAccentColor, matLerp);
      accentMat.emissive.lerp(targetAccentColor, matLerp);
      coreMat.color.lerp(targetCoreColor, matLerp);

      // Stand toggle visibility & vertical framing
      const isPedestal = st.standId === 'pedestal';
      isolatorGroup.visible = !isPedestal;
      pedestalGroup.visible = isPedestal;
      const targetShadowY = isPedestal ? -1.82 : -1.14;
      shadowPlane.position.y += (targetShadowY - shadowPlane.position.y) * damp;
      floorHalo.position.y = shadowPlane.position.y + 0.01;
      floorHaloOuter.position.y = shadowPlane.position.y + 0.01;

      const isBrightStage = st.lightingMood === 'daylight' || st.theme === 'alabaster';
      (shadowPlane.material as THREE.MeshBasicMaterial).opacity = isBrightStage ? 0.28 : 0.68;

      // Exploded view 5-layer kinematic choreography
      const targetExplode = Math.max(0, Math.min(1, st.explodeFactor));
      smoothExplode += (targetExplode - smoothExplode) * (1 - Math.exp(-6.0 * dt));

      layer1Tweeter.position.y = smoothExplode * 1.18;
      layer2Midrange.position.y = smoothExplode * 0.56;
      layer3Chamber.position.y = smoothExplode * 0.04;
      layer4Coil.position.y = -smoothExplode * 0.54;
      layer5Pedestal.position.y = -smoothExplode * 1.08;

      // =======================================================================
      // REAL-TIME AUDIO-REACTIVE FFT WOOFER EXCURSION & ACOUSTIC RIPPLE RINGS
      // =======================================================================
      const bandTelemetry = sharedAudio.getBandTelemetry();
      const audioDamp = 1 - Math.exp(-16 * dt);
      const targetBass = bandTelemetry.active ? bandTelemetry.bassEnergy : 0;
      const targetMid = bandTelemetry.active ? bandTelemetry.midEnergy : 0;
      const targetHigh = bandTelemetry.active ? bandTelemetry.highEnergy : 0;

      smoothBass += (targetBass - smoothBass) * audioDamp;
      smoothMid += (targetMid - smoothMid) * audioDamp;
      smoothHigh += (targetHigh - smoothHigh) * audioDamp;

      // Idle museum breathing pulse vs real-time FFT acoustic drive
      const idleBreath = 0.5 + 0.5 * Math.sin(elapsed * 2.1);
      const bassDrive = bandTelemetry.active ? smoothBass : idleBreath * 0.14;
      const highDrive = bandTelemetry.active ? smoothHigh : idleBreath * 0.1;

      // Physical woofer coil & cone axial excursion + front passive diaphragm pump
      const wooferExcursion = Math.sin(elapsed * (bandTelemetry.active ? 28 : 4.2)) * bassDrive * 0.085;
      wooferExcursionGroup.position.y = wooferExcursion;
      frontDiaphragm.position.z = 0.004 + bassDrive * 0.055;
      frontPhasePlug.position.z = 0.024 + bassDrive * 0.068;
      frontAccentRing.scale.setScalar(1 + bassDrive * 0.09);

      // Beryllium tweeter dome & acoustic lens micro-excursion
      domeMesh.position.y = 0.72 + highDrive * 0.032;
      lensRing.scale.setScalar(1 + smoothMid * 0.06 + (bandTelemetry.active ? 0 : idleBreath * 0.015));

      // Concentric translucent acoustic wave rings expanding outward around monolith
      rippleClock += animDt * (bandTelemetry.active ? 0.55 + smoothBass * 1.15 : 0.24);
      targetRippleColor.set(rig.rippleColor);

      for (const ring of rippleRings) {
        const phase = (rippleClock + ring.phaseOffset) % 1;
        const radiusScale = 0.96 + phase * (bandTelemetry.active ? 1.85 + smoothBass * 0.55 : 1.28);
        ring.mesh.scale.setScalar(radiusScale);
        ring.mesh.position.y = monolith.position.y + ring.yBase + Math.sin(phase * Math.PI) * 0.08;
        ring.mat.color.lerp(targetRippleColor, lightLerp);

        const envelope = Math.sin(phase * Math.PI);
        const peakOpacity = bandTelemetry.active
          ? 0.22 + smoothBass * 0.5 + smoothMid * 0.22
          : isBrightStage
            ? 0.16
            : 0.2;
        ring.mat.opacity = Math.max(0.02, envelope * peakOpacity);
      }

      floorHaloMat.color.lerp(targetRippleColor, lightLerp);
      floorHaloMat.opacity = bandTelemetry.active ? 0.24 + smoothBass * 0.35 : 0.15;
      floorHaloOuterMat.color.lerp(targetRippleColor, lightLerp);

      // Rotary crown & levitation glow motion
      crownGroup.rotation.y = elapsed * (bandTelemetry.active ? 0.52 : 0.24);
      levitationGlow.scale.setScalar(1 + Math.sin(elapsed * 2.4) * 0.025 + bassDrive * 0.06);

      // Emissive accent + LED arc reactive glow
      accentMat.emissiveIntensity =
        0.65 +
        Math.sin(elapsed * 2.5) * 0.14 +
        bassDrive * 1.35 +
        (st.activeLayerIndex !== undefined ? 0.22 : 0);
      ledDiscMat.opacity = Math.min(1, 0.88 + highDrive * 0.3);

      // CAD Wireframe or Blueprint overlay
      const showWire = st.wireframeMode || rig.forceBlueprintWire;
      wireframeOverlayMat.color.set(
        st.lightingMood === 'blueprint'
          ? '#38bdf8'
          : st.theme === 'alabaster' && st.lightingMood !== 'obsidian'
            ? '#121316'
            : rig.wireColor
      );
      wireframeOverlayMat.opacity = st.wireframeMode
        ? 0.38
        : rig.forceBlueprintWire
          ? 0.22
          : 0;
      for (const wf of wireframeMeshes) {
        wf.visible = showWire;
      }

      // Pedestal centering shift + magnetic micro-tilt
      const standCenterShift = isPedestal ? 0.34 : 0.02;
      monolith.position.y +=
        (standCenterShift + Math.sin(elapsed * 1.1) * 0.022 - monolith.position.y) * damp;
      monolith.rotation.z += (-orbit.pointerTiltX * 0.55 - monolith.rotation.z) * damp;
      monolith.rotation.x += (orbit.pointerTiltY * 0.42 - monolith.rotation.x) * damp;

      // Update camera spherical orbit (auto-compensates slightly on narrow portrait screens so full monolith stays framed)
      const portraitBoost = camera.aspect < 0.88 ? 1 / Math.max(0.7, camera.aspect * 1.12) : 1;
      const dynamicRadius = (orbit.radius + smoothExplode * 0.92) * portraitBoost;
      camera.position.set(
        dynamicRadius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
        orbit.targetY + dynamicRadius * Math.cos(orbit.phi),
        dynamicRadius * Math.sin(orbit.phi) * Math.cos(orbit.theta)
      );
      camera.lookAt(0, orbit.targetY, 0);

      renderer.render(scene, camera);

      if (!isDisposed && shouldRunRafLoop({ isVisible, isDocumentHidden: document.hidden })) {
        rafId = requestAnimationFrame(animate);
      }
    };

    scheduleOrPause = () => {
      if (isDisposed) return;
      if (shouldRunRafLoop({ isVisible, isDocumentHidden: document.hidden })) {
        if (rafId === 0) {
          lastTimestamp = performance.now();
          fpsSampler.reset();
          lastPausedReported = false;
          rafId = requestAnimationFrame(animate);
        }
      } else {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        fpsSampler.reset();
        stateRef.current.onFpsTelemetry?.({ fps: 0, frameMs: 0, paused: true });
      }
    };

    const onVisibilityChange = () => {
      scheduleOrPause();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    renderer.render(scene, camera);
    scheduleOrPause();

    return () => {
      isDisposed = true;
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      unsubReduced();
      ro.disconnect();
      io.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      brushedTex.dispose();
      grilleTex.dispose();
      carbonTex.dispose();
      shadowTex.dispose();
      ledArcTex.dispose();
      specPlateTex.dispose();
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [interactive]);

  if (webglUnavailable) {
    const pal = FINISH_OPTIONS[finishId].svg;
    const sep = explodeFactor * 26;
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        data-cursor={cursorHint}
      >
        <svg viewBox="0 0 360 440" className="h-full w-full max-w-[380px]">
          <defs>
            <linearGradient id="fallbackBody" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={pal.bodyDark} />
              <stop offset="32%" stopColor={pal.bodyLight} />
              <stop offset="68%" stopColor={pal.bodyMid} />
              <stop offset="100%" stopColor={pal.bodyDark} />
            </linearGradient>
          </defs>
          <ellipse cx="180" cy="396" rx="92" ry="16" fill="rgba(0,0,0,0.38)" />
          <g transform={`translate(0, ${-sep * 1.4})`}>
            <rect x="136" y="42" width="88" height="22" rx="6" fill="url(#fallbackBody)" />
            <rect x="102" y="66" width="156" height="26" rx="12" fill="url(#fallbackBody)" />
            <ellipse cx="180" cy="96" rx="28" ry="12" fill="#d8b896" />
          </g>
          <g transform={`translate(0, ${-sep * 0.5})`}>
            <rect x="96" y="102" width="168" height="106" rx="10" fill={pal.bodyDark} stroke={pal.rim} />
            <circle cx="180" cy="155" r="24" fill="none" stroke={pal.accent} strokeWidth="3" />
          </g>
          <g transform={`translate(0, ${sep * 0.5})`}>
            <rect x="96" y="216" width="168" height="114" rx="18" fill="url(#fallbackBody)" />
            <line x1="96" y1="224" x2="264" y2="224" stroke={pal.accent} strokeWidth="2.5" />
            <text
              x="180"
              y="282"
              textAnchor="middle"
              fill={pal.detail}
              fontFamily="JetBrains Mono, monospace"
              fontSize="11"
              letterSpacing="2"
            >
              {(engravingText || 'STUDIO EDITION').toUpperCase()}
            </text>
          </g>
          <g transform={`translate(0, ${sep * 1.2})`}>
            {standId === 'pedestal' ? (
              <>
                <rect x="164" y="332" width="32" height="44" rx="4" fill="url(#fallbackBody)" />
                <rect x="108" y="374" width="144" height="14" rx="7" fill={pal.bodyDark} />
              </>
            ) : (
              <rect x="114" y="334" width="132" height="16" rx="8" fill={pal.bodyDark} />
            )}
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-cursor={cursorHint}
      className={`h-full w-full touch-none select-none ${className}`}
      aria-label={`Interactive 3D Aether One hardware stage in ${FINISH_OPTIONS[finishId].nameEn}`}
    />
  );
};

export default AetherStage3D;
