import React, { memo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { FINISH_OPTIONS, type FinishId } from '../data/catalog';
import {
  CHAMBER_DIMENSIONS,
  traceAcousticRays3D,
  type Vec3,
  type WallTreatments
} from '../engines/acousticRayTracerEngine';
import type { AcousticsActivityPhaseId } from '../engines/acousticsActivityDirector';
import { getSharedAudioEngine } from '../engines/audioEngine';
import {
  createAcousticTimberCoveMaterial,
  createAcousticWavefrontMaterial,
  createRayBounceRibbonMaterial,
  createSanctuaryBackdropMaterial
} from '../graphics/aetherSanctuaryShaders';
import { buildLivingMasteringActors } from '../graphics/livingMasteringActors';
import {
  buildBatchedRayRibbonGeometry,
  buildPrecisionAetherOneMonitor,
  buildReferenceDacCredenza,
  buildSanctuaryArchitectureAndTreatment,
  buildSculptedSweetSpotLoungeChair,
  createSanctuaryAuxStageMeshes
} from '../graphics/sanctuaryGeometryBuilders';
import {
  DisposableRegistry,
  createAcousticFabricPbrStack,
  createDualSanctuaryPmrem,
  createGrade5TitaniumPbrStack,
  createTimberPbrStack,
  createWaveguideGrilleTexture,
  paintLaserSpecPlateCanvas
} from '../graphics/sanctuaryPbrAndPmrem';
import { ClientPerfTelemetryGuard } from '../telemetry/clientPerfTelemetryGuard';
import type { HeroStageModeId, StudioLightingMood } from '../types/studio';

declare global {
  interface Window {
    __TVT_STAGE_METRICS__?: Record<string, unknown>;
  }
}

export interface AetherSanctuary3DProps {
  stageMode: HeroStageModeId;
  lightingMood: StudioLightingMood;
  finishId: FinishId;
  engravingText: string;
  modeFreqHz: 63 | 85 | 125;
  wallTreatment: boolean;
  autoEqEnabled: boolean;
  sweetSpotLocked: boolean;
  activityPhaseId?: AcousticsActivityPhaseId;
  zoomOffset: number;
  onZoomOffsetChange?: (updater: (prev: number) => number) => void;
  fpsPillTargetRef?: React.RefObject<HTMLElement | null>;
  hoverReadoutTargetRef?: React.RefObject<HTMLElement | null>;
}

interface CameraPose {
  readonly pos: [number, number, number];
  readonly target: [number, number, number];
}

const CAMERA_POSES: Record<HeroStageModeId, CameraPose> = {
  sanctuary: {
    pos: [2.46, 1.66, 3.18],
    target: [-0.08, 0.76, -1.32]
  },
  daylight: {
    pos: [2.16, 1.82, 3.04],
    target: [-0.14, 0.80, -1.24]
  },
  cutaway: {
    pos: [0.84, 0.84, -0.38],
    target: [1.24, 0.68, -1.96]
  },
  modes: {
    pos: [2.18, 2.58, 2.86],
    target: [-0.10, 0.42, -0.68]
  },
  treated: {
    pos: [2.66, 2.32, 2.94],
    target: [-0.28, 0.90, -1.08]
  }
};

const ROOM_DIMS = CHAMBER_DIMENSIONS;
const DEFAULT_LEFT_SPK: Vec3 = { x: -1.42, y: 0.98, z: -2.02 };
const DEFAULT_RIGHT_SPK: Vec3 = { x: 1.42, y: 0.98, z: -2.02 };
const CARDAS_LEFT_SPK: Vec3 = { x: -1.32, y: 0.98, z: -1.78 };
const CARDAS_RIGHT_SPK: Vec3 = { x: 1.32, y: 0.98, z: -1.78 };
const DEFAULT_LISTENER: Vec3 = { x: 0.18, y: 1.05, z: 1.08 };
const CARDAS_LISTENER: Vec3 = { x: 0.0, y: 1.05, z: 0.88 };

const SOFTWARE_GPU_RE =
  /swiftshader|llvmpipe|softpipe|mesa\s+offscreen|microsoft\s+basic\s+render|virtualbox|vmware|swrast/i;
const INTEGRATED_GPU_RE =
  /intel|iris|uhd|vega|radeon\s+graphics|apple\s+m/i;

const DPR_STEPS = [1.5, 1.25, 1.0, 0.85] as const;

interface GpuHardwareProfile {
  isSoftware: boolean;
  maxDpr: number;
}

let cachedGpuProfile: GpuHardwareProfile | null = null;

function classifyGlStrings(rendererStr: string, vendorStr: string): GpuHardwareProfile {
  const combined = `${rendererStr} ${vendorStr}`;
  if (SOFTWARE_GPU_RE.test(combined)) {
    return { isSoftware: true, maxDpr: 0.85 };
  }
  if (INTEGRATED_GPU_RE.test(combined)) {
    return { isSoftware: false, maxDpr: 1.25 };
  }
  return { isSoftware: false, maxDpr: 1.5 };
}

function probeGpuProfile(): GpuHardwareProfile {
  if (cachedGpuProfile) return cachedGpuProfile;
  if (typeof document === 'undefined') {
    return { isSoftware: true, maxDpr: 0.85 };
  }
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const gl =
      (probe.getContext('webgl2', { powerPreference: 'high-performance' }) as
        | WebGL2RenderingContext
        | null) ??
      (probe.getContext('webgl', { powerPreference: 'high-performance' }) as
        | WebGLRenderingContext
        | null);
    if (!gl) {
      cachedGpuProfile = { isSoftware: true, maxDpr: 0.85 };
      return cachedGpuProfile;
    }
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    const vendorStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) ?? '')
      : String(gl.getParameter(gl.VENDOR) ?? '');
    cachedGpuProfile = classifyGlStrings(rendererStr, vendorStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return cachedGpuProfile;
  } catch {
    cachedGpuProfile = { isSoftware: false, maxDpr: 1.25 };
    return cachedGpuProfile;
  }
}

