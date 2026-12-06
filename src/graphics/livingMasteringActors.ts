import * as THREE from 'three';
import type { Vec3 } from '../engines/acousticRayTracerEngine';
import {
  clampAnimationDt,
  getActivityPhaseSpec,
  type AcousticsActivityPhaseId
} from '../engines/acousticsActivityDirector';
import { DisposableRegistry, type PbrStack } from './sanctuaryPbrAndPmrem';

export interface LivingMasteringUpdateInput {
  readonly elapsedSec: number;
  readonly rawDtSec: number;
  readonly phaseId: AcousticsActivityPhaseId;
  readonly leftSpeaker: Vec3;
  readonly rightSpeaker: Vec3;
  readonly listener: Vec3;
  readonly audioDrive: number;
  readonly daylightFactor: number;
  readonly cutawayFactor: number;
}

export interface LivingMasteringActorsRig {
  readonly root: THREE.Group;
  readonly masteringStationGroup: THREE.Group;
  readonly tripodMicGroup: THREE.Group;
  readonly inspectTargets: readonly THREE.Object3D[];
  update(input: LivingMasteringUpdateInput): void;
}

interface WavefrontRingSlot {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicMaterial;
  readonly speakerSide: 'left' | 'right';
  readonly phaseOffset: number;
}

interface QrdCalibrationBeamSlot {
  readonly curve: THREE.CatmullRomCurve3;
  readonly tubeMesh: THREE.Mesh;
  readonly tubeMat: THREE.MeshBasicMaterial;
  readonly pulseMesh: THREE.Mesh;
  readonly pulseMat: THREE.MeshBasicMaterial;
  readonly bounceRing: THREE.Mesh;
  readonly bounceRingMat: THREE.MeshBasicMaterial;
  readonly phaseOffset: number;
}

