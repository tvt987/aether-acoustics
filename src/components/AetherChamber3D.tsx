import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FINISH_OPTIONS, type FinishId, type StandId } from '../data/catalog';
import { getSharedAudioEngine } from '../engines/audioEngine';
import {
  CHAMBER_DIMENSIONS,
  clampListenerPosition,
  clampSpeakerPosition,
  computeFloorStandingWaveField,
  TWEETER_HEIGHT_M,
  type AcousticTreatmentId,
  type ChamberAcousticAnalysis,
  type ChamberSceneState,
  type TreatableWallId,
  type Vec3
} from '../engines/acousticRayTracerEngine';
import type {
  ChamberCameraViewId,
  ChamberInteractionModeId,
  StudioLightingMoodId
} from '../types/studio';
import {
  clampFrameDelta,
  createFpsTelemetrySampler,
  frameDamping,
  shouldRunRafLoop,
  subscribeReducedMotion,
  type FpsTelemetrySample
} from '../utils/studioMotion';

interface AetherChamber3DProps {
  chamberState: ChamberSceneState;
  analysis: ChamberAcousticAnalysis;
  finishId: FinishId;
  standId: StandId;
  lightingMood: StudioLightingMoodId;
  theme: 'obsidian' | 'alabaster';
  cameraView: ChamberCameraViewId;
  interactionMode: ChamberInteractionModeId;
  showRays: boolean;
  showHeatmap: boolean;
  animationPaused?: boolean;
  resetSignal?: number;
  onMoveSpeaker: (side: 'left' | 'right', nextPos: Vec3) => void;
  onMoveListener: (nextPos: Vec3) => void;
  onClickWall: (wall: TreatableWallId) => void;
  onHoverTargetChange?: (target: string | null) => void;
  onFpsTelemetry?: (sample: FpsTelemetrySample) => void;
  className?: string;
}

// =============================================================================
// PROCEDURAL ARCHITECTURAL PBR TEXTURES (Concrete, Oak Timber, Acoustic Linen)
// =============================================================================
function createConcreteWallTexture(lightMode: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = lightMode ? '#dbd6cc' : '#252934';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle architectural board-formed concrete micro-grain
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const a = 0.02 + Math.random() * 0.04;
      ctx.fillStyle =
        Math.random() > 0.5
          ? `rgba(255,255,255,${a})`
          : `rgba(0,0,0,${a * 1.4})`;
      ctx.fillRect(x, y, 2 + Math.random() * 5, 1 + Math.random() * 2);
    }

    // Architectural formwork panel seams & tie-rod dots
    ctx.strokeStyle = lightMode ? 'rgba(20,22,28,0.11)' : 'rgba(255,255,255,0.065)';
    ctx.lineWidth = 1.5;
    for (let p = 0; p <= 512; p += 128) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
    }
    ctx.fillStyle = lightMode ? 'rgba(20,22,28,0.16)' : 'rgba(255,255,255,0.11)';
    for (let y = 64; y < 512; y += 128) {
      for (let x = 64; x < 512; x += 128) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNordicOakTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#b58450');
    grad.addColorStop(0.35, '#d6ab76');
    grad.addColorStop(0.7, '#c4935e');
    grad.addColorStop(1, '#a97945');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Fine vertical Nordic white oak grain streaks
    for (let x = 0; x < 256; x += 2) {
      const wave = Math.sin(x * 0.24) * 14 + (Math.random() - 0.5) * 16;
      const alpha = 0.08 + Math.abs(Math.sin(x * 0.13)) * 0.12;
      ctx.fillStyle = wave > 0 ? `rgba(255,240,210,${alpha})` : `rgba(74,45,20,${alpha})`;
      ctx.fillRect(x, 0, 2, 512);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAcousticFabricTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#252932';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const alt = ((x + y) / 4) % 2 === 0;
        ctx.fillStyle = alt ? '#2e3340' : '#1e222b';
        ctx.fillRect(x, y, 3, 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpeakerGrilleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4dae4';
    ctx.fillRect(0, 0, 512, 256);
    const cols = 48;
    const rows = 18;
    const dx = 512 / cols;
    const dy = 256 / rows;
    ctx.fillStyle = '#151822';
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.beginPath();
        ctx.arc(c * dx + (r % 2 === 0 ? dx * 0.5 : 0), r * dy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Paints the live 2D Floor Standing-Wave Pressure Field heatmap onto an offscreen canvas
 * mapped directly across the 4.8m x 6.4m chamber floor.
 */
function paintStandingWaveFloorCanvas(
  canvas: HTMLCanvasElement,
  state: ChamberSceneState,
  phaseRad: number,
  audioBassBoost: number,
  isLightStage: boolean
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const gridX = 40;
  const gridZ = 52;
  const field = computeFloorStandingWaveField(state, gridX, gridZ, phaseRad, audioBassBoost);

  // Reuse staging canvas & ImageData to prevent GC churn at 60fps
  if (!paintStandingWaveFloorCanvas._tmp) {
    const tmp = document.createElement('canvas');
    tmp.width = gridX;
    tmp.height = gridZ;
    paintStandingWaveFloorCanvas._tmp = tmp;
    const tCtx = tmp.getContext('2d');
    if (tCtx) {
      paintStandingWaveFloorCanvas._imgData = tCtx.createImageData(gridX, gridZ);
    }
  }
  const tmpCanvas = paintStandingWaveFloorCanvas._tmp;
  const tmpCtx = tmpCanvas.getContext('2d');
  const imgData = paintStandingWaveFloorCanvas._imgData;
  if (!tmpCtx || !imgData) return;
  const data = imgData.data;

  for (let iz = 0; iz < gridZ; iz++) {
    for (let ix = 0; ix < gridX; ix++) {
      const v = field.values[iz * gridX + ix]; // [-1 .. +1]
      const mag = Math.abs(v);
      const idx = (iz * gridX + ix) * 4;

      // Crisp iso-pressure contour ring highlight near 0.28 and 0.62 amplitude levels
      const isContour =
        Math.abs(mag - 0.32) < 0.024 || Math.abs(mag - 0.64) < 0.022;

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (v >= 0) {
        // Positive pressure antinode: Warm Amber -> Luminous Vermilion-Coral
        const t = Math.pow(mag, 0.82);
        r = Math.round(40 + t * 215);
        g = Math.round(28 + t * (126 - t * 32));
        b = Math.round(24 + t * 28);
        a = Math.round(clampVal(t * (isLightStage ? 185 : 215), 14, 225));
      } else {
        // Negative pressure antinode: Deep Teal -> Electric Architectural Cyan
        const t = Math.pow(mag, 0.82);
        r = Math.round(14 + t * 42);
        g = Math.round(52 + t * 158);
        b = Math.round(78 + t * 172);
        a = Math.round(clampVal(t * (isLightStage ? 170 : 205), 14, 215));
      }

      if (isContour && mag > 0.18) {
        r = Math.min(255, r + 52);
        g = Math.min(255, g + 52);
        b = Math.min(255, b + 52);
        a = Math.min(240, a + 45);
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = a;
    }
  }

  tmpCtx.putImageData(imgData, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tmpCanvas, 0, 0, w, h);

  // Architectural 1m floor metric grid lines & room coordinate ticks
  ctx.strokeStyle = isLightStage ? 'rgba(18,22,30,0.16)' : 'rgba(244,242,237,0.12)';
  ctx.lineWidth = 1;
  const cols = 6;
  const rows = 8;
  for (let i = 1; i < cols; i++) {
    const x = (i / cols) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const y = (j / rows) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Subtle architectural centerline datum
  ctx.strokeStyle = isLightStage ? 'rgba(20,24,32,0.22)' : 'rgba(200,169,126,0.26)';
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  ctx.setLineDash([]);
}
paintStandingWaveFloorCanvas._tmp = null as HTMLCanvasElement | null;
paintStandingWaveFloorCanvas._imgData = null as ImageData | null;

function clampVal(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// =============================================================================
// SCULPTED 3D SUB-ASSEMBLY BUILDERS (Speakers, Lounge Chair, 3D Wall Treatments)
// =============================================================================
interface SpeakerRig {
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  isolatorGroup: THREE.Group;
  pedestalGroup: THREE.Group;
  tweeterGlow: THREE.Mesh;
  crown: THREE.Mesh;
  excursionRing: THREE.Mesh;
}

function buildSculptedAetherSpeaker(
  side: 'left' | 'right',
  mats: {
    bodyMat: THREE.MeshPhysicalMaterial;
    grilleMat: THREE.MeshPhysicalMaterial;
    accentMat: THREE.MeshStandardMaterial;
    coreMat: THREE.MeshPhysicalMaterial;
    berylliumMat: THREE.MeshPhysicalMaterial;
  }
): SpeakerRig {
  const root = new THREE.Group();
  root.userData = { dragTarget: side };

  // Sculpted scale matching real room proportions (~1.22m total height, tweeter at y = 1.08m)
  const isolatorGroup = new THREE.Group();
  const isoBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.06, 48), mats.coreMat);
  isoBase.position.y = 0.03;
  isolatorGroup.add(isoBase);
  const isoFoot = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.008, 12, 48), mats.berylliumMat);
  isoFoot.rotation.x = Math.PI / 2;
  isoFoot.position.y = 0.015;
  isolatorGroup.add(isoFoot);
  const isoRiser = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 36), mats.bodyMat);
  isoRiser.position.y = 0.23;
  isolatorGroup.add(isoRiser);
  root.add(isolatorGroup);

  const pedestalGroup = new THREE.Group();
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.05, 48), mats.coreMat);
  pedBase.position.y = 0.025;
  pedestalGroup.add(pedBase);
  const pedColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.078, 0.38, 36), mats.bodyMat);
  pedColumn.position.y = 0.22;
  pedestalGroup.add(pedColumn);
  const pedGlow = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.008, 12, 48), mats.accentMat);
  pedGlow.rotation.x = Math.PI / 2;
  pedGlow.position.y = 0.39;
  pedestalGroup.add(pedGlow);
  root.add(pedestalGroup);

  // Lower CNC billet acoustic enclosure
  const lowerShell = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.225, 0.34, 48), mats.bodyMat);
  lowerShell.position.y = 0.58;
  root.add(lowerShell);

  const seamAccent = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.008, 12, 48), mats.accentMat);
  seamAccent.rotation.x = Math.PI / 2;
  seamAccent.position.y = 0.75;
  root.add(seamAccent);

  // Micro-perforated acoustic waveguide band
  const grille = new THREE.Mesh(
    new THREE.CylinderGeometry(0.242, 0.242, 0.28, 48, 1, true),
    mats.grilleMat
  );
  grille.position.y = 0.9;
  root.add(grille);

  // Front active excursion woofer badge (+Z local faces listener)
  const frontBezel = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.009, 12, 36), mats.berylliumMat);
  frontBezel.position.set(0, 0.9, 0.242);
  root.add(frontBezel);

  const excursionRing = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 10, 36), mats.accentMat);
  excursionRing.position.set(0, 0.9, 0.248);
  root.add(excursionRing);

  // Top sculpted chamfer cap & rotary crown
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.245, 0.08, 48), mats.bodyMat);
  topCap.position.y = 1.08;
  root.add(topCap);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.132, 0.055, 40), mats.berylliumMat);
  crown.position.y = 1.145;
  root.add(crown);

  // Acoustic ray emitter jewel right at tweeter center (y = TWEETER_HEIGHT_M)
  const tweeterGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 20, 16),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#10b981'),
      transparent: true,
      opacity: 0.95
    })
  );
  tweeterGlow.position.set(0, TWEETER_HEIGHT_M, 0.12);
  root.add(tweeterGlow);

  // Interactive glowing floor selection ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#10b981'),
    transparent: true,
    opacity: 0.62,
    depthWrite: false
  });
  const floorRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.365, 48), ringMat);
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.016;
  root.add(floorRing);

  // Generous invisible cylinder for effortless 3D raycast dragging
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 1.32, 20),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.66;
  hitMesh.userData = { dragTarget: side };
  root.add(hitMesh);

  return {
    root,
    hitMesh,
    ringMat,
    isolatorGroup,
    pedestalGroup,
    tweeterGlow,
    crown,
    excursionRing
  };
}