function collectCustomShaderAndTextureStats(scene: THREE.Scene): {
  shaders: string[];
  pbrCount: number;
} {
  const shaderSet = new Set<string>();
  const texSet = new Set<THREE.Texture>();

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const tag = m.userData?.tvtCustomShader;
      if (typeof tag === 'string' && tag.length > 0) {
        shaderSet.add(tag);
      }
      const pbrArr = m.userData?.pbrTextures;
      if (Array.isArray(pbrArr)) {
        for (const t of pbrArr) {
          if (t && typeof t === 'object') texSet.add(t as THREE.Texture);
        }
      }
      const std = m as THREE.MeshStandardMaterial;
      if (std.map) texSet.add(std.map);
      if (std.normalMap) texSet.add(std.normalMap);
      if (std.roughnessMap) texSet.add(std.roughnessMap);
      if (std.metalnessMap) texSet.add(std.metalnessMap);
    }
  });

  return {
    shaders: Array.from(shaderSet),
    pbrCount: texSet.size
  };
}

export const AetherSanctuary3D: React.FC<AetherSanctuary3DProps> = memo(function AetherSanctuary3D({
  stageMode,
  lightingMood,
  finishId,
  engravingText,
  modeFreqHz,
  wallTreatment,
  autoEqEnabled,
  sweetSpotLocked,
  activityPhaseId = 'sweet-spot-listen',
  zoomOffset,
  onZoomOffsetChange,
  fpsPillTargetRef,
  hoverReadoutTargetRef
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    stageMode,
    lightingMood,
    finishId,
    engravingText,
    modeFreqHz,
    wallTreatment,
    autoEqEnabled,
    sweetSpotLocked,
    activityPhaseId,
    zoomOffset
  });

  stateRef.current = {
    stageMode,
    lightingMood,
    finishId,
    engravingText,
    modeFreqHz,
    wallTreatment,
    autoEqEnabled,
    sweetSpotLocked,
    activityPhaseId,
    zoomOffset
  };

  const zoomCbRef = useRef(onZoomOffsetChange);
  zoomCbRef.current = onZoomOffsetChange;

  const rebuildRaysRef = useRef<(() => void) | null>(null);
  const updateAppearanceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildRaysRef.current?.();
  }, [wallTreatment, sweetSpotLocked, modeFreqHz]);

  useEffect(() => {
    updateAppearanceRef.current?.();
  }, [finishId, engravingText]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const probed = probeGpuProfile();
    const registry = new DisposableRegistry();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !probed.isSoftware,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const isWebGL2 =
      typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    let gpuProfile = probed;
    try {
      const dbg = gl?.getExtension?.('WEBGL_debug_renderer_info');
      const rStr = dbg && gl ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      const vStr = dbg && gl ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || '') : '';
      gpuProfile = classifyGlStrings(rStr, vStr);
    } catch {
      // Keep probed profile
    }
    const isSoftware = gpuProfile.isSoftware;
    const maxHardwareDpr = gpuProfile.maxDpr;

    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = isSoftware ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('data-stage-canvas', 'aether-sanctuary-webgl2');
    container.replaceChildren(canvas);

    const perfGuard = new ClientPerfTelemetryGuard({
      skipFirstN: 2,
      windowSize: 16,
      domUpdateStride: 2,
      tierLabel: isSoftware ? 'SW' : 'GPU'
    });
    if (fpsPillTargetRef?.current) {
      perfGuard.bindElement(fpsPillTargetRef.current);
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 16 / 10, 0.12, 60);

    // Pre-bake both Tokyo Sanctuary & Nordic Daylight Noon PMREM targets once (0 runtime rebuilds)
    const { sanctuaryTex, daylightTex } = createDualSanctuaryPmrem(renderer, registry, isSoftware);
    let activeEnvMood: StudioLightingMood | null = null;

    // 3-Point Architectural Lighting Rig — STRICTLY 0 PointLights!
    const hemiLight = new THREE.HemisphereLight('#ffe7c7', '#261b14', 0.65);
    scene.add(hemiLight);

    const shadowRes = isSoftware ? 512 : 1024;
    const keyLight = new THREE.DirectionalLight('#fff0db', 2.25);
    keyLight.position.set(3.8, 5.8, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.near = 0.8;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3.8;
    keyLight.shadow.camera.right = 3.8;
    keyLight.shadow.camera.top = 3.8;
    keyLight.shadow.camera.bottom = -3.8;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#b4d2ff', 0.92);
    rimLight.position.set(-4.2, 3.6, -2.8);
    rimLight.castShadow = false;
    scene.add(rimLight);

    const backdropMat = registry.track(createSanctuaryBackdropMaterial());
    const waveMat = registry.track(createAcousticWavefrontMaterial());
    const rayMat = registry.track(createRayBounceRibbonMaterial());
    const { backdropDome, pucksInstanced, waveMesh, rayMesh } = createSanctuaryAuxStageMeshes(
      registry,
      backdropMat,
      waveMat,
      rayMat,
      isSoftware
    );
    scene.add(backdropDome);

    // Procedural Tokyo/Nordic PBR Texture Foundry (128px on SwiftShader, 192px on GPU)
    const smokedOakPbr = createTimberPbrStack('smoked-oak', registry, 2.6, 2.6, isSoftware);
    const cedarWalnutPbr = createTimberPbrStack('cedar-walnut', registry, 2.2, 2.2, isSoftware);
    const nordicOakPbr = createTimberPbrStack('nordic-oak', registry, 1.8, 1.8, isSoftware);
    const titaniumPbr = createGrade5TitaniumPbrStack(registry, 2.0, 2.0, isSoftware);
    const fabricPbr = createAcousticFabricPbrStack(registry, 4.0, 4.0, isSoftware);
    const sharedGrilleTex = createWaveguideGrilleTexture(registry, isSoftware);

    const floorTimberMat = registry.track(
      createAcousticTimberCoveMaterial(smokedOakPbr, {
        tintHex: '#ccb59e',
        uvScale: [0.46, 0.46],
        shaderTag: 'AcousticTimberCoveGLSL'
      })
    );
    const coveTimberMat = registry.track(
      createAcousticTimberCoveMaterial(cedarWalnutPbr, {
        tintHex: '#e2c5a6',
        uvScale: [0.62, 0.62],
        shaderTag: 'AcousticTimberCoveGLSL'
      })
    );
    const nordicQrdMat = registry.track(
      createAcousticTimberCoveMaterial(nordicOakPbr, {
        tintHex: '#f5e6d3',
        uvScale: [0.85, 0.85],
        shaderTag: 'AcousticTimberCoveGLSL'
      })
    );

    const roomRig = buildSanctuaryArchitectureAndTreatment(
      smokedOakPbr,
      fabricPbr,
      floorTimberMat,
      coveTimberMat,
      nordicQrdMat,
      registry
    );
    scene.add(roomRig.group);

    const initState = stateRef.current;
    const leftMonitor = buildPrecisionAetherOneMonitor(
      initState.finishId,
      initState.engravingText,
      titaniumPbr,
      fabricPbr,
      registry,
      'Left Ch',
      sharedGrilleTex
    );
    const rightMonitor = buildPrecisionAetherOneMonitor(
      initState.finishId,
      initState.engravingText,
      titaniumPbr,
      fabricPbr,
      registry,
      'Right Ch',
      sharedGrilleTex
    );
    scene.add(leftMonitor.root);
    scene.add(rightMonitor.root);
    scene.add(pucksInstanced);

    const credenza = buildReferenceDacCredenza(smokedOakPbr, titaniumPbr, registry);
    credenza.position.set(0, 0, -2.52);
    scene.add(credenza);

    const loungeChair = buildSculptedSweetSpotLoungeChair(
      cedarWalnutPbr,
      fabricPbr,
      titaniumPbr,
      registry
    );
    loungeChair.position.set(DEFAULT_LISTENER.x, 0, DEFAULT_LISTENER.z);
    loungeChair.rotation.y = Math.PI + 0.08;
    scene.add(loungeChair);

    const livingActors = buildLivingMasteringActors(
      cedarWalnutPbr,
      titaniumPbr,
      fabricPbr,
      registry,
      isSoftware
    );
    scene.add(livingActors.root);

    scene.add(waveMesh);
    scene.add(rayMesh);

    const rayGeoCache = new Map<string, THREE.BufferGeometry>();
    const puckDummy = new THREE.Object3D();
    let shadowDirty = true;
    let shadowDebounceTimer = 0;
    let isMountedReady = false;
    let lastSpeakerPlacementKey = '';

    const syncSpeakerPositionsAndRays = (): void => {
      const st = stateRef.current;
      const lPos = st.sweetSpotLocked ? CARDAS_LEFT_SPK : DEFAULT_LEFT_SPK;
      const rPos = st.sweetSpotLocked ? CARDAS_RIGHT_SPK : DEFAULT_RIGHT_SPK;
      const listPos = st.sweetSpotLocked ? CARDAS_LISTENER : DEFAULT_LISTENER;

      const placementKey = st.sweetSpotLocked ? 'cardas' : 'default';
      if (placementKey !== lastSpeakerPlacementKey) {
        lastSpeakerPlacementKey = placementKey;
        leftMonitor.root.position.set(lPos.x, 0, lPos.z);
        rightMonitor.root.position.set(rPos.x, 0, rPos.z);
        leftMonitor.root.rotation.y = Math.atan2(listPos.x - lPos.x, listPos.z - lPos.z);
        rightMonitor.root.rotation.y = Math.atan2(listPos.x - rPos.x, listPos.z - rPos.z);

        loungeChair.position.set(listPos.x, 0, listPos.z);
        loungeChair.rotation.y = Math.PI + (st.sweetSpotLocked ? 0.0 : 0.08);

        let pIdx = 0;
        for (const spkPos of [lPos, rPos]) {
          for (const ox of [-0.135, 0.135]) {
            for (const oz of [-0.155, 0.155]) {
              puckDummy.position.set(spkPos.x + ox, 0.01, spkPos.z + oz);
              puckDummy.updateMatrix();
              pucksInstanced.setMatrixAt(pIdx++, puckDummy.matrix);
            }
          }
        }
        pucksInstanced.instanceMatrix.needsUpdate = true;

        floorTimberMat.uniforms.uLeftSpkXZ.value.set(lPos.x, lPos.z);
        floorTimberMat.uniforms.uRightSpkXZ.value.set(rPos.x, rPos.z);
        floorTimberMat.uniforms.uChairXZ.value.set(listPos.x, listPos.z);

        waveMat.uniforms.uLeftSpk.value.set(lPos.x, lPos.z);
        waveMat.uniforms.uRightSpk.value.set(rPos.x, rPos.z);
        waveMat.uniforms.uListenerXZ.value.set(listPos.x, listPos.z);

        if (isMountedReady) {
          if (shadowDebounceTimer !== 0) window.clearTimeout(shadowDebounceTimer);
          shadowDebounceTimer = window.setTimeout(() => {
            shadowDebounceTimer = 0;
            shadowDirty = true;
          }, 180);
        }
      }

      const rayKey = `${st.wallTreatment ? 1 : 0}:${st.sweetSpotLocked ? 1 : 0}:${st.modeFreqHz}`;
      let cachedGeo = rayGeoCache.get(rayKey);
      if (!cachedGeo) {
        const walls: WallTreatments = st.wallTreatment
          ? {
              front: 'OAK_QRD_DIFFUSER',
              left: 'OAK_QRD_DIFFUSER',
              right: 'BROADBAND_ABSORBER',
              rear: 'CORNER_BASS_TRAP'
            }
          : {
              front: 'BARE_CONCRETE',
              left: 'BARE_CONCRETE',
              right: 'BARE_CONCRETE',
              rear: 'BARE_CONCRETE'
            };

        const traced = traceAcousticRays3D({
          dimensions: ROOM_DIMS,
          leftSpeaker: lPos,
          rightSpeaker: rPos,
          listener: listPos,
          walls,
          modeFreqHz: st.modeFreqHz
        });

        cachedGeo = registry.track(buildBatchedRayRibbonGeometry(traced, isSoftware ? 16 : 22));
        rayGeoCache.set(rayKey, cachedGeo);
      }
      if (rayMesh.geometry !== cachedGeo) {
        rayMesh.geometry = cachedGeo;
      }
    };

    let lastFinishApplied: FinishId | null = null;
    let lastPlateKey = '';
    let plateDebounceTimer = 0;

    const paintPlatesNow = () => {
      const st = stateRef.current;
      const key = `${st.finishId}|${st.engravingText}`;
      if (key === lastPlateKey) return;
      lastPlateKey = key;
      for (const mon of [leftMonitor, rightMonitor]) {
        paintLaserSpecPlateCanvas(mon.plateCanvas, st.engravingText, st.finishId);
        mon.plateTexture.needsUpdate = true;
      }
    };

    const syncFinishAndEngraving = (): void => {
      const st = stateRef.current;
      if (lastFinishApplied !== st.finishId) {
        lastFinishApplied = st.finishId;
        const spec = FINISH_OPTIONS[st.finishId];
        for (const mon of [leftMonitor, rightMonitor]) {
          mon.cabinetMaterial.uniforms.uBaseColor.value.set(spec.pbr.bodyColor);
          mon.cabinetMaterial.uniforms.uAccentColor.value.set(spec.pbr.accentColor);
          mon.cabinetMaterial.uniforms.uMetalness.value = spec.pbr.metalness;
          mon.cabinetMaterial.uniforms.uRoughness.value = spec.pbr.roughness;
          mon.accentMaterial.color.set(spec.pbr.accentColor);
        }
      }
      if (!isMountedReady) {
        paintPlatesNow();
      } else if (`${st.finishId}|${st.engravingText}` !== lastPlateKey) {
        if (plateDebounceTimer !== 0) window.clearTimeout(plateDebounceTimer);
        plateDebounceTimer = window.setTimeout(() => {
          plateDebounceTimer = 0;
          paintPlatesNow();
        }, 150);
      }
    };

    rebuildRaysRef.current = syncSpeakerPositionsAndRays;
    updateAppearanceRef.current = syncFinishAndEngraving;
    syncSpeakerPositionsAndRays();
    syncFinishAndEngraving();

    const staticAssetStats = collectCustomShaderAndTextureStats(scene);

    // Cached canvas bounds (updated in ResizeObserver + passive scroll/resize — NEVER in pointermove)
    let cachedRect = { left: 0, top: 0, width: 960, height: 624 };
    const refreshCachedRect = (): void => {
      const r = container.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        cachedRect = { left: r.left, top: r.top, width: r.width, height: r.height };
      }
    };

    // Interactive Orbit & Throttled Hover Inspection (>= 55ms, skipped during drag)
    let isDragging = false;
    let prevPtrX = 0;
    let prevPtrY = 0;
    let orbitAzimuthOffset = 0;
    let orbitElevationOffset = 0;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let lastHoverRayMs = 0;
    let lastHoverLabel = '';

    const inspectTargets: THREE.Object3D[] = [
      ...livingActors.inspectTargets,
      leftMonitor.root,
      rightMonitor.root,
      credenza,
      loungeChair,
      roomRig.group
    ];

    const onPointerDown = (e: PointerEvent): void => {
      if (e.button !== 0) return;
      refreshCachedRect();
      isDragging = true;
      prevPtrX = e.clientX;
      prevPtrY = e.clientY;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer events
      }
    };

    const onPointerMove = (e: PointerEvent): void => {
      if (isDragging) {
        const dx = e.clientX - prevPtrX;
        const dy = e.clientY - prevPtrY;
        prevPtrX = e.clientX;
        prevPtrY = e.clientY;
        orbitAzimuthOffset = Math.max(-0.85, Math.min(0.85, orbitAzimuthOffset - dx * 0.0045));
        orbitElevationOffset = Math.max(-0.32, Math.min(0.45, orbitElevationOffset + dy * 0.0035));
        return;
      }

      const now = performance.now();
      if (now - lastHoverRayMs < 55 || !hoverReadoutTargetRef?.current) return;
      lastHoverRayMs = now;
      if (cachedRect.width <= 0 || cachedRect.height <= 0) return;

      pointerNdc.x = ((e.clientX - cachedRect.left) / cachedRect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - cachedRect.top) / cachedRect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(inspectTargets, true);
      let label = '';
      for (const hit of hits) {
        if (!hit.object.visible) continue;
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (typeof cur.userData?.inspectLabel === 'string') {
            label = cur.userData.inspectLabel;
            break;
          }
          cur = cur.parent;
        }
        if (label) break;
      }
      if (label && label !== lastHoverLabel) {
        lastHoverLabel = label;
        hoverReadoutTargetRef.current.textContent = label;
      }
    };

    const stopDragging = (e: PointerEvent): void => {
      if (!isDragging) return;
      isDragging = false;
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore synthetic pointer events
      }
    };

    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        return;
      }
      e.preventDefault();
      const step = e.deltaY > 0 ? 0.22 : -0.22;
      zoomCbRef.current?.((prev) => Math.max(-1.35, Math.min(1.65, Number((prev + step).toFixed(3)))));
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', stopDragging);
    canvas.addEventListener('pointercancel', stopDragging);
    container.addEventListener('wheel', onWheel, { passive: false });

    // Dirty-guarded ResizeObserver + smooth hardware adaptive DPR step-down
    let lastW = 0;
    let lastH = 0;
    const nativeInitDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    let currentDpr = Math.min(nativeInitDpr, maxHardwareDpr);
    let lastAppliedDpr = 0;
    let slowHwFrameStreak = 0;
    let swFallbackStreak = 0;
    let effectiveSoftwarePacing = isSoftware;

    const syncViewportSize = (): void => {
      refreshCachedRect();
      const w = Math.max(1, Math.round(cachedRect.width));
      const h = Math.max(1, Math.round(cachedRect.height));
      const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      currentDpr = Math.min(currentDpr, Math.min(nativeDpr, maxHardwareDpr));
      if (w === lastW && h === lastH && currentDpr === lastAppliedDpr) return;
      lastW = w;
      lastH = h;
      lastAppliedDpr = currentDpr;
      renderer.setPixelRatio(currentDpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = camera.aspect < 0.95 ? 50 : 40;
      camera.updateProjectionMatrix();
      shadowDirty = true;
    };
    syncViewportSize();

    const resizeObserver = new ResizeObserver(() => {
      syncViewportSize();
    });
    resizeObserver.observe(container);
    window.addEventListener('resize', syncViewportSize);

    // Camera & Animation Interpolation State
    const initPose = CAMERA_POSES[initState.stageMode];
    const camPos = new THREE.Vector3(...initPose.pos);
    const camTarget = new THREE.Vector3(...initPose.target);
    const desiredPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    const camOffset = new THREE.Vector3();

    let daylightAnim =
      initState.lightingMood === 'daylight' || initState.stageMode === 'daylight' ? 1 : 0;
    let cutawayAnim = initState.stageMode === 'cutaway' ? 1 : 0;
    let treatAnim = initState.wallTreatment || initState.stageMode === 'treated' ? 1 : 0;
    let pillBound = Boolean(fpsPillTargetRef?.current);

    // 5-Ray Hero Line-of-Sight Stencil State (Rule 13, cached when camera/mode stationary)
    const losRaycaster = new THREE.Raycaster();
    const losDir = new THREE.Vector3();
    const losTargets = [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3()
    ];
    const losObstacles: THREE.Object3D[] = [roomRig.group, loungeChair];
    let heroLineOfSightClear = true;
    let heroLineOfSightRatio = 1.0;
    let losFrameCounter = 0;

    const evaluateHeroLineOfSight = (): void => {
      const st = stateRef.current;
      const lPos = st.sweetSpotLocked ? CARDAS_LEFT_SPK : DEFAULT_LEFT_SPK;
      const rPos = st.sweetSpotLocked ? CARDAS_RIGHT_SPK : DEFAULT_RIGHT_SPK;

      if (st.stageMode === 'cutaway') {
        losTargets[0].set(rPos.x, 0.99, rPos.z + 0.14);
        losTargets[1].set(rPos.x, 0.76, rPos.z + 0.14);
        losTargets[2].set(rPos.x, 0.47, rPos.z + 0.14);
        losTargets[3].set(rPos.x - 0.08, 0.72, rPos.z + 0.10);
        losTargets[4].set(rPos.x + 0.08, 0.72, rPos.z + 0.10);
      } else {
        losTargets[0].set(lPos.x, 0.96, lPos.z + 0.15);
        losTargets[1].set(lPos.x, 0.56, lPos.z + 0.15);
        losTargets[2].set(0, 0.44, -2.32);
        losTargets[3].set(rPos.x, 0.56, rPos.z + 0.15);
        losTargets[4].set(rPos.x, 0.96, rPos.z + 0.15);
      }

      let clearCount = 0;
      for (let i = 0; i < 5; i++) {
        losDir.subVectors(losTargets[i], camera.position);
        const dist = losDir.length();
        if (dist <= 0.05) {
          clearCount++;
          continue;
        }
        losDir.divideScalar(dist);
        losRaycaster.set(camera.position, losDir);
        losRaycaster.far = Math.max(0.1, dist - 0.16);
        const hits = losRaycaster.intersectObjects(losObstacles, true);
        if (hits.length === 0) {
          clearCount++;
        }
      }
      heroLineOfSightRatio = Number((clearCount / 5).toFixed(2));
      heroLineOfSightClear = heroLineOfSightRatio >= 0.6;
    };

    // WebGL2 Non-Blocking Fence Sync + IO Pause + Modal Pause + 220ms Scroll-Burst Yield + 130ms SwiftShader Pacing
    let pendingFence: WebGLSync | null = null;
    let fenceIssuedAt = 0;
    let fenceDefers = 0;
    let renderedFramesCount = 0;
    let rafId = 0;
    let timeoutId = 0;
    let disposed = false;
    let isInView = true;
    let externalPaused = false;
    let scrollingUntilMs = 0;
    let prevNow = performance.now();
    const startTime = prevNow;
    const sharedAudio = getSharedAudioEngine();

    const isStageRunning = (): boolean => !disposed && !document.hidden && isInView && !externalPaused;

    const onScrollBurst = (): void => {
      scrollingUntilMs = performance.now() + 220;
      refreshCachedRect();
    };
    window.addEventListener('wheel', onScrollBurst, { passive: true });
    window.addEventListener('scroll', onScrollBurst, { passive: true });

    const scheduleNext = (warmedUp: boolean): void => {
      if (!isStageRunning() || rafId !== 0 || timeoutId !== 0) {
        return;
      }
      if (effectiveSoftwarePacing && warmedUp) {
        // Strictly >= 130ms pacing on SwiftShader EVEN DURING HOVER AND DRAG
        timeoutId = window.setTimeout(() => {
          timeoutId = 0;
          if (isStageRunning()) {
            rafId = window.requestAnimationFrame(tick);
          }
        }, 130);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const syncLoop = (): void => {
      if (disposed) return;
      const active = isStageRunning();
      perfGuard.setPaused(!active);
      if (active) {
        if (!rafId && !timeoutId) {
          prevNow = performance.now();
          scheduleNext(perfGuard.getSnapshot().sampleCount >= 2);
        }
      } else {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (timeoutId) {
          window.clearTimeout(timeoutId);
          timeoutId = 0;
        }
      }
    };

    const onVisibilityChange = (): void => syncLoop();
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onExternalPause = (evt: Event): void => {
      const detail = (evt as CustomEvent<{ paused?: boolean }>).detail;
      externalPaused = Boolean(detail?.paused);
      syncLoop();
    };
    window.addEventListener('tvt:pause-bg-webgl', onExternalPause);

    const visibilityObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isInView = entries.some((e) => e.isIntersecting);
              syncLoop();
            },
            { threshold: 0.05 }
          )
        : null;
    visibilityObserver?.observe(container);

    const tick = (now: number): void => {
      rafId = 0;
      if (!isStageRunning()) return;

      const curSnap = perfGuard.getSnapshot();
      const warmedUp = curSnap.sampleCount >= 2;

      // 220ms scroll-burst GPU yield
      if (warmedUp && now < scrollingUntilMs) {
        prevNow = now;
        scheduleNext(true);
        return;
      }

      if (!pillBound && fpsPillTargetRef?.current) {
        perfGuard.bindElement(fpsPillTargetRef.current);
        pillBound = true;
      }

      // Non-blocking GPU fence guard (defer up to 2 rAFs after warmup frame 2)
      if (isWebGL2 && pendingFence && renderedFramesCount >= 2) {
        const status = gl.clientWaitSync(pendingFence, gl.SYNC_FLUSH_COMMANDS_BIT, 0);
        const expired = now - fenceIssuedAt > 160;
        if (status === gl.TIMEOUT_EXPIRED && fenceDefers < 2 && !expired) {
          fenceDefers += 1;
          scheduleNext(warmedUp);
          return;
        }
        gl.deleteSync(pendingFence);
        pendingFence = null;
        fenceDefers = 0;
      } else if (isWebGL2 && pendingFence) {
        gl.deleteSync(pendingFence);
        pendingFence = null;
        fenceDefers = 0;
      }

      const rawDtMs = now - prevNow;
      const rawDt = Math.min(0.25, Math.max(0.001, rawDtMs / 1000));
      prevNow = now;

      // Smooth hardware adaptive DPR step-down (and masked software-adapter detection)
      if (!effectiveSoftwarePacing && warmedUp && rawDtMs > 24 && rawDtMs < 450) {
        if (rawDtMs > 95) {
          swFallbackStreak += 1;
          if (swFallbackStreak >= 3) {
            effectiveSoftwarePacing = true;
            currentDpr = Math.min(currentDpr, 0.85);
            lastAppliedDpr = currentDpr;
            renderer.setPixelRatio(currentDpr);
            renderer.setSize(lastW, lastH, false);
          }
        } else {
          swFallbackStreak = 0;
        }
        slowHwFrameStreak += 1;
        if (slowHwFrameStreak >= 6) {
          slowHwFrameStreak = 0;
          const nextStep = DPR_STEPS.find((s) => s < currentDpr - 0.02);
          if (nextStep !== undefined && nextStep !== lastAppliedDpr) {
            currentDpr = nextStep;
            lastAppliedDpr = currentDpr;
            renderer.setPixelRatio(currentDpr);
            renderer.setSize(lastW, lastH, false);
          }
        }
      } else {
        slowHwFrameStreak = 0;
        swFallbackStreak = 0;
      }

      perfGuard.beginFrame(performance.now());

      const elapsedSec = Math.max(0, (now - startTime) / 1000);
      const st = stateRef.current;

      const smooth = 1 - Math.exp(-rawDt * 24.0);

      const targetDaylight =
        st.lightingMood === 'daylight' || st.stageMode === 'daylight' ? 1 : 0;
      const targetCutaway = st.stageMode === 'cutaway' ? 1 : 0;
      const targetTreat = st.wallTreatment || st.stageMode === 'treated' ? 1 : 0;

      daylightAnim = targetDaylight;
      cutawayAnim =
        Math.abs(targetCutaway - cutawayAnim) < 0.004
          ? targetCutaway
          : cutawayAnim + (targetCutaway - cutawayAnim) * smooth;
      treatAnim =
        Math.abs(targetTreat - treatAnim) < 0.004
          ? targetTreat
          : treatAnim + (targetTreat - treatAnim) * smooth;

      const desiredMood: StudioLightingMood = targetDaylight > 0.5 ? 'daylight' : 'sanctuary';
      if (activeEnvMood !== desiredMood) {
        activeEnvMood = desiredMood;
        scene.environment = desiredMood === 'daylight' ? daylightTex : sanctuaryTex;
        roomRig.wallMaterial.color.setHex(desiredMood === 'daylight' ? 0xefe7da : 0x191513);
        roomRig.wallMaterial.roughness = desiredMood === 'daylight' ? 0.86 : 0.76;
        roomRig.sconceMaterial.color.setHex(desiredMood === 'daylight' ? 0xffffff : 0xffcf91);
      }

      hemiLight.intensity = 0.64 + daylightAnim * 0.68;
      keyLight.intensity = 2.22 + daylightAnim * 0.58;
      rimLight.intensity = 0.92 + cutawayAnim * 0.45;
      renderer.toneMappingExposure = 1.08 + daylightAnim * 0.14;

      backdropMat.uniforms.uDaylightFactor.value = daylightAnim;
      backdropMat.uniforms.uBlueprintFactor.value = cutawayAnim * 0.78;

      floorTimberMat.uniforms.uDaylightFactor.value = daylightAnim;
      coveTimberMat.uniforms.uDaylightFactor.value = daylightAnim;
      nordicQrdMat.uniforms.uDaylightFactor.value = daylightAnim;

      roomRig.updateTreatmentProgress(treatAnim);

      leftMonitor.internalsGroup.visible = false;
      rightMonitor.internalsGroup.visible = cutawayAnim > 0.02;
      leftMonitor.cabinetMaterial.uniforms.uCutaway.value = 0;
      rightMonitor.cabinetMaterial.uniforms.uCutaway.value = cutawayAnim;
      rightMonitor.frontBaffleGroup.position.x = -cutawayAnim * 0.36;
      rightMonitor.frontBaffleGroup.position.z = 0.198 + cutawayAnim * 0.14;
      rightMonitor.frontBaffleGroup.rotation.y = -cutawayAnim * 0.42;
      rightMonitor.crownMesh.position.y = 1.155 + cutawayAnim * 0.12;

      const audioSnap = sharedAudio.getBandTelemetry();
      const drive = audioSnap.active ? 0.18 + audioSnap.bassEnergy * 0.82 : 0.16;
      const coneExcursion = audioSnap.active
        ? Math.sin(elapsedSec * 36) * audioSnap.bassEnergy * 0.011
        : Math.sin(elapsedSec * 3.4) * 0.0018;

      for (const mon of [leftMonitor, rightMonitor]) {
        mon.upperConeGroup.position.z = coneExcursion;
        mon.lowerConeGroup.position.z = coneExcursion * 1.15;
        mon.cabinetMaterial.uniforms.uDaylightFactor.value = daylightAnim;
        mon.cabinetMaterial.uniforms.uAudioDrive.value = drive;
      }

      const linearity = Math.min(
        1,
        treatAnim * 0.62 + (st.autoEqEnabled || st.stageMode === 'treated' ? 0.38 : 0)
      );
      const targetWaveVis =
        st.stageMode === 'modes'
          ? 0.92
          : st.stageMode === 'treated'
            ? 0.84
            : st.stageMode === 'cutaway'
              ? 0.16
              : 0.30;
      waveMat.uniforms.uTime.value = elapsedSec;
      waveMat.uniforms.uModeFreqHz.value = st.modeFreqHz;
      waveMat.uniforms.uTreatmentLinearity.value = linearity;
      waveMat.uniforms.uWaveVisibility.value +=
        (targetWaveVis - waveMat.uniforms.uWaveVisibility.value) * smooth;
      waveMat.uniforms.uDaylightFactor.value = daylightAnim;
      waveMat.uniforms.uAudioDrive.value = drive;

      const targetRayVis =
        st.stageMode === 'cutaway'
          ? 0.26
          : st.stageMode === 'modes'
            ? 0.58
            : st.stageMode === 'daylight'
              ? 0.68
              : 0.92;
      rayMat.uniforms.uTime.value = elapsedSec;
      rayMat.uniforms.uRayVisibility.value +=
        (targetRayVis - rayMat.uniforms.uRayVisibility.value) * smooth;
      rayMat.uniforms.uDaylightFactor.value = daylightAnim;
      rayMat.uniforms.uAudioDrive.value = drive;

      const basePose = CAMERA_POSES[st.stageMode];
      const isPortrait = camera.aspect < 0.95 && st.stageMode !== 'cutaway';
      desiredTarget.set(
        isPortrait ? 0.0 : basePose.target[0],
        basePose.target[1],
        basePose.target[2]
      );
      camOffset.set(
        (isPortrait ? basePose.pos[0] * 0.55 : basePose.pos[0]) - desiredTarget.x,
        basePose.pos[1] - desiredTarget.y,
        (isPortrait ? basePose.pos[2] * 1.18 : basePose.pos[2]) - desiredTarget.z
      );
      const radiusScale = Math.max(0.56, Math.min(1.55, 1 + st.zoomOffset * 0.28));
      camOffset.multiplyScalar(radiusScale);

      if (orbitAzimuthOffset !== 0 || orbitElevationOffset !== 0) {
        const cosA = Math.cos(orbitAzimuthOffset);
        const sinA = Math.sin(orbitAzimuthOffset);
        const rx = camOffset.x * cosA - camOffset.z * sinA;
        const rz = camOffset.x * sinA + camOffset.z * cosA;
        camOffset.x = rx;
        camOffset.z = rz;
        camOffset.y = Math.max(0.28, camOffset.y + orbitElevationOffset * 1.4);
      }

      desiredPos.addVectors(desiredTarget, camOffset);
      camPos.lerp(desiredPos, smooth);
      camTarget.lerp(desiredTarget, smooth);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);

      const activeLeftSpk = st.sweetSpotLocked ? CARDAS_LEFT_SPK : DEFAULT_LEFT_SPK;
      const activeRightSpk = st.sweetSpotLocked ? CARDAS_RIGHT_SPK : DEFAULT_RIGHT_SPK;
      const activeListener = st.sweetSpotLocked ? CARDAS_LISTENER : DEFAULT_LISTENER;
      livingActors.update({
        elapsedSec,
        rawDtSec: rawDt,
        phaseId: st.activityPhaseId,
        leftSpeaker: activeLeftSpk,
        rightSpeaker: activeRightSpk,
        listener: activeListener,
        audioDrive: drive,
        daylightFactor: daylightAnim,
        cutawayFactor: cutawayAnim
      });

      if (shadowDirty) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirty = false;
      }

      renderer.render(scene, camera);

      if (isWebGL2 && !pendingFence) {
        pendingFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        fenceIssuedAt = performance.now();
        fenceDefers = 0;
        gl.flush();
      }

      const recorded = perfGuard.endFrame(performance.now());
      const snap = perfGuard.getSnapshot();

      if (recorded && snap.sampleCount >= 1) {
        renderedFramesCount += 1;
        if (losFrameCounter % 20 === 0) {
          evaluateHeroLineOfSight();
        }
        losFrameCounter++;

        window.__TVT_STAGE_METRICS__ = {
          ...perfGuard.toStageMetricsPatch(),
          mode: 'webgl2',
          isSoftware,
          cpuRenderMs: snap.displayedMs,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          totalTriangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          pbrTextureCount: staticAssetStats.pbrCount,
          customShaders: staticAssetStats.shaders,
          customShaderCount: staticAssetStats.shaders.length,
          activeCustomShaders: staticAssetStats.shaders.length,
          sceneHasEnvironment: Boolean(scene.environment),
          hasShadows: renderer.shadowMap.enabled,
          hasRaycast: true,
          heroLineOfSightClear,
          heroLineOfSightRatio,
          stageMode: st.stageMode,
          lightingMood: desiredMood,
          activityPhaseId: st.activityPhaseId
        };
      }

      scheduleNext(snap.sampleCount >= 2);
    };

    // Prewarm all shaders (including cutaway internals & QRD treatment) safely before first frame
    scene.environment = initState.lightingMood === 'daylight' ? daylightTex : sanctuaryTex;
    activeEnvMood = initState.lightingMood;
    leftMonitor.internalsGroup.visible = true;
    rightMonitor.internalsGroup.visible = true;
    roomRig.setTreatmentForceVisible(true);
    livingActors.update({
      elapsedSec: 0.4,
      rawDtSec: 0.016,
      phaseId: initState.activityPhaseId,
      leftSpeaker: initState.sweetSpotLocked ? CARDAS_LEFT_SPK : DEFAULT_LEFT_SPK,
      rightSpeaker: initState.sweetSpotLocked ? CARDAS_RIGHT_SPK : DEFAULT_RIGHT_SPK,
      listener: initState.sweetSpotLocked ? CARDAS_LISTENER : DEFAULT_LISTENER,
      audioDrive: 0.22,
      daylightFactor: daylightAnim,
      cutawayFactor: cutawayAnim
    });
    try {
      renderer.compile(scene, camera);
    } catch {
      // Safe prewarm fallback
    }
    leftMonitor.internalsGroup.visible = false;
    rightMonitor.internalsGroup.visible = initState.stageMode === 'cutaway';
    roomRig.setTreatmentForceVisible(false);
    roomRig.updateTreatmentProgress(treatAnim);

    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    shadowDirty = false;
    isMountedReady = true;
    prevNow = performance.now();

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timeoutId) window.clearTimeout(timeoutId);
      if (shadowDebounceTimer !== 0) window.clearTimeout(shadowDebounceTimer);
      if (plateDebounceTimer !== 0) window.clearTimeout(plateDebounceTimer);
      visibilityObserver?.disconnect();
      window.removeEventListener('wheel', onScrollBurst);
      window.removeEventListener('scroll', onScrollBurst);
      window.removeEventListener('tvt:pause-bg-webgl', onExternalPause);
      window.removeEventListener('resize', syncViewportSize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', stopDragging);
      canvas.removeEventListener('pointercancel', stopDragging);
      container.removeEventListener('wheel', onWheel);

      if (isWebGL2 && pendingFence) {
        gl.deleteSync(pendingFence);
        pendingFence = null;
      }

      rebuildRaysRef.current = null;
      updateAppearanceRef.current = null;
      rayGeoCache.clear();
      perfGuard.dispose();
      registry.disposeAll();
      renderer.dispose();

      if (window.__TVT_STAGE_METRICS__) {
        window.__TVT_STAGE_METRICS__.disposed = true;
      }
    };
  }, [fpsPillTargetRef, hoverReadoutTargetRef]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full select-none overflow-hidden"
      data-testid="aether-sanctuary-canvas-host"
      aria-label="Aether One Tokyo Nordic 3D Acoustic Sanctuary Stage"
    />
  );
});

export default AetherSanctuary3D;