function paintConsoleMeterCanvas(
  canvas: HTMLCanvasElement,
  accentHex: string,
  secondaryHex: string,
  phaseCode: string,
  vuL: number,
  vuR: number,
  t: number
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#0d1016';
  ctx.fillRect(0, 0, w, h);

  // Subtle recessed border
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Left half: 14-band live RTA spectrum analyzer
  const bars = 14;
  const barAreaW = w * 0.56;
  const barStep = barAreaW / bars;
  for (let i = 0; i < bars; i++) {
    const wave =
      0.34 +
      0.32 * Math.sin(t * 3.1 + i * 0.52) +
      0.22 * Math.cos(t * 2.0 - i * 0.34);
    const level = Math.max(0.14, Math.min(0.94, wave));
    const bh = level * (h - 28);
    const bx = 10 + i * barStep;
    const by = h - 10 - bh;
    ctx.fillStyle = i % 3 === 0 ? secondaryHex : accentHex;
    ctx.fillRect(bx, by, Math.max(3, barStep - 4), bh);
  }

  // Right half: Stereo L/R VU meters & phase tag
  const rightX = w * 0.62;
  const meterW = w - rightX - 12;

  ctx.fillStyle = 'rgba(244,239,230,0.85)';
  ctx.font = '700 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(phaseCode, rightX, 20);

  const drawMeter = (label: string, val: number, y: number): void => {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 10px monospace';
    ctx.fillText(label, rightX, y + 10);

    const trackX = rightX + 16;
    const trackW = meterW - 16;
    ctx.fillStyle = '#1b202b';
    ctx.fillRect(trackX, y, trackW, 12);
    ctx.fillStyle = accentHex;
    ctx.fillRect(trackX, y, Math.max(4, trackW * val), 12);
  };

  drawMeter('L', vuL, 32);
  drawMeter('R', vuR, 52);

  // Bottom phase linearity curve
  ctx.strokeStyle = secondaryHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const px = rightX + (i / 16) * meterW;
    const py = h - 14 + Math.sin(t * 2.4 + i * 0.55) * 4;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

/**
 * Builds the Wave 18 Living World Actors for the Aether Acoustic Sanctuary:
 *  1. 3D Chief Mastering Audio Engineer seated in an ergonomic acoustic chair at a sleek
 *     illuminated walnut mastering desk with motorized faders, rotary dial, and RTA meters.
 *  2. 3D Precision Brass/Silver Omnidirectional Measurement Microphone on Tripod at sweet-spot
 *     ear height with pulsing emerald/cyan room-correction feedback rings.
 *  3. Live Glowing Soundstage Wavefront Rings, QRD-7 Diffuser Calibration Beams, 360-degree
 *     HRTF Binaural Orbiting Rings, and Master Sign-Off Emerald Verification Halos.
 *
 * STRICT INVARIANTS: ZERO PointLights, ZERO runtime geometry/material allocations,
 * back-tilted sculpted hair NEVER covering the front +Z face, and 100% DisposableRegistry cleanup.
 */
export function buildLivingMasteringActors(
  walnutPbr: PbrStack,
  titaniumPbr: PbrStack,
  fabricPbr: PbrStack,
  registry: DisposableRegistry,
  isSoftware = false
): LivingMasteringActorsRig {
  const root = new THREE.Group();
  root.name = 'living-mastering-world';

  // =========================================================================
  // Shared PBR Materials (ZERO PointLights — emissive accents + scene IBL)
  // =========================================================================
  const walnutMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#b47c4c',
      emissive: new THREE.Color('#241408'),
      emissiveIntensity: 0.14,
      map: walnutPbr.map,
      normalMap: walnutPbr.normalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: walnutPbr.roughnessMap,
      roughness: 0.38,
      metalness: 0.05
    })
  );

  const darkMetalMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#1f232c',
      normalMap: titaniumPbr.normalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      metalness: 0.86,
      roughness: 0.28
    })
  );

  const brushedSilverMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#d4dae4',
      normalMap: titaniumPbr.normalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      metalness: 0.90,
      roughness: 0.22
    })
  );

  const brushedBrassMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#d8b074',
      metalness: 0.90,
      roughness: 0.22
    })
  );

  const cardiganMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#3e4656',
      emissive: new THREE.Color('#131720'),
      emissiveIntensity: 0.26,
      map: fabricPbr.map,
      normalMap: fabricPbr.normalMap,
      normalScale: new THREE.Vector2(0.15, 0.15),
      roughnessMap: fabricPbr.roughnessMap,
      roughness: 0.76,
      metalness: 0.04
    })
  );

  const ivoryTeeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#e8e0d1',
      emissive: new THREE.Color('#241e16'),
      emissiveIntensity: 0.06,
      roughness: 0.88,
      metalness: 0.01
    })
  );

  const trouserMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#20242c',
      roughness: 0.82,
      metalness: 0.03
    })
  );

  const loaferMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#5a3a26',
      roughness: 0.56,
      metalness: 0.06
    })
  );

  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#f1c6a5',
      emissive: new THREE.Color('#4a2818'),
      emissiveIntensity: 0.22,
      roughness: 0.54,
      metalness: 0.02
    })
  );

  const cheekMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#e5927c',
      emissive: new THREE.Color('#4a1d14'),
      emissiveIntensity: 0.14,
      roughness: 0.62,
      metalness: 0.0
    })
  );

  const hairMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#231b17',
      roughness: 0.64,
      metalness: 0.08
    })
  );

  const scleraMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: new THREE.Color('#eef2f8'),
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.02
    })
  );

  const irisMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#241812',
      roughness: 0.16,
      metalness: 0.08
    })
  );

  const pupilMat = registry.track(
    new THREE.MeshBasicMaterial({ color: '#070709' })
  );

  const catchlightMat = registry.track(
    new THREE.MeshBasicMaterial({ color: '#ffffff' })
  );

  const lipSmileMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#bf5e54',
      emissive: new THREE.Color('#3b1410'),
      emissiveIntensity: 0.18,
      roughness: 0.46,
      metalness: 0.02
    })
  );

  const headphonePadMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#1b1d24',
      roughness: 0.72,
      metalness: 0.08
    })
  );

  const consoleAccentMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#eab308',
      transparent: true,
      opacity: 0.92
    })
  );

  const faderGlowMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#f5b841',
      transparent: true,
      opacity: 0.85
    })
  );

  // =========================================================================
  // 1. MASTERING STATION GROUP (Walnut Desk + Ergonomic Chair + Chief Engineer)
  // Positioned cleanly in the left-midground acoustic control bay facing 3/4
  // toward the camera & sweet-spot chair (0 clipping with walls/speakers/chair).
  // =========================================================================
  const masteringStationGroup = new THREE.Group();
  masteringStationGroup.name = 'mastering-console-station';
  masteringStationGroup.position.set(-1.18, 0, -0.44);
  masteringStationGroup.rotation.y = 0.84;
  root.add(masteringStationGroup);

  // --- 1A. Sleek Scandinavian Walnut Mastering Desk (local z = +0.24) ---
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0, 0.24);
  deskGroup.userData.inspectLabel =
    'AETHER MASTERING CONSOLE · Motorized Fader Desk & Live RTA Meter Bridge';
  masteringStationGroup.add(deskGroup);

  const deskW = 1.12;
  const deskD = 0.56;
  const deskH = 0.72;

  // Walnut desktop surface
  const topSlabGeo = registry.track(new THREE.BoxGeometry(deskW, 0.044, deskD));
  const topSlab = new THREE.Mesh(topSlabGeo, walnutMat);
  topSlab.position.set(0, deskH - 0.022, 0);
  topSlab.castShadow = true;
  topSlab.receiveShadow = true;
  topSlab.frustumCulled = false;
  deskGroup.add(topSlab);

  // Mitered walnut cheek legs grounded strictly at y = 0.000m
  const deskCheekGeo = registry.track(new THREE.BoxGeometry(0.048, deskH - 0.044, deskD - 0.04));
  const footPadGeo = registry.track(new THREE.CylinderGeometry(0.024, 0.028, 0.016, 14));
  for (const sx of [-1, 1]) {
    const legX = sx * (deskW * 0.5 - 0.052);
    const cheek = new THREE.Mesh(deskCheekGeo, walnutMat);
    cheek.position.set(legX, (deskH - 0.044) * 0.5 + 0.016, 0);
    cheek.castShadow = true;
    cheek.receiveShadow = true;
    cheek.frustumCulled = false;
    deskGroup.add(cheek);

    for (const sz of [-0.21, 0.21]) {
      const pad = new THREE.Mesh(footPadGeo, brushedBrassMat);
      pad.position.set(legX, 0.008, sz);
      pad.frustumCulled = false;
      deskGroup.add(pad);
    }
  }

  // Structural titanium modesty crossbar under desktop
  const crossBarGeo = registry.track(new THREE.BoxGeometry(deskW - 0.14, 0.055, 0.036));
  const crossBar = new THREE.Mesh(crossBarGeo, darkMetalMat);
  crossBar.position.set(0, 0.54, 0.19);
  crossBar.frustumCulled = false;
  deskGroup.add(crossBar);

  // Sloped Anodized Fader & Mastering Control Bay recessed into desktop
  const consoleBayGeo = registry.track(new THREE.BoxGeometry(0.76, 0.046, 0.34));
  const consoleBay = new THREE.Mesh(consoleBayGeo, darkMetalMat);
  consoleBay.position.set(-0.04, deskH + 0.012, 0.01);
  consoleBay.rotation.x = 0.12;
  consoleBay.castShadow = true;
  consoleBay.frustumCulled = false;
  deskGroup.add(consoleBay);

  // Glowing front & rear accent light strips along console bezel (0 PointLights)
  const rimStripGeo = registry.track(new THREE.BoxGeometry(0.75, 0.009, 0.012));
  const frontRimStrip = new THREE.Mesh(rimStripGeo, consoleAccentMat);
  frontRimStrip.position.set(-0.04, deskH + 0.038, 0.175);
  frontRimStrip.frustumCulled = false;
  deskGroup.add(frontRimStrip);

  const rearRimStrip = new THREE.Mesh(rimStripGeo, consoleAccentMat);
  rearRimStrip.position.set(-0.04, deskH + 0.018, -0.155);
  rearRimStrip.frustumCulled = false;
  deskGroup.add(rearRimStrip);

  // 8 Motorized Fader Tracks & Sliding Titanium/Brass Fader Caps
  const faderTrackGeo = registry.track(new THREE.BoxGeometry(0.010, 0.006, 0.175));
  const faderCapGeo = registry.track(new THREE.BoxGeometry(0.026, 0.018, 0.034));
  const faderLedGeo = registry.track(new THREE.BoxGeometry(0.014, 0.006, 0.008));
  const faderCaps: THREE.Mesh[] = [];
  const faderSlotMat = registry.track(new THREE.MeshBasicMaterial({ color: '#090b0f' }));

  for (let ch = 0; ch < 8; ch++) {
    const fx = -0.34 + ch * 0.070;
    const track = new THREE.Mesh(faderTrackGeo, faderSlotMat);
    track.position.set(fx, deskH + 0.036, -0.02);
    track.rotation.x = 0.12;
    track.frustumCulled = false;
    deskGroup.add(track);

    const cap = new THREE.Mesh(faderCapGeo, ch >= 6 ? brushedBrassMat : brushedSilverMat);
    cap.position.set(fx, deskH + 0.046, -0.02);
    cap.rotation.x = 0.12;
    cap.frustumCulled = false;
    deskGroup.add(cap);
    faderCaps.push(cap);

    const led = new THREE.Mesh(faderLedGeo, faderGlowMat);
    led.position.set(fx, deskH + 0.047, 0.088);
    led.frustumCulled = false;
    deskGroup.add(led);
  }

  // Milled Rotary Master Attenuator Knob on right side of console bay
  const masterDialBaseGeo = registry.track(new THREE.CylinderGeometry(0.048, 0.052, 0.016, 24));
  const masterDialBase = new THREE.Mesh(masterDialBaseGeo, darkMetalMat);
  masterDialBase.position.set(0.26, deskH + 0.040, -0.03);
  masterDialBase.frustumCulled = false;
  deskGroup.add(masterDialBase);

  const masterDialHaloGeo = registry.track(new THREE.TorusGeometry(0.051, 0.005, 8, 28));
  masterDialHaloGeo.rotateX(Math.PI / 2);
  const masterDialHalo = new THREE.Mesh(masterDialHaloGeo, consoleAccentMat);
  masterDialHalo.position.set(0.26, deskH + 0.049, -0.03);
  masterDialHalo.frustumCulled = false;
  deskGroup.add(masterDialHalo);

  const masterDialGeo = registry.track(new THREE.CylinderGeometry(0.036, 0.039, 0.032, 24));
  const masterDial = new THREE.Mesh(masterDialGeo, brushedBrassMat);
  masterDial.position.set(0.26, deskH + 0.062, -0.03);
  masterDial.frustumCulled = false;
  deskGroup.add(masterDial);

  // Low-Profile Sloped Glass RTA/VU Meter Bridge (stays below y = 0.82m so Engineer face stays 100% clear!)
  const meterCanvas = document.createElement('canvas');
  meterCanvas.width = 256;
  meterCanvas.height = 96;
  paintConsoleMeterCanvas(meterCanvas, '#eab308', '#f59e0b', '01 LISTEN', 0.65, 0.62, 0);
  const meterTex = registry.track(new THREE.CanvasTexture(meterCanvas));
  meterTex.colorSpace = THREE.SRGBColorSpace;
  const meterScreenMat = registry.track(
    new THREE.MeshBasicMaterial({
      map: meterTex
    })
  );

  const meterHousingGeo = registry.track(new THREE.BoxGeometry(0.46, 0.088, 0.028));
  const meterHousing = new THREE.Mesh(meterHousingGeo, darkMetalMat);
  meterHousing.position.set(-0.04, deskH + 0.064, 0.165);
  meterHousing.rotation.x = -0.52;
  meterHousing.frustumCulled = false;
  deskGroup.add(meterHousing);

  const meterFaceGeo = registry.track(new THREE.PlaneGeometry(0.42, 0.072));
  const meterFaceBack = new THREE.Mesh(meterFaceGeo, meterScreenMat);
  meterFaceBack.position.set(-0.04, deskH + 0.069, 0.149);
  meterFaceBack.rotation.y = Math.PI;
  meterFaceBack.rotation.x = 0.52;
  meterFaceBack.frustumCulled = false;
  deskGroup.add(meterFaceBack);

  // Camera-facing twin spectrum readout strip on front bevel of desk (visible to viewer!)
  const frontMeterStripGeo = registry.track(new THREE.PlaneGeometry(0.54, 0.056));
  const frontMeterStrip = new THREE.Mesh(frontMeterStripGeo, meterScreenMat);
  frontMeterStrip.position.set(-0.04, deskH + 0.055, 0.184);
  frontMeterStrip.rotation.x = -0.45;
  frontMeterStrip.frustumCulled = false;
  deskGroup.add(frontMeterStrip);

  // Warm Ceramic Studio Mug on desk corner (lived-in mastering studio detail)
  const mugGeo = registry.track(new THREE.CylinderGeometry(0.034, 0.031, 0.076, 18));
  const mugMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#dfd5c5',
      roughness: 0.34,
      metalness: 0.04
    })
  );
  const mug = new THREE.Mesh(mugGeo, mugMat);
  mug.position.set(0.44, deskH + 0.038, 0.08);
  mug.castShadow = true;
  mug.frustumCulled = false;
  deskGroup.add(mug);

  // Master Sign-Off Emerald Desk Perimeter Verification Halo (pulses in Phase 4)
  const deskHaloMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  const deskHaloGeo = registry.track(new THREE.RingGeometry(0.68, 0.725, 48));
  deskHaloGeo.rotateX(-Math.PI / 2);
  const deskApprovalHalo = new THREE.Mesh(deskHaloGeo, deskHaloMat);
  deskApprovalHalo.position.set(0, 0.018, 0.0);
  deskApprovalHalo.frustumCulled = false;
  deskGroup.add(deskApprovalHalo);

  // --- 1B. Ergonomic Studio Acoustic Chair (local z = -0.34) ---
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0, 0, -0.34);
  chairGroup.userData.inspectLabel =
    'Ergonomic Bent-Walnut Studio Mastering Chair';
  masteringStationGroup.add(chairGroup);

  const chairLegGeo = registry.track(new THREE.BoxGeometry(0.030, 0.022, 0.28));
  const casterGeo = registry.track(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 12));
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.25;
    const leg = new THREE.Mesh(chairLegGeo, darkMetalMat);
    leg.position.set(Math.sin(ang) * 0.14, 0.046, Math.cos(ang) * 0.14);
    leg.rotation.y = ang;
    leg.frustumCulled = false;
    chairGroup.add(leg);

    const caster = new THREE.Mesh(casterGeo, darkMetalMat);
    caster.position.set(Math.sin(ang) * 0.27, 0.011, Math.cos(ang) * 0.27);
    caster.frustumCulled = false;
    chairGroup.add(caster);
  }

  const liftGeo = registry.track(new THREE.CylinderGeometry(0.026, 0.032, 0.39, 16));
  const liftCol = new THREE.Mesh(liftGeo, darkMetalMat);
  liftCol.position.set(0, 0.24, 0);
  liftCol.frustumCulled = false;
  chairGroup.add(liftCol);

  const chairSeatGeo = registry.track(new THREE.BoxGeometry(0.46, 0.065, 0.44));
  const chairSeat = new THREE.Mesh(chairSeatGeo, walnutMat);
  chairSeat.position.set(0, 0.445, 0.02);
  chairSeat.castShadow = true;
  chairSeat.frustumCulled = false;
  chairGroup.add(chairSeat);

  const chairCushionGeo = registry.track(new THREE.BoxGeometry(0.42, 0.048, 0.40));
  const chairCushion = new THREE.Mesh(chairCushionGeo, headphonePadMat);
  chairCushion.position.set(0, 0.486, 0.02);
  chairCushion.frustumCulled = false;
  chairGroup.add(chairCushion);

  const chairBackGeo = registry.track(new THREE.BoxGeometry(0.42, 0.44, 0.048));
  const chairBack = new THREE.Mesh(chairBackGeo, walnutMat);
  chairBack.position.set(0, 0.72, -0.21);
  chairBack.rotation.x = -0.10;
  chairBack.castShadow = true;
  chairBack.frustumCulled = false;
  chairGroup.add(chairBack);

  const chairLumbarGeo = registry.track(new THREE.BoxGeometry(0.36, 0.36, 0.038));
  const chairLumbar = new THREE.Mesh(chairLumbarGeo, headphonePadMat);
  chairLumbar.position.set(0, 0.72, -0.184);
  chairLumbar.rotation.x = -0.10;
  chairLumbar.frustumCulled = false;
  chairGroup.add(chairLumbar);

  // --- 1C. 3D Chief Mastering Audio Engineer (Seated Human Character) ---
  // Scaled subtly (1.06x) for crisp portrait clarity from the sanctuary camera.
  const engineerRoot = new THREE.Group();
  engineerRoot.name = 'chief-mastering-engineer';
  engineerRoot.position.set(0, 0.0, -0.32);
  engineerRoot.scale.setScalar(1.06);
  engineerRoot.userData.inspectLabel =
    'Chief Mastering Audio Engineer · Open-Back Planar Reference Headphones & Live Console Control';
  masteringStationGroup.add(engineerRoot);

  // Seated Pelvis & Legs (resting cleanly on chair cushion, loafers flush on floor y = 0)
  const pelvisGeo = registry.track(new THREE.CylinderGeometry(0.145, 0.155, 0.14, 18));
  const pelvis = new THREE.Mesh(pelvisGeo, trouserMat);
  pelvis.position.set(0, 0.51, 0.02);
  pelvis.scale.set(1.12, 1.0, 0.88);
  pelvis.castShadow = true;
  pelvis.frustumCulled = false;
  engineerRoot.add(pelvis);

  const thighGeo = registry.track(new THREE.CylinderGeometry(0.066, 0.056, 0.34, 14));
  thighGeo.rotateX(Math.PI / 2);
  const shinGeo = registry.track(new THREE.CylinderGeometry(0.052, 0.042, 0.38, 14));
  const shoeGeo = registry.track(new THREE.BoxGeometry(0.088, 0.052, 0.185));

  for (const sx of [-1, 1]) {
    const legX = sx * 0.095;
    const thigh = new THREE.Mesh(thighGeo, trouserMat);
    thigh.position.set(legX, 0.50, 0.18);
    thigh.castShadow = true;
    thigh.frustumCulled = false;
    engineerRoot.add(thigh);

    const shin = new THREE.Mesh(shinGeo, trouserMat);
    shin.position.set(legX, 0.25, 0.34);
    shin.castShadow = true;
    shin.frustumCulled = false;
    engineerRoot.add(shin);

    const shoe = new THREE.Mesh(shoeGeo, loaferMat);
    shoe.position.set(legX, 0.026, 0.39);
    shoe.castShadow = true;
    shoe.frustumCulled = false;
    engineerRoot.add(shoe);
  }

  // Articulated Upper Torso Group (breathing + natural musical sway)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.56, 0.0);
  engineerRoot.add(torsoPivot);

  // Tailored Charcoal Studio Cardigan organic torso
  const chestGeo = registry.track(new THREE.CylinderGeometry(0.172, 0.145, 0.40, 24));
  const chestMesh = new THREE.Mesh(chestGeo, cardiganMat);
  chestMesh.position.set(0, 0.20, 0.0);
  chestMesh.scale.set(1.14, 1.0, 0.74);
  chestMesh.castShadow = true;
  chestMesh.frustumCulled = false;
  torsoPivot.add(chestMesh);

  // Seamless organic shoulder-yoke dome (eliminates boxy shoulder gap)
  const shoulderYokeGeo = registry.track(new THREE.SphereGeometry(0.195, 22, 16));
  const shoulderYoke = new THREE.Mesh(shoulderYokeGeo, cardiganMat);
  shoulderYoke.position.set(0, 0.37, 0.0);
  shoulderYoke.scale.set(1.12, 0.42, 0.68);
  shoulderYoke.frustumCulled = false;
  torsoPivot.add(shoulderYoke);

  // Soft tapered shoulder deltoid caps blending cleanly into upper arms
  const shoulderCapGeo = registry.track(new THREE.SphereGeometry(0.068, 16, 12));
  for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(shoulderCapGeo, cardiganMat);
    cap.position.set(sx * 0.184, 0.362, 0.006);
    cap.scale.set(1.0, 0.94, 0.92);
    cap.frustumCulled = false;
    torsoPivot.add(cap);
  }

  // Subtle Natural Ivory Crew-Neck Tee inset (tucked cleanly inside cardigan V-front)
  const teeGeo = registry.track(new THREE.CylinderGeometry(0.072, 0.044, 0.27, 16));
  const teeMesh = new THREE.Mesh(teeGeo, ivoryTeeMat);
  teeMesh.position.set(0, 0.275, 0.078);
  teeMesh.scale.set(1.0, 1.0, 0.54);
  teeMesh.frustumCulled = false;
  torsoPivot.add(teeMesh);

  // Soft ivory crewneck collar ring wrapping base of neck
  const crewRingGeo = registry.track(new THREE.TorusGeometry(0.056, 0.011, 8, 22));
  crewRingGeo.rotateX(Math.PI / 2 + 0.18);
  const crewRing = new THREE.Mesh(crewRingGeo, ivoryTeeMat);
  crewRing.position.set(0, 0.412, 0.022);
  crewRing.frustumCulled = false;
  torsoPivot.add(crewRing);

  // Sculpted Curved Cardigan Shawl Collar & V-Lapel Ribbing (TubeGeometry, 0 boxy rectangles!)
  const shawlCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.046, 0.12, 0.122),
    new THREE.Vector3(-0.068, 0.28, 0.118),
    new THREE.Vector3(-0.074, 0.41, 0.045),
    new THREE.Vector3(0.0, 0.435, -0.045),
    new THREE.Vector3(0.074, 0.41, 0.045),
    new THREE.Vector3(0.068, 0.28, 0.118),
    new THREE.Vector3(0.046, 0.12, 0.122)
  ]);
  const shawlGeo = registry.track(new THREE.TubeGeometry(shawlCurve, 28, 0.022, 8, false));
  const shawlMesh = new THREE.Mesh(shawlGeo, cardiganMat);
  shawlMesh.frustumCulled = false;
  torsoPivot.add(shawlMesh);

  // Horn cardigan buttons
  const btnGeo = registry.track(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 10));
  btnGeo.rotateX(Math.PI / 2);
  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(btnGeo, brushedBrassMat);
    btn.position.set(0.044, 0.06 + b * 0.058, 0.132);
    btn.frustumCulled = false;
    torsoPivot.add(btn);
  }

  // Neck
  const neckGeo = registry.track(new THREE.CylinderGeometry(0.046, 0.056, 0.088, 16));
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.set(0, 0.445, 0.014);
  neckMesh.frustumCulled = false;
  torsoPivot.add(neckMesh);

  // =========================================================================
  // Sculpted Expressive 3D Head Group (Open Bright +Z Face, Back-Tilted Hair!)
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.49, 0.022);
  torsoPivot.add(headPivot);

  const headCenterY = 0.112;

  // Main Sculpted Cranium & Face
  const headGeo = registry.track(new THREE.SphereGeometry(0.118, 24, 20));
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.position.set(0, headCenterY, 0);
  headMesh.scale.set(0.94, 1.06, 0.96);
  headMesh.castShadow = true;
  headMesh.frustumCulled = false;
  headPivot.add(headMesh);

  // CRITICAL HAIR CRAFT: Back-tilted hair cap (thetaLength = 0.45*PI <= 0.5*PI,
  // rotation.x = -0.58, z = -0.026) -> 100% open bright forehead & face on +Z!
  const hairCrownGeo = registry.track(
    new THREE.SphereGeometry(0.124, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45)
  );
  const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCrown.position.set(0, headCenterY + 0.028, -0.026);
  hairCrown.rotation.x = -0.58;
  hairCrown.scale.set(0.96, 1.0, 0.96);
  hairCrown.frustumCulled = false;
  headPivot.add(hairCrown);

  // Occipital back-of-head hair volume strictly behind z <= +0.03
  const hairBackGeo = registry.track(new THREE.SphereGeometry(0.114, 18, 14));
  const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
  hairBack.position.set(0, headCenterY - 0.008, -0.048);
  hairBack.scale.set(0.92, 0.94, 0.68);
  hairBack.frustumCulled = false;
  headPivot.add(hairBack);

  // Stylish high brushed top hair wave (well above forehead hairline y > +0.088)
  const hairWaveGeo = registry.track(new THREE.SphereGeometry(0.056, 16, 12));
  const hairWave = new THREE.Mesh(hairWaveGeo, hairMat);
  hairWave.position.set(-0.018, headCenterY + 0.104, -0.006);
  hairWave.scale.set(1.45, 0.58, 0.95);
  hairWave.rotation.set(-0.32, 0.14, -0.12);
  hairWave.frustumCulled = false;
  headPivot.add(hairWave);

  // Distinct 3D Eyes (White Sclera + Espresso Iris + Pupil + Bright White Catchlight + Blink Lid)
  const scleraGeo = registry.track(new THREE.SphereGeometry(0.0175, 16, 12));
  const irisGeo = registry.track(new THREE.SphereGeometry(0.0112, 14, 10));
  const pupilGeo = registry.track(new THREE.SphereGeometry(0.0062, 10, 8));
  const catchGeo = registry.track(new THREE.SphereGeometry(0.0044, 8, 8));
  const lidGeo = registry.track(
    new THREE.SphereGeometry(0.019, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)
  );

  const upperLids: THREE.Mesh[] = [];
  const browMeshes: THREE.Mesh[] = [];

  for (const sx of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(sx * 0.038, headCenterY + 0.014, 0.098);
    headPivot.add(eyeGroup);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.06, 0.96, 0.66);
    sclera.frustumCulled = false;
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 0.0085);
    iris.scale.set(1.0, 1.0, 0.55);
    iris.frustumCulled = false;
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 0.0126);
    pupil.scale.set(1.0, 1.0, 0.5);
    pupil.frustumCulled = false;
    eyeGroup.add(pupil);

    const catchlight = new THREE.Mesh(catchGeo, catchlightMat);
    catchlight.position.set(0.0046, 0.0048, 0.0152);
    catchlight.frustumCulled = false;
    eyeGroup.add(catchlight);

    const lid = new THREE.Mesh(lidGeo, skinMat);
    lid.position.set(0, 0.002, 0.001);
    lid.rotation.x = -0.35;
    lid.scale.set(1.05, 0.22, 0.72);
    lid.frustumCulled = false;
    eyeGroup.add(lid);
    upperLids.push(lid);

    // Arched expressive eyebrow cleanly above eye
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.016, 0.001, 0.002),
      new THREE.Vector3(sx * 0.038, 0.009, 0.005),
      new THREE.Vector3(sx * 0.058, 0.002, -0.006)
    ]);
    const browGeo = registry.track(new THREE.TubeGeometry(browCurve, 12, 0.0042, 6, false));
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(0, headCenterY + 0.039, 0.102);
    brow.frustumCulled = false;
    headPivot.add(brow);
    browMeshes.push(brow);
  }

  // Sculpted Nose
  const noseTipGeo = registry.track(new THREE.SphereGeometry(0.0125, 14, 10));
  const noseTip = new THREE.Mesh(noseTipGeo, skinMat);
  noseTip.position.set(0, headCenterY - 0.009, 0.114);
  noseTip.scale.set(0.95, 0.88, 1.05);
  noseTip.frustumCulled = false;
  headPivot.add(noseTip);

  const noseBridgeGeo = registry.track(new THREE.CylinderGeometry(0.0065, 0.0095, 0.028, 10));
  const noseBridge = new THREE.Mesh(noseBridgeGeo, skinMat);
  noseBridge.position.set(0, headCenterY + 0.004, 0.109);
  noseBridge.rotation.x = -0.24;
  noseBridge.frustumCulled = false;
  headPivot.add(noseBridge);

  // Subtle Warm Cheek Glows
  const faceCheekGeo = registry.track(new THREE.SphereGeometry(0.020, 12, 10));
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(faceCheekGeo, cheekMat);
    cheek.position.set(sx * 0.058, headCenterY - 0.016, 0.092);
    cheek.scale.set(1.1, 0.72, 0.35);
    cheek.frustumCulled = false;
    headPivot.add(cheek);
  }

  // Warm Confident Smiling Mouth
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.027, 0.007, -0.005),
    new THREE.Vector3(-0.014, -0.003, 0.003),
    new THREE.Vector3(0.0, -0.006, 0.005),
    new THREE.Vector3(0.014, -0.003, 0.003),
    new THREE.Vector3(0.027, 0.007, -0.005)
  ]);
  const smileGeo = registry.track(new THREE.TubeGeometry(smileCurve, 16, 0.0054, 8, false));
  const smileMesh = new THREE.Mesh(smileGeo, lipSmileMat);
  smileMesh.position.set(0, headCenterY - 0.039, 0.105);
  smileMesh.frustumCulled = false;
  headPivot.add(smileMesh);

  // Ears + Open-Back Studio Reference Planar Headphones
  const earGeo = registry.track(new THREE.SphereGeometry(0.018, 12, 10));
  const headbandGeo = registry.track(new THREE.TorusGeometry(0.132, 0.0125, 10, 28, Math.PI));
  const headband = new THREE.Mesh(headbandGeo, headphonePadMat);
  headband.position.set(0, headCenterY + 0.018, -0.008);
  headband.frustumCulled = false;
  headPivot.add(headband);

  const headbandMetalGeo = registry.track(new THREE.TorusGeometry(0.141, 0.0045, 8, 28, Math.PI));
  const headbandMetal = new THREE.Mesh(headbandMetalGeo, brushedBrassMat);
  headbandMetal.position.set(0, headCenterY + 0.018, -0.008);
  headbandMetal.frustumCulled = false;
  headPivot.add(headbandMetal);

  const earcupPadGeo = registry.track(new THREE.CylinderGeometry(0.046, 0.046, 0.022, 22));
  earcupPadGeo.rotateZ(Math.PI / 2);
  const earcupShellGeo = registry.track(new THREE.CylinderGeometry(0.043, 0.040, 0.020, 22));
  earcupShellGeo.rotateZ(Math.PI / 2);
  const earcupGrilleGeo = registry.track(new THREE.CylinderGeometry(0.034, 0.034, 0.006, 20));
  earcupGrilleGeo.rotateZ(Math.PI / 2);
  const earcupRingGeo = registry.track(new THREE.TorusGeometry(0.042, 0.0038, 8, 22));
  earcupRingGeo.rotateY(Math.PI / 2);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(sx * 0.104, headCenterY + 0.002, -0.004);
    ear.scale.set(0.55, 1.15, 0.85);
    ear.frustumCulled = false;
    headPivot.add(ear);

    const cupPad = new THREE.Mesh(earcupPadGeo, headphonePadMat);
    cupPad.position.set(sx * 0.114, headCenterY + 0.002, -0.006);
    cupPad.frustumCulled = false;
    headPivot.add(cupPad);

    const cupShell = new THREE.Mesh(earcupShellGeo, darkMetalMat);
    cupShell.position.set(sx * 0.130, headCenterY + 0.002, -0.006);
    cupShell.frustumCulled = false;
    headPivot.add(cupShell);

    const cupGrille = new THREE.Mesh(earcupGrilleGeo, brushedBrassMat);
    cupGrille.position.set(sx * 0.141, headCenterY + 0.002, -0.006);
    cupGrille.frustumCulled = false;
    headPivot.add(cupGrille);

    const cupRing = new THREE.Mesh(earcupRingGeo, consoleAccentMat);
    cupRing.position.set(sx * 0.138, headCenterY + 0.002, -0.006);
    cupRing.frustumCulled = false;
    headPivot.add(cupRing);
  }

  // --- Articulated Arms & Hands Reaching onto Motorized Faders ---
  const upperArmGeo = registry.track(new THREE.CylinderGeometry(0.048, 0.042, 0.27, 14));
  const forearmGeo = registry.track(new THREE.CylinderGeometry(0.040, 0.032, 0.26, 14));
  const palmGeo = registry.track(new THREE.BoxGeometry(0.056, 0.024, 0.072));
  const thumbGeo = registry.track(new THREE.CylinderGeometry(0.009, 0.008, 0.038, 10));

  const buildArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.195, 0.365, 0.015);
    torsoPivot.add(shoulderPivot);

    const upperArm = new THREE.Mesh(upperArmGeo, cardiganMat);
    upperArm.position.set(0, -0.125, 0.02);
    upperArm.rotation.x = -0.34;
    upperArm.castShadow = true;
    upperArm.frustumCulled = false;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.235, 0.095);
    shoulderPivot.add(elbowPivot);

    const forearm = new THREE.Mesh(forearmGeo, cardiganMat);
    forearm.position.set(-side * 0.035, 0.015, 0.125);
    forearm.rotation.x = Math.PI / 2 - 0.12;
    forearm.rotation.z = side * 0.18;
    forearm.castShadow = true;
    forearm.frustumCulled = false;
    elbowPivot.add(forearm);

    const handGroup = new THREE.Group();
    handGroup.position.set(-side * 0.068, 0.032, 0.255);
    elbowPivot.add(handGroup);

    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.frustumCulled = false;
    handGroup.add(palm);

    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.position.set(-side * 0.032, 0.014, 0.008);
    thumb.rotation.z = side * 0.48;
    thumb.frustumCulled = false;
    handGroup.add(thumb);

    return { shoulderPivot, elbowPivot, handGroup, thumb };
  };

  // In local +Z forward space, +X is character's LEFT arm, -X is character's RIGHT arm.
  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // =========================================================================
  // 2. 3D ACOUSTIC MEASUREMENT MICROPHONE ON TRIPOD (Sweet-Spot Ear Level!)
  // =========================================================================
  const tripodMicGroup = new THREE.Group();
  tripodMicGroup.name = 'acoustic-measurement-tripod-mic';
  tripodMicGroup.position.set(0.48, 0, 0.42);
  tripodMicGroup.userData.inspectLabel =
    'Precision Brass/Silver Omnidirectional Measurement Microphone (Ear Level 1.05m)';
  root.add(tripodMicGroup);

  // 3 Brushed Titanium Tripod Legs splayed flush to y = 0.000m
  const tripodLegGeo = registry.track(new THREE.CylinderGeometry(0.0085, 0.007, 0.56, 12));
  const rubberFootGeo = registry.track(new THREE.CylinderGeometry(0.013, 0.015, 0.016, 12));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.42;
    const legPivot = new THREE.Group();
    legPivot.position.set(0, 0.46, 0);
    legPivot.rotation.y = a;
    tripodMicGroup.add(legPivot);

    const legMesh = new THREE.Mesh(tripodLegGeo, darkMetalMat);
    legMesh.position.set(0, -0.23, 0.145);
    legMesh.rotation.x = -0.56;
    legMesh.castShadow = true;
    legMesh.frustumCulled = false;
    legPivot.add(legMesh);

    const foot = new THREE.Mesh(rubberFootGeo, brushedBrassMat);
    foot.position.set(Math.sin(a) * 0.285, 0.008, Math.cos(a) * 0.285);
    foot.frustumCulled = false;
    tripodMicGroup.add(foot);
  }

  // Center Hub Collar & Telescoping Mast up to Ear Level (y = 1.05m)
  const hubGeo = registry.track(new THREE.CylinderGeometry(0.026, 0.030, 0.064, 18));
  const hubMesh = new THREE.Mesh(hubGeo, brushedBrassMat);
  hubMesh.position.set(0, 0.46, 0);
  hubMesh.frustumCulled = false;
  tripodMicGroup.add(hubMesh);

  const lowerMastGeo = registry.track(new THREE.CylinderGeometry(0.012, 0.013, 0.44, 14));
  const lowerMast = new THREE.Mesh(lowerMastGeo, darkMetalMat);
  lowerMast.position.set(0, 0.67, 0);
  lowerMast.castShadow = true;
  lowerMast.frustumCulled = false;
  tripodMicGroup.add(lowerMast);

  const upperMastGeo = registry.track(new THREE.CylinderGeometry(0.008, 0.009, 0.24, 14));
  const upperMast = new THREE.Mesh(upperMastGeo, brushedSilverMat);
  upperMast.position.set(0, 0.94, 0);
  upperMast.frustumCulled = false;
  tripodMicGroup.add(upperMast);

  // Brass Shock-Mount Cradle & Precision Slim Measurement Capsule (aimed toward -Z speaker centerline)
  const micHeadGroup = new THREE.Group();
  micHeadGroup.position.set(0, 1.05, 0);
  micHeadGroup.rotation.y = 0.22;
  tripodMicGroup.add(micHeadGroup);

  const micBodyGeo = registry.track(new THREE.CylinderGeometry(0.014, 0.017, 0.16, 18));
  micBodyGeo.rotateX(Math.PI / 2);
  const micBody = new THREE.Mesh(micBodyGeo, brushedBrassMat);
  micBody.position.set(0, 0, -0.02);
  micBody.castShadow = true;
  micBody.frustumCulled = false;
  micHeadGroup.add(micBody);

  const micNeckGeo = registry.track(new THREE.CylinderGeometry(0.0055, 0.011, 0.14, 16));
  micNeckGeo.rotateX(Math.PI / 2);
  const micNeck = new THREE.Mesh(micNeckGeo, brushedSilverMat);
  micNeck.position.set(0, 0, -0.15);
  micNeck.frustumCulled = false;
  micHeadGroup.add(micNeck);

  const micCapsuleGeo = registry.track(new THREE.SphereGeometry(0.0085, 14, 12));
  const micCapsuleMat = registry.track(
    new THREE.MeshBasicMaterial({ color: '#34d399' })
  );
  const micCapsuleTip = new THREE.Mesh(micCapsuleGeo, micCapsuleMat);
  micCapsuleTip.position.set(0, 0, -0.222);
  micCapsuleTip.frustumCulled = false;
  micHeadGroup.add(micCapsuleTip);

  // 3 Concentric Pulsing Room-Correction Feedback Rings around Mic Capsule
  const micRingGeo = registry.track(new THREE.TorusGeometry(0.11, 0.0045, 8, 32));
  const micFeedbackRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
  for (let i = 0; i < 3; i++) {
    const rMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: '#10b981',
        transparent: true,
        opacity: 0.65,
        depthWrite: false
      })
    );
    const rMesh = new THREE.Mesh(micRingGeo, rMat);
    rMesh.position.set(0, 0, -0.20);
    rMesh.frustumCulled = false;
    micHeadGroup.add(rMesh);
    micFeedbackRings.push({ mesh: rMesh, mat: rMat, phase: i / 3 });
  }

  // Floor Verification Halo around Tripod Mic Base (lights up vividly in Phase 4)
  const micFloorHaloMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  const micFloorHaloGeo = registry.track(new THREE.RingGeometry(0.32, 0.365, 40));
  micFloorHaloGeo.rotateX(-Math.PI / 2);
  const micFloorHalo = new THREE.Mesh(micFloorHaloGeo, micFloorHaloMat);
  micFloorHalo.position.set(0, 0.016, 0);
  micFloorHalo.frustumCulled = false;
  tripodMicGroup.add(micFloorHalo);

  // =========================================================================
  // 3. LIVE GLOWING SOUNDSTAGE WAVEFRONT RINGS (Radiating from Twin Speakers)
  // Sleek delicate dispersion rings framing the stereo axis cleanly without
  // crossing across the Engineer portrait.
  // =========================================================================
  const wavefrontRingGeo = registry.track(
    new THREE.TorusGeometry(0.30, 0.0075, 8, isSoftware ? 28 : 40)
  );
  const wavefrontSlots: WavefrontRingSlot[] = [];

  for (const side of ['left', 'right'] as const) {
    for (let i = 0; i < 4; i++) {
      const mat = registry.track(
        new THREE.MeshBasicMaterial({
          color: '#f5be4f',
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      const mesh = new THREE.Mesh(wavefrontRingGeo, mat);
      mesh.frustumCulled = false;
      root.add(mesh);
      wavefrontSlots.push({
        mesh,
        material: mat,
        speakerSide: side,
        phaseOffset: i / 4 + (side === 'right' ? 0.12 : 0)
      });
    }
  }

  // =========================================================================
  // 4. QRD-7 ACOUSTIC DIFFUSER CALIBRATION BEAMS & REFLECTION SHIMMER RINGS
  // =========================================================================
  const qrdBeamDefs: Array<{
    pts: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    bounceNormalRotY: number;
    phaseOffset: number;
  }> = [
    // Path 1: Left Speaker -> Left Wall QRD-7 Diffuser -> Tripod Measurement Mic
    {
      pts: [
        new THREE.Vector3(-1.38, 0.99, -1.94),
        new THREE.Vector3(-2.18, 1.30, -0.15),
        new THREE.Vector3(0.46, 1.05, 0.34)
      ],
      bounceNormalRotY: Math.PI / 2,
      phaseOffset: 0.0
    },
    // Path 2: Right Speaker -> Front Wall Right QRD-7 Diffuser -> Tripod Measurement Mic
    {
      pts: [
        new THREE.Vector3(1.38, 0.99, -1.94),
        new THREE.Vector3(0.92, 1.42, -2.92),
        new THREE.Vector3(0.46, 1.05, 0.34)
      ],
      bounceNormalRotY: 0,
      phaseOffset: 0.34
    },
    // Path 3: Left Speaker -> Front Wall Left QRD-7 Diffuser -> Sweet-Spot Chair
    {
      pts: [
        new THREE.Vector3(-1.38, 0.99, -1.94),
        new THREE.Vector3(-0.92, 1.42, -2.92),
        new THREE.Vector3(0.14, 1.04, 0.96)
      ],
      bounceNormalRotY: 0,
      phaseOffset: 0.67
    }
  ];

  const pulseSphereGeo = registry.track(new THREE.SphereGeometry(0.036, 12, 10));
  const bounceRingGeo = registry.track(new THREE.TorusGeometry(0.24, 0.011, 8, 32));
  const qrdBeams: QrdCalibrationBeamSlot[] = [];

  for (const def of qrdBeamDefs) {
    const curve = new THREE.CatmullRomCurve3(def.pts, false, 'centripetal', 0.15);
    const tubeGeo = registry.track(
      new THREE.TubeGeometry(curve, isSoftware ? 24 : 36, 0.010, 6, false)
    );
    const tubeMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    tubeMesh.frustumCulled = false;
    root.add(tubeMesh);

    const pulseMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: '#a5f3fc',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    const pulseMesh = new THREE.Mesh(pulseSphereGeo, pulseMat);
    pulseMesh.frustumCulled = false;
    root.add(pulseMesh);

    const bounceRingMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: '#06b6d4',
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.NormalBlending
      })
    );
    const bounceRing = new THREE.Mesh(bounceRingGeo, bounceRingMat);
    bounceRing.position.copy(def.pts[1]);
    bounceRing.rotation.y = def.bounceNormalRotY;
    bounceRing.frustumCulled = false;
    root.add(bounceRing);

    qrdBeams.push({
      curve,
      tubeMesh,
      tubeMat,
      pulseMesh,
      pulseMat,
      bounceRing,
      bounceRingMat,
      phaseOffset: def.phaseOffset
    });
  }

  // =========================================================================
  // 5. 360-DEGREE HRTF BINAURAL ORBITING RINGS (Sweet-Spot Head Envelope)
  // =========================================================================
  const hrtfGroup = new THREE.Group();
  hrtfGroup.name = 'hrtf-binaural-spatial-orbit';
  hrtfGroup.position.set(0.18, 1.06, 1.08);
  root.add(hrtfGroup);

  const hrtfRingGeo = registry.track(
    new THREE.TorusGeometry(0.62, 0.0085, 8, isSoftware ? 32 : 48)
  );
  const hrtfRingMats: THREE.MeshBasicMaterial[] = [];
  const hrtfRings: THREE.Mesh[] = [];
  const hrtfTilts: Array<[number, number]> = [
    [Math.PI / 2, 0],
    [Math.PI / 2 + 0.44, 0.35],
    [Math.PI / 2 - 0.44, -0.35]
  ];
  const hrtfColors = ['#38bdf8', '#f5b841', '#34d399'];

  for (let i = 0; i < 3; i++) {
    const rMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: hrtfColors[i],
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    const rMesh = new THREE.Mesh(hrtfRingGeo, rMat);
    rMesh.rotation.set(hrtfTilts[i][0], 0, hrtfTilts[i][1]);
    rMesh.scale.setScalar(0.88 + i * 0.14);
    rMesh.frustumCulled = false;
    hrtfGroup.add(rMesh);
    hrtfRings.push(rMesh);
    hrtfRingMats.push(rMat);
  }

  const hrtfOrbGeo = registry.track(new THREE.SphereGeometry(0.036, 12, 10));
  const hrtfOrbMats = [
    registry.track(
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    ),
    registry.track(
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    )
  ];
  const hrtfOrbs = hrtfOrbMats.map((m) => {
    const orb = new THREE.Mesh(hrtfOrbGeo, m);
    orb.frustumCulled = false;
    hrtfGroup.add(orb);
    return orb;
  });

  // =========================================================================
  // Pre-allocated Scratch Objects & Smooth Blend State (ZERO loop allocations)
  // =========================================================================
  const scratchSrc = new THREE.Vector3();
  const scratchDst = new THREE.Vector3();
  const scratchPos = new THREE.Vector3();
  const scratchColorTarget = new THREE.Color();
  const scratchSecondaryTarget = new THREE.Color();
  const curAccentColor = new THREE.Color('#eab308');
  const curSecondaryColor = new THREE.Color('#f59e0b');
  const goldCol = new THREE.Color('#f5be4f');
  const cyanCol = new THREE.Color('#22d3ee');
  const skyCol = new THREE.Color('#38bdf8');
  const emeraldCol = new THREE.Color('#10b981');

  let curQrdIntensity = 0.16;
  let curHrtfIntensity = 0.14;
  let curApprovalIntensity = 0.0;
  let curHeadNodAmp = 0.095;
  let curHeadYawBias = -0.08;
  let curFaderActivity = 0.42;
  let lastMeterPaintSec = -1;
  let lastPaintedPhase: AcousticsActivityPhaseId | null = null;

  const inspectTargets: THREE.Object3D[] = [masteringStationGroup, tripodMicGroup];

  const wrap01 = (v: number): number => {
    const m = v % 1;
    return m < 0 ? m + 1 : m;
  };

  const update = (input: LivingMasteringUpdateInput): void => {
    const dt = clampAnimationDt(input.rawDtSec);
    const t = Math.max(0, Number.isFinite(input.elapsedSec) ? input.elapsedSec : 0);
    const spec = getActivityPhaseSpec(input.phaseId);
    const blend = 1 - Math.exp(-Math.max(dt, 0.016) * 6.5);

    // Smoothly hide overlay beams during close-up speaker cutaway inspection
    const sceneVis = Math.max(0.0, 1.0 - input.cutawayFactor * 1.4);

    // Smoothly blend choreography weights & accent colors
    curQrdIntensity += (spec.qrdBeamIntensity - curQrdIntensity) * blend;
    curHrtfIntensity += (spec.hrtfOrbitIntensity - curHrtfIntensity) * blend;
    curApprovalIntensity += (spec.approvalHaloIntensity - curApprovalIntensity) * blend;
    curHeadNodAmp += (spec.headNodAmp - curHeadNodAmp) * blend;
    curHeadYawBias += (spec.headYawBias - curHeadYawBias) * blend;
    curFaderActivity += (spec.faderActivity - curFaderActivity) * blend;

    scratchColorTarget.set(spec.accentHex);
    scratchSecondaryTarget.set(spec.secondaryHex);
    curAccentColor.lerp(scratchColorTarget, blend);
    curSecondaryColor.lerp(scratchSecondaryTarget, blend);

    consoleAccentMat.color.copy(curAccentColor);
    faderGlowMat.color.copy(curSecondaryColor);

    // -----------------------------------------------------------------------
    // A. Chief Mastering Audio Engineer Natural Life Animation
    // -----------------------------------------------------------------------
    const breathe = Math.sin(t * 1.95);
    torsoPivot.position.y = 0.56 + breathe * 0.007;
    torsoPivot.rotation.x = 0.045 + Math.sin(t * 1.1) * 0.018 - curApprovalIntensity * 0.03;
    torsoPivot.rotation.z = Math.sin(t * 0.85) * 0.018;

    // Expressive head nod + subtle scanning gaze toward soundstage / QRD / tripod mic
    const nodFreq = input.phaseId === 'master-signoff' ? 3.1 : 2.35;
    headPivot.rotation.x =
      0.04 + Math.sin(t * nodFreq) * curHeadNodAmp - curApprovalIntensity * 0.03;
    headPivot.rotation.y =
      curHeadYawBias +
      Math.sin(t * (input.phaseId === 'hrtf-spatial' ? 1.55 : 0.88)) *
        (input.phaseId === 'hrtf-spatial' ? 0.18 : 0.085);
    headPivot.rotation.z = Math.sin(t * 1.15) * 0.035;

    // Periodic natural eye blink (~every 3.8s, 140ms duration)
    const blinkCycle = t % 3.8;
    const blinkAmount =
      blinkCycle < 0.14 ? Math.sin((blinkCycle / 0.14) * Math.PI) : 0;
    const lidScaleY = 0.22 + blinkAmount * 0.88;
    for (let i = 0; i < upperLids.length; i++) {
      upperLids[i].scale.y = lidScaleY;
    }

    // Subtle expressive eyebrow lift during QRD focus & Master Sign-Off smile
    const browLift = curApprovalIntensity * 0.0055 + Math.sin(t * 1.4) * 0.0015;
    for (let i = 0; i < browMeshes.length; i++) {
      browMeshes[i].position.y = headCenterY + 0.039 + browLift;
    }

    // Motorized 8-channel faders sliding smoothly in sync with engineer's hands
    for (let ch = 0; ch < faderCaps.length; ch++) {
      const faderNorm =
        input.phaseId === 'master-signoff'
          ? 0.68 + Math.sin(ch * 0.6) * 0.04
          : input.phaseId === 'qrd-sweep'
            ? 0.48 + Math.sin(t * 2.9 - ch * 0.65) * 0.36
            : input.phaseId === 'hrtf-spatial'
              ? 0.54 + Math.cos(t * 2.1 + ch * 0.78) * 0.28
              : 0.58 + Math.sin(t * 1.5 + ch * 0.55) * 0.18;
      const clamped = Math.min(
        0.92,
        Math.max(0.10, 0.55 + (faderNorm - 0.55) * (0.35 + curFaderActivity * 0.65))
      );
      faderCaps[ch].position.z = -0.092 + clamped * 0.148;
    }

    // Rotate master stepped rotary dial subtly
    masterDial.rotation.y = Math.sin(t * 1.35) * (0.35 + curFaderActivity * 0.45);

    // Left Arm: smoothly sweeps across console fader channels 1-4
    const leftSweep = Math.sin(t * (1.5 + curFaderActivity * 1.4));
    leftArm.shoulderPivot.rotation.x = -0.18 - curFaderActivity * 0.08 + leftSweep * 0.05;
    leftArm.shoulderPivot.rotation.z = -0.08 + leftSweep * 0.06;
    leftArm.elbowPivot.rotation.x = -0.04 - Math.abs(leftSweep) * 0.06;
    leftArm.handGroup.position.z = 0.25 + leftSweep * (0.025 + curFaderActivity * 0.03);

    // Right Arm: trims faders/rotary dial in Phases 1-3, lifts into assured approval gesture in Phase 4
    const rightSweep = Math.cos(t * (1.7 + curFaderActivity * 1.5));
    const approve = curApprovalIntensity;
    rightArm.shoulderPivot.rotation.x =
      (-0.18 - curFaderActivity * 0.07 + rightSweep * 0.05) * (1 - approve) +
      (-0.52 + Math.sin(t * 2.6) * 0.05) * approve;
    rightArm.shoulderPivot.rotation.z =
      (0.08 - rightSweep * 0.06) * (1 - approve) + 0.18 * approve;
    rightArm.elbowPivot.rotation.x =
      (-0.04 - Math.abs(rightSweep) * 0.05) * (1 - approve) + (-0.58) * approve;
    rightArm.handGroup.position.z =
      (0.25 + rightSweep * (0.025 + curFaderActivity * 0.03)) * (1 - approve) + 0.24 * approve;
    rightArm.handGroup.rotation.z = approve * 0.85;
    rightArm.thumb.rotation.z = -0.48 * (1 - approve) + 0.12 * approve;

    // Periodic crisp Canvas2D RTA/VU Meter redraw (~6 Hz GPU / ~3 Hz SW, zero lag)
    if (
      lastPaintedPhase !== input.phaseId ||
      t - lastMeterPaintSec >= (isSoftware ? 0.35 : 0.16)
    ) {
      lastMeterPaintSec = t;
      lastPaintedPhase = input.phaseId;
      const vuL = Math.min(0.96, 0.56 + input.audioDrive * 0.25 + Math.sin(t * 4.8) * 0.14);
      const vuR = Math.min(0.96, 0.56 + input.audioDrive * 0.25 + Math.sin(t * 4.8 + 0.7) * 0.14);
      paintConsoleMeterCanvas(
        meterCanvas,
        spec.accentHex,
        spec.secondaryHex,
        spec.badgeEn,
        vuL,
        vuR,
        t
      );
      meterTex.needsUpdate = true;
    }

    // Master Sign-Off Emerald Desk Halo
    const haloPulse = 0.78 + 0.22 * Math.sin(t * 3.4);
    deskHaloMat.opacity = curApprovalIntensity * 0.62 * haloPulse * sceneVis;
    deskApprovalHalo.scale.setScalar(1.0 + Math.sin(t * 2.2) * 0.04 * curApprovalIntensity);

    // -----------------------------------------------------------------------
    // B. Tripod Measurement Microphone & Room-Correction Rings
    // -----------------------------------------------------------------------
    const micTargetX = input.listener.x + 0.30;
    const micTargetZ = input.listener.z - 0.58;
    tripodMicGroup.position.x += (micTargetX - tripodMicGroup.position.x) * blend;
    tripodMicGroup.position.z += (micTargetZ - tripodMicGroup.position.z) * blend;

    const micRingColor =
      input.phaseId === 'qrd-sweep'
        ? cyanCol
        : input.phaseId === 'hrtf-spatial'
          ? skyCol
          : emeraldCol;
    micCapsuleMat.color.copy(micRingColor);
    micFloorHaloMat.color.copy(micRingColor);
    micFloorHaloMat.opacity =
      (0.14 + curApprovalIntensity * 0.52 + curQrdIntensity * 0.22) * haloPulse * sceneVis;

    for (let i = 0; i < micFeedbackRings.length; i++) {
      const slot = micFeedbackRings[i];
      const u = wrap01(t * (0.45 + curQrdIntensity * 0.35) + slot.phase);
      const scale = 0.38 + u * 1.55;
      slot.mesh.scale.setScalar(scale);
      slot.mesh.position.z = -0.20 + u * 0.05;
      slot.mat.color.copy(micRingColor);
      slot.mat.opacity =
        Math.sin(u * Math.PI) *
        (0.42 + curQrdIntensity * 0.32 + curApprovalIntensity * 0.34) *
        sceneVis;
    }

    // -----------------------------------------------------------------------
    // C. Live Glowing Soundstage Wavefront Rings (Speakers -> Sweet-Spot)
    // -----------------------------------------------------------------------
    const waveColor =
      input.phaseId === 'qrd-sweep'
        ? cyanCol
        : input.phaseId === 'hrtf-spatial'
          ? skyCol
          : input.phaseId === 'master-signoff'
            ? emeraldCol
            : goldCol;

    const waveSpeed =
      input.phaseId === 'qrd-sweep'
        ? 0.42
        : input.phaseId === 'hrtf-spatial'
          ? 0.34
          : 0.26;
    const daylightGain = 1.0 - input.daylightFactor * 0.22;

    for (let i = 0; i < wavefrontSlots.length; i++) {
      const slot = wavefrontSlots[i];
      const spk = slot.speakerSide === 'left' ? input.leftSpeaker : input.rightSpeaker;
      const u = wrap01(t * waveSpeed + slot.phaseOffset);

      scratchSrc.set(spk.x, 0.94, spk.z + 0.22);
      scratchDst.set(
        input.listener.x * 0.72 + (slot.speakerSide === 'left' ? -0.10 : 0.14),
        0.96,
        input.listener.z - 0.24
      );
      scratchPos.lerpVectors(scratchSrc, scratchDst, u);
      slot.mesh.position.copy(scratchPos);
      slot.mesh.lookAt(scratchDst);

      const scale = 0.28 + u * 1.08;
      slot.mesh.scale.setScalar(scale);

      const env = Math.sin(u * Math.PI);
      slot.material.color.copy(
        input.phaseId === 'hrtf-spatial' && slot.speakerSide === 'right' ? goldCol : waveColor
      );
      slot.material.opacity = env * (0.38 + input.audioDrive * 0.18) * daylightGain * sceneVis;
      slot.mesh.visible = slot.material.opacity > 0.02;
    }

    // -----------------------------------------------------------------------
    // D. QRD-7 Diffuser Calibration Beams & Bounce Shimmer Rings
    // -----------------------------------------------------------------------
    const beamColor = input.phaseId === 'master-signoff' ? emeraldCol : cyanCol;
    const beamActive = curQrdIntensity * sceneVis;

    for (let i = 0; i < qrdBeams.length; i++) {
      const b = qrdBeams[i];
      const u = Math.min(
        0.9999,
        Math.max(0.0001, wrap01(t * (0.45 + curQrdIntensity * 0.35) + b.phaseOffset))
      );
      b.curve.getPointAt(u, scratchPos);
      b.pulseMesh.position.copy(scratchPos);

      b.tubeMat.color.copy(beamColor);
      b.tubeMat.opacity = beamActive * 0.44 * daylightGain;
      b.tubeMesh.visible = b.tubeMat.opacity > 0.02;

      b.pulseMat.color.copy(beamColor);
      b.pulseMat.opacity = beamActive * 0.92;
      b.pulseMesh.scale.setScalar(0.75 + 0.45 * Math.sin(u * Math.PI));
      b.pulseMesh.visible = b.pulseMat.opacity > 0.03;

      const hitDist = Math.abs(u - 0.5);
      const hitWave = Math.max(0, 1.0 - hitDist * 4.5);
      b.bounceRing.scale.setScalar(0.60 + (1.0 - hitWave) * 0.85);
      b.bounceRingMat.color.copy(beamColor);
      b.bounceRingMat.opacity = beamActive * (0.38 + hitWave * 0.54) * daylightGain;
      b.bounceRing.visible = b.bounceRingMat.opacity > 0.02;
    }

    // -----------------------------------------------------------------------
    // E. 360-Degree HRTF Binaural Spatial Orbit Rings
    // -----------------------------------------------------------------------
    hrtfGroup.position.set(input.listener.x, 1.06, input.listener.z);
    const hrtfVis = curHrtfIntensity * sceneVis;
    hrtfGroup.visible = hrtfVis > 0.025;

    if (hrtfGroup.visible) {
      hrtfGroup.rotation.y = t * 0.72;
      for (let i = 0; i < hrtfRings.length; i++) {
        hrtfRings[i].rotation.z = hrtfTilts[i][1] + Math.sin(t * 0.9 + i) * 0.14;
        hrtfRingMats[i].opacity = hrtfVis * (i === 0 ? 0.62 : 0.46) * daylightGain;
      }

      const orbAngleA = t * 1.85;
      const orbAngleB = orbAngleA + Math.PI;
      hrtfOrbs[0].position.set(
        Math.cos(orbAngleA) * 0.58,
        Math.sin(orbAngleA * 2) * 0.14,
        Math.sin(orbAngleA) * 0.58
      );
      hrtfOrbs[1].position.set(
        Math.cos(orbAngleB) * 0.64,
        Math.cos(orbAngleB * 2) * 0.16,
        Math.sin(orbAngleB) * 0.64
      );
      hrtfOrbMats[0].opacity = hrtfVis * 0.92;
      hrtfOrbMats[1].opacity = hrtfVis * 0.92;
    }
  };

  return {
    root,
    masteringStationGroup,
    tripodMicGroup,
    inspectTargets,
    update
  };
}