interface ListenerChairRig {
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  sweetSpotRingMat: THREE.MeshBasicMaterial;
  sweetSpotOuterMat: THREE.MeshBasicMaterial;
  earNodeMat: THREE.MeshBasicMaterial;
}

function buildArchitecturalListenerChair(
  oakMat: THREE.MeshStandardMaterial,
  leatherMat: THREE.MeshPhysicalMaterial,
  metalMat: THREE.MeshPhysicalMaterial
): ListenerChairRig {
  const root = new THREE.Group();
  root.userData = { dragTarget: 'listener' };

  // Brushed aluminum architectural star pedestal + swivel column
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.36, 24), metalMat);
  col.position.y = 0.2;
  root.add(col);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.028, 0.44), metalMat);
    leg.position.set(Math.sin(a) * 0.18, 0.04, Math.cos(a) * 0.18);
    leg.rotation.y = a;
    root.add(leg);
  }

  // Molded Nordic oak outer shell (Eames / B&O lounge aesthetic)
  const seatShell = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.055, 0.64), oakMat);
  seatShell.position.set(0, 0.38, 0);
  seatShell.rotation.x = 0.08;
  root.add(seatShell);

  const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.58), leatherMat);
  seatCushion.position.set(0, 0.45, -0.01);
  seatCushion.rotation.x = 0.08;
  root.add(seatCushion);

  // Backrest angled slightly behind listener (-Z local is forward toward speakers, +Z is behind!)
  const backShell = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.66, 0.055), oakMat);
  backShell.position.set(0, 0.72, 0.31);
  backShell.rotation.x = -0.18;
  root.add(backShell);

  const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.58, 0.1), leatherMat);
  backCushion.position.set(0, 0.73, 0.25);
  backCushion.rotation.x = -0.18;
  root.add(backCushion);

  // Headrest pillow
  const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.095), leatherMat);
  headRest.position.set(0, 1.07, 0.32);
  headRest.rotation.x = -0.12;
  root.add(headRest);

  // Sculpted armrests
  for (const sx of [-0.33, 0.33]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.52), leatherMat);
    arm.position.set(sx, 0.58, 0.04);
    root.add(arm);
  }

  // Glowing Binaural Ear Target Reticle at exact listening ear height (y = 1.08m)
  const earNodeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#10b981'),
    transparent: true,
    opacity: 0.92
  });
  const earCenter = new THREE.Mesh(new THREE.SphereGeometry(0.048, 24, 18), earNodeMat);
  earCenter.position.set(0, 1.08, 0);
  root.add(earCenter);

  const earHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.008, 12, 40),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#10b981'),
      transparent: true,
      opacity: 0.65
    })
  );
  earHalo.rotation.x = Math.PI / 2;
  earHalo.position.set(0, 1.08, 0);
  root.add(earHalo);

  // Glowing Floor Sweet-Spot Alignment Rings
  const sweetSpotRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f59e0b'),
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.54, 56), sweetSpotRingMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.017;
  root.add(innerRing);

  const sweetSpotOuterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f59e0b'),
    transparent: true,
    opacity: 0.28,
    depthWrite: false
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.645, 56), sweetSpotOuterMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.016;
  root.add(outerRing);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 1.28, 20),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.64;
  hitMesh.userData = { dragTarget: 'listener' };
  root.add(hitMesh);

  return { root, hitMesh, sweetSpotRingMat, sweetSpotOuterMat, earNodeMat };
}

/**
 * Builds physical 3D architectural acoustic treatment groups mounted flush on a wall's
 * local coordinate frame (+Z points inward into the listening chamber).
 */
function buildWallTreatmentGroups(
  wallWidth: number,
  wallHeight: number,
  isLowRearWall: boolean,
  mats: {
    oakMat: THREE.MeshStandardMaterial;
    darkFrameMat: THREE.MeshStandardMaterial;
    fabricMat: THREE.MeshStandardMaterial;
    brassMat: THREE.MeshPhysicalMaterial;
  }
): Record<Exclude<AcousticTreatmentId, 'BARE_CONCRETE'>, THREE.Group> {
  const usableHeight = isLowRearWall ? 0.72 : wallHeight - 0.56;
  const centerY = isLowRearWall ? 0.48 : wallHeight * 0.5 + 0.04;

  // ---------------------------------------------------------------------------
  // 1) SLATTED NORDIC OAK QRD-7 QUADRATIC RESIDUE DIFFUSER ARRAY
  // ---------------------------------------------------------------------------
  const qrdGroup = new THREE.Group();
  const qrdSpanW = Math.min(wallWidth - 0.9, 3.6);
  const qrdFrame = new THREE.Mesh(
    new THREE.BoxGeometry(qrdSpanW + 0.12, usableHeight + 0.1, 0.045),
    mats.darkFrameMat
  );
  qrdFrame.position.set(0, centerY, 0.022);
  qrdGroup.add(qrdFrame);

  // Brass architectural trim rail around QRD module
  const topTrim = new THREE.Mesh(
    new THREE.BoxGeometry(qrdSpanW + 0.14, 0.022, 0.07),
    mats.brassMat
  );
  topTrim.position.set(0, centerY + usableHeight * 0.5 + 0.055, 0.04);
  qrdGroup.add(topTrim);
  const botTrim = topTrim.clone();
  botTrim.position.y = centerY - usableHeight * 0.5 - 0.055;
  qrdGroup.add(botTrim);

  // True QRD-7 prime-modulo quadratic residue depth sequence: [0, 1, 4, 2, 2, 4, 1] mod 7
  const qrdSeq = [0.04, 0.085, 0.165, 0.115, 0.115, 0.165, 0.085];
  const slatCount = Math.max(14, Math.floor(qrdSpanW / 0.135));
  const pitch = qrdSpanW / slatCount;
  const slatW = pitch * 0.72;

  for (let i = 0; i < slatCount; i++) {
    const depth = qrdSeq[i % qrdSeq.length];
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(slatW, usableHeight - 0.04, depth),
      mats.oakMat
    );
    const x = -qrdSpanW * 0.5 + (i + 0.5) * pitch;
    slat.position.set(x, centerY, 0.04 + depth * 0.5);
    qrdGroup.add(slat);
  }
  qrdGroup.visible = false;

  // ---------------------------------------------------------------------------
  // 2) CHARCOAL MINERAL-WOOL BROADBAND ABSORBER MONOLITH PANELS
  // ---------------------------------------------------------------------------
  const absorberGroup = new THREE.Group();
  const panelCount = wallWidth > 5.2 ? 4 : 3;
  const totalSpan = wallWidth - 1.1;
  const gap = 0.22;
  const panelW = (totalSpan - gap * (panelCount - 1)) / panelCount;
  const panelH = isLowRearWall ? 0.68 : Math.min(1.96, usableHeight);

  for (let i = 0; i < panelCount; i++) {
    const px = -totalSpan * 0.5 + panelW * 0.5 + i * (panelW + gap);
    const panelHolder = new THREE.Group();
    panelHolder.position.set(px, centerY, 0);

    // Anodized brass perimeter bevel frame
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(panelW + 0.04, panelH + 0.04, 0.04),
      mats.brassMat
    );
    backing.position.z = 0.02;
    panelHolder.add(backing);

    // Thick 120mm charcoal acoustic linen cushion
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(panelW - 0.02, panelH - 0.02, 0.125),
      mats.fabricMat
    );
    cushion.position.z = 0.082;
    panelHolder.add(cushion);

    // Crisp recessed center acoustic channel line
    const centerBar = new THREE.Mesh(
      new THREE.BoxGeometry(panelW - 0.08, 0.016, 0.015),
      mats.brassMat
    );
    centerBar.position.set(0, 0, 0.146);
    panelHolder.add(centerBar);

    absorberGroup.add(panelHolder);
  }
  absorberGroup.visible = false;

  // ---------------------------------------------------------------------------
  // 3) SUPERCHUNK CORNER BASS TRAP TOWERS + HELMHOLTZ LOUVER SLAT CORE
  // ---------------------------------------------------------------------------
  const bassTrapGroup = new THREE.Group();
  const towerH = isLowRearWall ? 0.86 : wallHeight - 0.08;
  const towerY = towerH * 0.5 + 0.02;

  // Two massive corner beveled superchunk bass trap columns on left & right ends of wall
  for (const sideSign of [-1, 1]) {
    const cornerX = sideSign * (wallWidth * 0.5 - 0.34);
    const tower = new THREE.Group();
    tower.position.set(cornerX, towerY, 0.24);
    tower.rotation.y = sideSign * -0.42;

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, towerH, 0.34),
      mats.fabricMat
    );
    tower.add(core);

    // Brass top & bottom architectural end-caps
    const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.035, 0.36), mats.brassMat);
    capTop.position.y = towerH * 0.5;
    tower.add(capTop);
    const capBot = capTop.clone();
    capBot.position.y = -towerH * 0.5;
    tower.add(capBot);

    // Vertical Nordic Oak acoustic Helmholtz phase-slat louvers across front face
    for (let s = -2; s <= 2; s++) {
      const louver = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, towerH - 0.08, 0.032),
        mats.oakMat
      );
      louver.position.set(s * 0.105, 0, 0.18);
      tower.add(louver);
    }

    bassTrapGroup.add(tower);
  }

  // Center low-frequency tuned Helmholtz membrane panel between the two corner traps
  const midW = Math.max(1.2, wallWidth - 1.9);
  const midH = isLowRearWall ? 0.64 : Math.min(1.85, usableHeight);
  const midCore = new THREE.Mesh(
    new THREE.BoxGeometry(midW, midH, 0.11),
    mats.fabricMat
  );
  midCore.position.set(0, centerY, 0.055);
  bassTrapGroup.add(midCore);

  const midBorder = new THREE.Mesh(
    new THREE.BoxGeometry(midW + 0.05, midH + 0.05, 0.04),
    mats.brassMat
  );
  midBorder.position.set(0, centerY, 0.02);
  bassTrapGroup.add(midBorder);

  const midSlats = Math.max(8, Math.floor(midW / 0.22));
  for (let i = 0; i < midSlats; i++) {
    const sx = -midW * 0.45 + (i / Math.max(1, midSlats - 1)) * (midW * 0.9);
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, midH - 0.08, 0.028),
      mats.oakMat
    );
    rib.position.set(sx, centerY, 0.12);
    bassTrapGroup.add(rib);
  }
  bassTrapGroup.visible = false;

  return {
    OAK_QRD_DIFFUSER: qrdGroup,
    BROADBAND_ABSORBER: absorberGroup,
    CORNER_BASS_TRAP: bassTrapGroup
  };
}

// =============================================================================
// MAIN INTERACTIVE 3D RAY-TRACED ACOUSTIC CHAMBER COMPONENT
// =============================================================================
export const AetherChamber3D: React.FC<AetherChamber3DProps> = ({
  chamberState,
  analysis,
  finishId,
  standId,
  lightingMood,
  theme,
  cameraView,
  interactionMode,
  showRays,
  showHeatmap,
  animationPaused = false,
  resetSignal = 0,
  onMoveSpeaker,
  onMoveListener,
  onClickWall,
  onHoverTargetChange,
  onFpsTelemetry,
  className = ''
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const propsRef = useRef({
    chamberState,
    analysis,
    finishId,
    standId,
    lightingMood,
    theme,
    cameraView,
    interactionMode,
    showRays,
    showHeatmap,
    animationPaused,
    resetSignal,
    onMoveSpeaker,
    onMoveListener,
    onClickWall,
    onHoverTargetChange,
    onFpsTelemetry
  });

  useEffect(() => {
    propsRef.current = {
      chamberState,
      analysis,
      finishId,
      standId,
      lightingMood,
      theme,
      cameraView,
      interactionMode,
      showRays,
      showHeatmap,
      animationPaused,
      resetSignal,
      onMoveSpeaker,
      onMoveListener,
      onClickWall,
      onHoverTargetChange,
      onFpsTelemetry
    };
  }, [
    chamberState,
    analysis,
    finishId,
    standId,
    lightingMood,
    theme,
    cameraView,
    interactionMode,
    showRays,
    showHeatmap,
    animationPaused,
    resetSignal,
    onMoveSpeaker,
    onMoveListener,
    onClickWall,
    onHoverTargetChange,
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
    renderer.toneMappingExposure = 1.38;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(container.clientWidth || 720, container.clientHeight || 580);
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();

    // High-contrast studio IBL
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 1.45;

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 720) / Math.max(1, container.clientHeight || 580),
      0.1,
      60
    );

    // Architectural Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xeef4ff, 0x262934, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.75);
    keyLight.position.set(3.4, 7.2, 4.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xaad0ff, 1.85);
    rimLight.position.set(-5.2, 5.4, -3.8);
    scene.add(rimLight);

    const frontWallWash = new THREE.PointLight(0xffdfb8, 2.6, 11);
    frontWallWash.position.set(0, 2.55, -2.35);
    scene.add(frontWallWash);

    const listenerAccentLight = new THREE.PointLight(0x38bdf8, 1.3, 10);
    listenerAccentLight.position.set(0, 2.4, 1.6);
    scene.add(listenerAccentLight);

    // Procedural Textures
    const darkConcreteTex = createConcreteWallTexture(false);
    const lightConcreteTex = createConcreteWallTexture(true);
    const oakTex = createNordicOakTexture();
    const fabricTex = createAcousticFabricTexture();
    const grilleTex = createSpeakerGrilleTexture();

    // Shared Architectural Materials
    const wallBaseMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2d3240'),
      map: darkConcreteTex,
      roughness: 0.78,
      metalness: 0.08,
      side: THREE.FrontSide
    });

    const rearGlassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#384152'),
      roughness: 0.18,
      metalness: 0.15,
      transparent: true,
      opacity: 0.24,
      depthWrite: false
    });

    const oakMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d9ae7c'),
      map: oakTex,
      roughness: 0.46,
      metalness: 0.06
    });

    const fabricMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2c313d'),
      map: fabricTex,
      roughness: 0.88,
      metalness: 0.04
    });

    const darkFrameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#14171f'),
      roughness: 0.38,
      metalness: 0.65
    });

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#d2b082'),
      metalness: 0.88,
      roughness: 0.24,
      clearcoat: 0.3
    });

    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#1e212a'),
      roughness: 0.48,
      metalness: 0.06,
      clearcoat: 0.18
    });

    // Dynamic Speaker PBR Materials (live synced to right-hand Bespoke Configurator!)
    const initialPbr = FINISH_OPTIONS[propsRef.current.finishId].pbr;
    const spkBodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPbr.bodyColor),
      metalness: initialPbr.metalness,
      roughness: initialPbr.roughness,
      clearcoat: initialPbr.clearcoat,
      clearcoatRoughness: initialPbr.clearcoatRoughness
    });
    const spkGrilleMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPbr.grilleColor),
      map: grilleTex,
      metalness: 0.72,
      roughness: 0.3
    });
    const spkAccentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialPbr.accentColor),
      emissive: new THREE.Color(initialPbr.accentColor),
      emissiveIntensity: 0.9,
      metalness: 0.4,
      roughness: 0.22
    });
    const spkCoreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPbr.coreColor),
      metalness: 0.74,
      roughness: 0.28
    });
    const berylliumMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ebd0ae'),
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 0.5
    });

    // =========================================================================
    // 1) ARCHITECTURAL ROOM PLINTH, FLOOR & DYNAMIC STANDING-WAVE HEATMAP
    // =========================================================================
    const { widthM: W, lengthM: L, heightM: H } = CHAMBER_DIMENSIONS;
    const halfW = W / 2;
    const halfL = L / 2;

    // Outer architectural stone plinth frame
    const plinthMesh = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.32, 0.16, L + 0.32),
      darkFrameMat
    );
    plinthMesh.position.y = -0.085;
    scene.add(plinthMesh);

    const floorSlabMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#191d26'),
      roughness: 0.62,
      metalness: 0.18
    });
    const floorSlab = new THREE.Mesh(new THREE.PlaneGeometry(W, L), floorSlabMat);
    floorSlab.rotation.x = -Math.PI / 2;
    floorSlab.position.y = 0.001;
    scene.add(floorSlab);

    // Subtle brass architectural floor perimeter inlay
    const floorPerimeterEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(W, 0.01, L)),
      new THREE.LineBasicMaterial({ color: '#c8a97e', transparent: true, opacity: 0.45 })
    );
    floorPerimeterEdges.position.y = 0.006;
    scene.add(floorPerimeterEdges);

    // Dynamic Standing-Wave Pressure Heatmap Floor CanvasTexture
    const heatmapCanvas = document.createElement('canvas');
    heatmapCanvas.width = 256;
    heatmapCanvas.height = 320;
    paintStandingWaveFloorCanvas(heatmapCanvas, propsRef.current.chamberState, 0, 0, false);
    const heatmapTex = new THREE.CanvasTexture(heatmapCanvas);
    heatmapTex.colorSpace = THREE.SRGBColorSpace;

    const heatmapMat = new THREE.MeshBasicMaterial({
      map: heatmapTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });
    const heatmapPlane = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.04, L - 0.04), heatmapMat);
    heatmapPlane.rotation.x = -Math.PI / 2;
    heatmapPlane.position.y = 0.008;
    scene.add(heatmapPlane);

    // =========================================================================
    // 2) FOUR INTERACTIVE ARCHITECTURAL WALLS + 3D ACOUSTIC TREATMENT ASSEMBLIES
    // =========================================================================
    interface WallAssembly {
      id: TreatableWallId;
      root: THREE.Group;
      hitMesh: THREE.Mesh;
      highlightMat: THREE.LineBasicMaterial;
      treatments: Record<Exclude<AcousticTreatmentId, 'BARE_CONCRETE'>, THREE.Group>;
    }

    const wallConfigs: Array<{
      id: TreatableWallId;
      width: number;
      pos: [number, number, number];
      rotY: number;
      isLowRear: boolean;
    }> = [
      { id: 'front', width: W, pos: [0, 0, -halfL], rotY: 0, isLowRear: false },
      { id: 'left', width: L, pos: [-halfW, 0, 0], rotY: Math.PI / 2, isLowRear: false },
      { id: 'right', width: L, pos: [halfW, 0, 0], rotY: -Math.PI / 2, isLowRear: false },
      { id: 'rear', width: W, pos: [0, 0, halfL], rotY: Math.PI, isLowRear: true }
    ];

    const wallAssemblies: Record<TreatableWallId, WallAssembly> = {} as Record<
      TreatableWallId,
      WallAssembly
    >;
    const wallHitMeshes: THREE.Mesh[] = [];

    for (const cfg of wallConfigs) {
      const wallRoot = new THREE.Group();
      wallRoot.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      wallRoot.rotation.y = cfg.rotY;
      scene.add(wallRoot);

      const wallH = cfg.isLowRear ? 0.92 : H;

      // Solid architectural concrete backing slab
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.width, wallH, 0.1),
        wallBaseMat
      );
      slab.position.set(0, wallH * 0.5, -0.055);
      wallRoot.add(slab);

      // Top architectural brass shadow coping rail
      const coping = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.width + 0.04, 0.032, 0.13),
        brassMat
      );
      coping.position.set(0, wallH + 0.014, -0.05);
      wallRoot.add(coping);

      // Warm recessed architectural cove LED strip along full-height walls
      if (!cfg.isLowRear) {
        const coveGlow = new THREE.Mesh(
          new THREE.BoxGeometry(cfg.width - 0.16, 0.022, 0.022),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color('#ffe5be'),
            transparent: true,
            opacity: 0.72
          })
        );
        coveGlow.position.set(0, wallH - 0.06, 0.015);
        wallRoot.add(coveGlow);
      } else {
        // Sleek smoked-glass upper studio balustrade on Rear wall so overview camera sees cleanly inside
        const glassPane = new THREE.Mesh(
          new THREE.BoxGeometry(cfg.width - 0.06, H - wallH - 0.1, 0.02),
          rearGlassMat
        );
        glassPane.position.set(0, wallH + (H - wallH) * 0.5, -0.04);
        wallRoot.add(glassPane);
      }

      // Hover highlight outline frame (illuminates cyan/brass in TREAT WALLS mode!)
      const highlightMat = new THREE.LineBasicMaterial({
        color: new THREE.Color('#38bdf8'),
        transparent: true,
        opacity: 0
      });
      const highlightFrame = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(cfg.width - 0.04, wallH - 0.04, 0.08)),
        highlightMat
      );
      highlightFrame.position.set(0, wallH * 0.5, 0.03);
      wallRoot.add(highlightFrame);

      // Invisible clickable hit plane facing inward (+Z local)
      const hitMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(cfg.width, wallH),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      hitMesh.position.set(0, wallH * 0.5, 0.09);
      hitMesh.userData = { wallId: cfg.id };
      wallRoot.add(hitMesh);
      wallHitMeshes.push(hitMesh);

      // Physical 3D Acoustic Treatment Assemblies (QRD Oak / Broadband Absorber / Corner Bass Trap)
      const treatments = buildWallTreatmentGroups(cfg.width, H, cfg.isLowRear, {
        oakMat,
        darkFrameMat,
        fabricMat,
        brassMat
      });
      wallRoot.add(treatments.OAK_QRD_DIFFUSER);
      wallRoot.add(treatments.BROADBAND_ABSORBER);
      wallRoot.add(treatments.CORNER_BASS_TRAP);

      wallAssemblies[cfg.id] = {
        id: cfg.id,
        root: wallRoot,
        hitMesh,
        highlightMat,
        treatments
      };
    }

    // Subtle ceiling architectural acoustic wireframe beams so ceiling reflections visually bounce off real structure
    const ceilingOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(W, 0.01, L)),
      new THREE.LineBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.16 })
    );
    ceilingOutline.position.y = H;
    scene.add(ceilingOutline);

    // =========================================================================
    // 3) TWIN SCULPTED AETHER ONE SPEAKERS & LISTENER LOUNGE CHAIR
    // =========================================================================
    const leftSpkRig = buildSculptedAetherSpeaker('left', {
      bodyMat: spkBodyMat,
      grilleMat: spkGrilleMat,
      accentMat: spkAccentMat,
      coreMat: spkCoreMat,
      berylliumMat
    });
    const rightSpkRig = buildSculptedAetherSpeaker('right', {
      bodyMat: spkBodyMat,
      grilleMat: spkGrilleMat,
      accentMat: spkAccentMat,
      coreMat: spkCoreMat,
      berylliumMat
    });
    scene.add(leftSpkRig.root);
    scene.add(rightSpkRig.root);

    const chairRig = buildArchitecturalListenerChair(oakMat, leatherMat, berylliumMat);
    scene.add(chairRig.root);

    const draggableHitMeshes: THREE.Mesh[] = [
      leftSpkRig.hitMesh,
      rightSpkRig.hitMesh,
      chairRig.hitMesh
    ];

    // Floor Stereo Triangle Guide Line (L <-> R <-> Listener)
    const triangleLineGeo = new THREE.BufferGeometry();
    const triangleLineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#10b981'),
      transparent: true,
      opacity: 0.45
    });
    const triangleLine = new THREE.LineLoop(triangleLineGeo, triangleLineMat);
    scene.add(triangleLine);

    // =========================================================================
    // 4) DYNAMIC 3D RAY-TRACED SOUND BEAMS, BOUNCE RINGS & ANIMATED PULSE BEADS
    // =========================================================================
    const rayRoot = new THREE.Group();
    scene.add(rayRoot);

    const sharedUnitCylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    const sharedBounceRingGeo = new THREE.RingGeometry(0.055, 0.095, 28);
    const sharedBounceCoreGeo = new THREE.CircleGeometry(0.032, 18);
    const sharedPulseGeo = new THREE.SphereGeometry(1, 12, 10);

    interface AnimatedPulseTrack {
      points: THREE.Vector3[];
      cumLengths: number[];
      totalLength: number;
      order: 0 | 1 | 2;
      intensity: number;
      beads: THREE.Mesh[];
      phaseOffsets: number[];
    }
    interface BounceRingTrack {
      mesh: THREE.Mesh;
      baseScale: number;
      phaseOffset: number;
    }

    let pulseTracks: AnimatedPulseTrack[] = [];
    let bounceRings: BounceRingTrack[] = [];
    let lastRaySignature = '';

    const upVec = new THREE.Vector3(0, 1, 0);
    const zAxis = new THREE.Vector3(0, 0, 1);

    const clearRayRoot = () => {
      const disposedMats = new Set<THREE.Material>();
      while (rayRoot.children.length > 0) {
        const child = rayRoot.children[0];
        rayRoot.remove(child);
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            if (!disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        }
      }
      pulseTracks = [];
      bounceRings = [];
    };

    const rebuildAcousticRays = (currentAnalysis: ChamberAcousticAnalysis) => {
      clearRayRoot();

      for (let rIdx = 0; rIdx < currentAnalysis.rays.length; rIdx++) {
        const ray = currentAnalysis.rays[rIdx];
        const pts = ray.points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
        if (pts.length < 2) continue;

        const color = new THREE.Color(ray.colorHex);
        // Order 0 (Direct) is crisp bold emerald; Order 1 & 2 scale dynamically with reflected energy!
        const coreRadius =
          ray.order === 0
            ? 0.014
            : ray.order === 1
              ? 0.0045 + ray.intensity * 0.0085
              : 0.003 + ray.intensity * 0.007;
        const coreOpacity =
          ray.order === 0
            ? 0.96
            : ray.order === 1
              ? clampVal(0.16 + ray.intensity * 0.78, 0.12, 0.9)
              : clampVal(0.1 + ray.intensity * 0.72, 0.08, 0.8);

        const coreMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: coreOpacity,
          depthWrite: false
        });
        const haloMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: coreOpacity * 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });

        const cumLengths: number[] = [0];
        let totalLen = 0;

        for (let s = 0; s < pts.length - 1; s++) {
          const a = pts[s];
          const b = pts[s + 1];
          const segVec = new THREE.Vector3().subVectors(b, a);
          const segLen = segVec.length();
          if (segLen < 1e-4) continue;
          totalLen += segLen;
          cumLengths.push(totalLen);

          const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
          const quat = new THREE.Quaternion().setFromUnitVectors(
            upVec,
            segVec.clone().normalize()
          );

          const coreCyl = new THREE.Mesh(sharedUnitCylinderGeo, coreMat);
          coreCyl.position.copy(mid);
          coreCyl.quaternion.copy(quat);
          coreCyl.scale.set(coreRadius, segLen, coreRadius);
          rayRoot.add(coreCyl);

          const haloCyl = new THREE.Mesh(sharedUnitCylinderGeo, haloMat);
          haloCyl.position.copy(mid);
          haloCyl.quaternion.copy(quat);
          haloCyl.scale.set(coreRadius * 2.55, segLen, coreRadius * 2.55);
          rayRoot.add(haloCyl);
        }

        // Wall Bounce Impact Rings flush against exact reflection plane
        for (let bIdx = 0; bIdx < ray.bounceNormals.length; bIdx++) {
          const hitPt = pts[bIdx + 1];
          const n = ray.bounceNormals[bIdx];
          const normVec = new THREE.Vector3(n.x, n.y, n.z).normalize();
          const quat = new THREE.Quaternion().setFromUnitVectors(zAxis, normVec);
          const offsetPos = hitPt.clone().addScaledVector(normVec, 0.022);

          const ringMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: clampVal(0.2 + ray.intensity * 0.78, 0.14, 0.92),
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const ringMesh = new THREE.Mesh(sharedBounceRingGeo, ringMat);
          ringMesh.position.copy(offsetPos);
          ringMesh.quaternion.copy(quat);
          const baseScale = 0.65 + ray.intensity * 0.9;
          ringMesh.scale.setScalar(baseScale);
          rayRoot.add(ringMesh);
          bounceRings.push({
            mesh: ringMesh,
            baseScale,
            phaseOffset: rIdx * 0.45 + bIdx * 1.1
          });

          const dotMesh = new THREE.Mesh(
            sharedBounceCoreGeo,
            new THREE.MeshBasicMaterial({
              color: new THREE.Color('#ffffff'),
              transparent: true,
              opacity: clampVal(0.25 + ray.intensity * 0.75, 0.18, 0.95),
              side: THREE.DoubleSide,
              depthWrite: false
            })
          );
          dotMesh.position.copy(offsetPos);
          dotMesh.quaternion.copy(quat);
          dotMesh.scale.setScalar(0.7 + ray.intensity * 0.5);
          rayRoot.add(dotMesh);
        }

        // Animated Acoustic Pulse Beads racing along this ray (refined radius so Listener POV stays crisp!)
        const beadCount = ray.order === 0 ? 3 : ray.order === 1 ? 2 : 1;
        const beads: THREE.Mesh[] = [];
        const phaseOffsets: number[] = [];
        const beadRadius =
          ray.order === 0 ? 0.032 : 0.018 + ray.intensity * 0.016;

        for (let k = 0; k < beadCount; k++) {
          const beadMat = new THREE.MeshBasicMaterial({
            color: ray.order === 0 ? new THREE.Color('#a7f3d0') : color,
            transparent: true,
            opacity: clampVal(0.32 + ray.intensity * 0.68, 0.25, 1.0),
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const bead = new THREE.Mesh(sharedPulseGeo, beadMat);
          bead.scale.setScalar(beadRadius);
          bead.position.copy(pts[0]);
          rayRoot.add(bead);
          beads.push(bead);
          phaseOffsets.push((k / beadCount + (rIdx * 0.13) % 1) % 1);
        }

        pulseTracks.push({
          points: pts,
          cumLengths,
          totalLength: Math.max(0.01, totalLen),
          order: ray.order,
          intensity: ray.intensity,
          beads,
          phaseOffsets
        });
      }
    };

    // =========================================================================
    // 5) CAMERA STATE, DIRECT 3D RAYCASTING (MOVE SPEAKERS/CHAIR & CLICK WALLS)
    // =========================================================================
    const camState = {
      pos: new THREE.Vector3(2.2, 4.95, 6.45),
      lookAt: new THREE.Vector3(0, 0.58, -0.22),
      targetPos: new THREE.Vector3(2.2, 4.95, 6.45),
      targetLookAt: new THREE.Vector3(0, 0.58, -0.22),
      orbitTheta: 0.35,
      orbitPhi: 0.91,
      orbitRadius: 8.2,
      userOrbited: false,
      lastView: propsRef.current.cameraView as ChamberCameraViewId
    };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const floorDragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const dragIntersectPt = new THREE.Vector3();

    let activeDragTarget: 'left' | 'right' | 'listener' | 'orbit' | null = null;
    let hoveredWallId: TreatableWallId | null = null;
    let hoveredDragId: 'left' | 'right' | 'listener' | null = null;
    let downX = 0;
    let downY = 0;
    let lastPtrX = 0;
    let lastPtrY = 0;

    const updateNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const reportHover = (label: string | null) => {
      propsRef.current.onHoverTargetChange?.(label);
    };

    const onPointerDown = (e: PointerEvent) => {
      updateNdc(e);
      downX = e.clientX;
      downY = e.clientY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;

      raycaster.setFromCamera(pointerNdc, camera);
      const mode = propsRef.current.interactionMode;

      if (mode === 'move') {
        const hits = raycaster.intersectObjects(draggableHitMeshes, false);
        if (hits.length > 0) {
          const target = hits[0].object.userData.dragTarget as 'left' | 'right' | 'listener';
          activeDragTarget = target;
          renderer.domElement.style.cursor = 'grabbing';
          renderer.domElement.setPointerCapture(e.pointerId);
          return;
        }
      }

      // Orbit fallback on empty space or drag in treat mode
      activeDragTarget = 'orbit';
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);

      if (activeDragTarget === 'left' || activeDragTarget === 'right' || activeDragTarget === 'listener') {
        if (raycaster.ray.intersectPlane(floorDragPlane, dragIntersectPt)) {
          if (activeDragTarget === 'listener') {
            const clamped = clampListenerPosition({
              x: dragIntersectPt.x,
              y: 1.08,
              z: dragIntersectPt.z
            });
            propsRef.current.onMoveListener(clamped);
          } else {
            const clamped = clampSpeakerPosition(
              { x: dragIntersectPt.x, y: TWEETER_HEIGHT_M, z: dragIntersectPt.z },
              activeDragTarget
            );
            propsRef.current.onMoveSpeaker(activeDragTarget, clamped);
          }
        }
        return;
      }

      if (activeDragTarget === 'orbit') {
        const dx = e.clientX - lastPtrX;
        const dy = e.clientY - lastPtrY;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 4) {
          camState.userOrbited = true;
          camState.orbitTheta -= dx * 0.0075;
          camState.orbitPhi = clampVal(camState.orbitPhi - dy * 0.0055, 0.25, 1.38);
        }
        return;
      }

      // Hover feedback
      const mode = propsRef.current.interactionMode;
      if (mode === 'treat') {
        hoveredDragId = null;
        const wallHits = raycaster.intersectObjects(wallHitMeshes, false);
        if (wallHits.length > 0) {
          const wId = wallHits[0].object.userData.wallId as TreatableWallId;
          hoveredWallId = wId;
          renderer.domElement.style.cursor = 'pointer';
          reportHover(`wall:${wId}`);
        } else {
          hoveredWallId = null;
          renderer.domElement.style.cursor = 'grab';
          reportHover(null);
        }
      } else {
        hoveredWallId = null;
        const objHits = raycaster.intersectObjects(draggableHitMeshes, false);
        if (objHits.length > 0) {
          const target = objHits[0].object.userData.dragTarget as 'left' | 'right' | 'listener';
          hoveredDragId = target;
          renderer.domElement.style.cursor = 'grab';
          reportHover(`drag:${target}`);
        } else {
          hoveredDragId = null;
          renderer.domElement.style.cursor = 'move';
          reportHover(null);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const movedDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const wasTreatClick =
        propsRef.current.interactionMode === 'treat' && movedDist < 8;

      if (wasTreatClick) {
        updateNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        const wallHits = raycaster.intersectObjects(wallHitMeshes, false);
        if (wallHits.length > 0) {
          const wId = wallHits[0].object.userData.wallId as TreatableWallId;
          propsRef.current.onClickWall(wId);
        }
      }

      activeDragTarget = null;
      renderer.domElement.style.cursor =
        propsRef.current.interactionMode === 'treat' ? 'pointer' : 'grab';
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
        const w = Math.max(120, entry.contentRect.width);
        const h = Math.max(120, entry.contentRect.height);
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
    let lastHeatmapPaintMs = 0;
    let pulseClock = 0;
    let smoothBass = 0;
    let lastResetSignal = propsRef.current.resetSignal;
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

    // =========================================================================
    // 6) 60FPS REAL-TIME ANIMATION LOOP (Wavefront Pulses + Heatmap + PBR Lerp)
    // =========================================================================
    const sharedAudio = getSharedAudioEngine();
    const tmpColor = new THREE.Color();
    const tmpPos = new THREE.Vector3();

    const animate = (nowMs: number) => {
      rafId = 0;
      if (isDisposed || !shouldRunRafLoop({ isVisible, isDocumentHidden: document.hidden })) {
        fpsSampler.reset();
        propsRef.current.onFpsTelemetry?.({ fps: 0, frameMs: 0, paused: true });
        return;
      }

      const dt = clampFrameDelta(nowMs, lastTimestamp, 0.05);
      lastTimestamp = nowMs;
      const p = propsRef.current;
      const st = p.chamberState;
      const an = p.analysis;

      if (p.animationPaused) {
        if (!lastPausedReported) {
          lastPausedReported = true;
          fpsSampler.reset();
          p.onFpsTelemetry?.({ fps: 0, frameMs: 0, paused: true });
        }
      } else {
        if (lastPausedReported) {
          lastPausedReported = false;
          fpsSampler.reset();
        }
        const sample = fpsSampler.record(nowMs);
        if (sample) {
          p.onFpsTelemetry?.(sample);
        }
      }

      const animDt = p.animationPaused ? 0 : reducedMotion ? dt * 0.25 : dt;
      elapsed += animDt;

      // Sync Web Audio FFT bass drive for reactive floor standing waves & tweeter excursion
      const band = sharedAudio.getBandTelemetry();
      smoothBass += ((band.active ? band.bassEnergy : 0) - smoothBass) * frameDamping(14, dt);

      // Lighting mood & theme adaptation
      const isDaylight = p.lightingMood === 'daylight';
      const isBlueprint = p.lightingMood === 'blueprint';
      const isAmber = p.lightingMood === 'amber';
      const envLerp = frameDamping(7.5, dt);

      renderer.toneMappingExposure = isDaylight ? 1.48 : isAmber ? 1.36 : 1.4;
      wallBaseMat.map = isDaylight ? lightConcreteTex : darkConcreteTex;
      wallBaseMat.color.lerp(
        tmpColor.set(
          isDaylight
            ? '#d9d3c8'
            : isBlueprint
              ? '#112540'
              : isAmber
                ? '#2d2320'
                : '#2c313e'
        ),
        envLerp
      );
      floorSlabMat.color.lerp(
        tmpColor.set(isDaylight ? '#cbc5b8' : isBlueprint ? '#0b1b30' : '#181c25'),
        envLerp
      );
      frontWallWash.color.set(
        isBlueprint ? '#38bdf8' : isAmber ? '#ffab5e' : isDaylight ? '#ffffff' : '#ffe2be'
      );

      // Sync Speaker PBR finishes & stand type live with Bespoke Configurator!
      const pbr = FINISH_OPTIONS[p.finishId].pbr;
      const matLerp = 1 - Math.exp(-8 * dt);
      spkBodyMat.color.lerp(tmpColor.set(pbr.bodyColor), matLerp);
      spkBodyMat.metalness += (pbr.metalness - spkBodyMat.metalness) * matLerp;
      spkBodyMat.roughness += (pbr.roughness - spkBodyMat.roughness) * matLerp;
      spkGrilleMat.color.lerp(tmpColor.set(pbr.grilleColor), matLerp);
      spkAccentMat.color.lerp(
        tmpColor.set(isBlueprint ? '#38bdf8' : pbr.accentColor),
        matLerp
      );
      spkAccentMat.emissive.lerp(
        tmpColor.set(isBlueprint ? '#38bdf8' : pbr.accentColor),
        matLerp
      );
      spkCoreMat.color.lerp(tmpColor.set(pbr.coreColor), matLerp);

      const isPedestal = p.standId === 'pedestal';
      leftSpkRig.pedestalGroup.visible = isPedestal;
      leftSpkRig.isolatorGroup.visible = !isPedestal;
      rightSpkRig.pedestalGroup.visible = isPedestal;
      rightSpkRig.isolatorGroup.visible = !isPedestal;

      // Update Left & Right Speaker positions + auto toe-in toward Listener Chair!
      const posDamp = 1 - Math.exp(-16 * dt);
      leftSpkRig.root.position.x += (st.leftSpeaker.x - leftSpkRig.root.position.x) * posDamp;
      leftSpkRig.root.position.z += (st.leftSpeaker.z - leftSpkRig.root.position.z) * posDamp;
      rightSpkRig.root.position.x += (st.rightSpeaker.x - rightSpkRig.root.position.x) * posDamp;
      rightSpkRig.root.position.z += (st.rightSpeaker.z - rightSpkRig.root.position.z) * posDamp;
      chairRig.root.position.x += (st.listener.x - chairRig.root.position.x) * posDamp;
      chairRig.root.position.z += (st.listener.z - chairRig.root.position.z) * posDamp;

      // Aim both speakers toward listener chair & aim chair toward speaker midpoint
      leftSpkRig.root.rotation.y = Math.atan2(
        st.listener.x - st.leftSpeaker.x,
        st.listener.z - st.leftSpeaker.z
      );
      rightSpkRig.root.rotation.y = Math.atan2(
        st.listener.x - st.rightSpeaker.x,
        st.listener.z - st.rightSpeaker.z
      );
      const midX = (st.leftSpeaker.x + st.rightSpeaker.x) * 0.5;
      const midZ = (st.leftSpeaker.z + st.rightSpeaker.z) * 0.5;
      chairRig.root.rotation.y = Math.atan2(
        st.listener.x - midX,
        st.listener.z - midZ
      );

      // Speaker excursion & selection ring pulse
      const driveScale = 1 + smoothBass * 0.16 + Math.sin(elapsed * 3.2) * 0.03;
      leftSpkRig.excursionRing.scale.setScalar(driveScale);
      rightSpkRig.excursionRing.scale.setScalar(driveScale);
      leftSpkRig.crown.rotation.y = elapsed * 0.35;
      rightSpkRig.crown.rotation.y = -elapsed * 0.35;

      leftSpkRig.ringMat.color.set(
        hoveredDragId === 'left' || activeDragTarget === 'left' ? '#38bdf8' : '#10b981'
      );
      leftSpkRig.ringMat.opacity =
        hoveredDragId === 'left' || activeDragTarget === 'left' ? 0.95 : 0.52;
      rightSpkRig.ringMat.color.set(
        hoveredDragId === 'right' || activeDragTarget === 'right' ? '#38bdf8' : '#10b981'
      );
      rightSpkRig.ringMat.opacity =
        hoveredDragId === 'right' || activeDragTarget === 'right' ? 0.95 : 0.52;

      // Listener Chair Sweet-Spot Halo (Emerald when Cardas-aligned, Amber when off-axis!)
      const alignedColor = an.isCardasAligned ? '#10b981' : '#f59e0b';
      chairRig.sweetSpotRingMat.color.set(
        hoveredDragId === 'listener' || activeDragTarget === 'listener' ? '#38bdf8' : alignedColor
      );
      chairRig.sweetSpotOuterMat.color.set(alignedColor);
      chairRig.earNodeMat.color.set(alignedColor);
      chairRig.sweetSpotRingMat.opacity =
        0.65 + 0.25 * Math.sin(elapsed * (an.isCardasAligned ? 2.4 : 4.2));

      // Update Stereo Triangle laser floor guide
      const triPts = new Float32Array([
        leftSpkRig.root.position.x,
        0.02,
        leftSpkRig.root.position.z,
        rightSpkRig.root.position.x,
        0.02,
        rightSpkRig.root.position.z,
        chairRig.root.position.x,
        0.02,
        chairRig.root.position.z
      ]);
      triangleLineGeo.setAttribute('position', new THREE.BufferAttribute(triPts, 3));
      triangleLineMat.color.set(an.isCardasAligned ? '#10b981' : '#f59e0b');
      triangleLineMat.opacity = an.isCardasAligned ? 0.56 : 0.36;

      // Sync Physical 3D Wall Acoustic Treatments & Hover Outlines
      for (const wallId of ['front', 'left', 'right', 'rear'] as TreatableWallId[]) {
        const asm = wallAssemblies[wallId];
        const activeTreat = st.walls[wallId];
        for (const tId of ['OAK_QRD_DIFFUSER', 'BROADBAND_ABSORBER', 'CORNER_BASS_TRAP'] as const) {
          const grp = asm.treatments[tId];
          const shouldShow = activeTreat === tId;
          grp.visible = shouldShow;
          if (shouldShow) {
            grp.scale.z += (1 - grp.scale.z) * (1 - Math.exp(-12 * dt));
          } else {
            grp.scale.z = 0.08;
          }
        }

        const isHovered = p.interactionMode === 'treat' && hoveredWallId === wallId;
        const targetOutlineOpacity = isHovered
          ? 0.95
          : p.interactionMode === 'treat'
            ? 0.28
            : 0;
        asm.highlightMat.opacity += (targetOutlineOpacity - asm.highlightMat.opacity) * frameDamping(11, dt);
        asm.highlightMat.color.set(isHovered ? '#38bdf8' : '#c8a97e');
      }

      // Rebuild 3D Sound Rays whenever speakers, listener, or wall treatments mutate
      const raySig = [
        st.leftSpeaker.x,
        st.leftSpeaker.z,
        st.rightSpeaker.x,
        st.rightSpeaker.z,
        st.listener.x,
        st.listener.z,
        st.walls.front,
        st.walls.left,
        st.walls.right,
        st.walls.rear
      ].join('|');
      if (raySig !== lastRaySignature) {
        lastRaySignature = raySig;
        rebuildAcousticRays(an);
      }
      rayRoot.visible = p.showRays;

      // Animate glowing wavefront pulse beads along every traced ray
      if (p.showRays) {
        pulseClock += animDt * (0.48 + smoothBass * 0.72);
        for (const track of pulseTracks) {
          const speedScale = track.order === 0 ? 1.15 : track.order === 1 ? 0.88 : 0.72;
          for (let k = 0; k < track.beads.length; k++) {
            const u = (pulseClock * speedScale + track.phaseOffsets[k]) % 1;
            const targetDist = u * track.totalLength;
            // Find polyline segment containing targetDist
            let segIdx = 0;
            while (
              segIdx < track.cumLengths.length - 2 &&
              track.cumLengths[segIdx + 1] < targetDist
            ) {
              segIdx++;
            }
            const segStart = track.cumLengths[segIdx];
            const segEnd = track.cumLengths[segIdx + 1];
            const localT = clampVal((targetDist - segStart) / Math.max(1e-4, segEnd - segStart), 0, 1);
            tmpPos.lerpVectors(track.points[segIdx], track.points[segIdx + 1], localT);
            track.beads[k].position.copy(tmpPos);
          }
        }
        for (const br of bounceRings) {
          const pulse = 1 + (reducedMotion ? 0.05 : 0.24) * Math.sin(elapsed * 4.5 + br.phaseOffset);
          br.mesh.scale.setScalar(br.baseScale * pulse);
        }
      }

      // Update Standing-Wave Floor Pressure Heatmap CanvasTexture (~15fps smooth breathing, ultra-lean GPU uploads)
      heatmapPlane.visible = p.showHeatmap;
      if (p.showHeatmap && nowMs - lastHeatmapPaintMs > 68) {
        lastHeatmapPaintMs = nowMs;
        paintStandingWaveFloorCanvas(
          heatmapCanvas,
          st,
          elapsed * (1.8 + smoothBass * 2.2),
          smoothBass,
          isDaylight
        );
        heatmapTex.needsUpdate = true;
      }

      // Camera View Presets & Smooth Damping
      const resetTriggered = p.resetSignal !== lastResetSignal;
      if (resetTriggered) {
        lastResetSignal = p.resetSignal;
      }
      if (camState.lastView !== p.cameraView || resetTriggered) {
        camState.lastView = p.cameraView;
        camState.userOrbited = false;
        if (p.cameraView === 'overview') {
          camState.orbitTheta = 0.35;
          camState.orbitPhi = 0.91;
          camState.orbitRadius = 8.2;
        } else if (p.cameraView === 'top') {
          camState.orbitTheta = 0.001;
          camState.orbitPhi = 0.14;
          camState.orbitRadius = 9.2;
        }
      }

      const portraitPullback = camera.aspect < 0.85 ? 1.28 : 1.0;

      if (p.cameraView === 'listener' && !camState.userOrbited) {
        // Cinematic Audiophile Listener POV right over the sculpted lounge chair looking down the glowing rays & wave floor toward both speakers!
        camState.targetPos.set(
          st.listener.x,
          1.76,
          Math.min(halfL - 0.12, st.listener.z + 1.52)
        );
        camState.targetLookAt.set(
          (st.leftSpeaker.x + st.rightSpeaker.x) * 0.5,
          0.76,
          (st.leftSpeaker.z + st.rightSpeaker.z) * 0.5 - 0.55
        );
      } else {
        const focusY = p.cameraView === 'top' ? 0.0 : 0.58;
        const focusZ = p.cameraView === 'top' ? 0.0 : -0.22;
        const r = camState.orbitRadius * portraitPullback;
        // Subtle gallery breathing sway in overview mode when idle (calmed under reduced-motion or pause)
        const idleTheta =
          !camState.userOrbited && p.cameraView === 'overview' && !reducedMotion && !p.animationPaused
            ? camState.orbitTheta + Math.sin(elapsed * 0.28) * 0.08
            : camState.orbitTheta;
        camState.targetPos.set(
          r * Math.sin(camState.orbitPhi) * Math.sin(idleTheta),
          focusY + r * Math.cos(camState.orbitPhi),
          focusZ + r * Math.sin(camState.orbitPhi) * Math.cos(idleTheta)
        );
        camState.targetLookAt.set(0, focusY, focusZ);
      }

      const camDamp = frameDamping(7.2, dt);
      camState.pos.lerp(camState.targetPos, camDamp);
      camState.lookAt.lerp(camState.targetLookAt, camDamp);
      camera.position.copy(camState.pos);
      camera.lookAt(camState.lookAt);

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
        propsRef.current.onFpsTelemetry?.({ fps: 0, frameMs: 0, paused: true });
      }
    };

    const onVisibilityChange = () => {
      scheduleOrPause();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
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

      clearRayRoot();
      sharedUnitCylinderGeo.dispose();
      sharedBounceRingGeo.dispose();
      sharedBounceCoreGeo.dispose();
      sharedPulseGeo.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.LineLoop) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      darkConcreteTex.dispose();
      lightConcreteTex.dispose();
      oakTex.dispose();
      fabricTex.dispose();
      grilleTex.dispose();
      heatmapTex.dispose();
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center ${className}`}
      >
        <div className="font-mono-tech text-xs tracking-[0.2em] text-[var(--accent-vermilion)] uppercase">
          3D RAY-TRACED CHAMBER — WEBGL FALLBACK
        </div>
        <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
          RT60 {analysis.rt60Sec.toFixed(2)}s · C80 {analysis.clarityC80Db} dB · Phase {analysis.phaseCoherencePct}%
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`h-full w-full touch-none select-none ${className}`}
      aria-label="Interactive 3D Ray-Traced Acoustic Listening Chamber"
    />
  );
};

export default AetherChamber3D;
