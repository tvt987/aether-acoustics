import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FINISH_OPTIONS, type FinishId, type StandId } from '../data/catalog';

export type CameraPresetId = 'hero' | 'crown' | 'core' | 'exploded';

interface AetherStage3DProps {
  finishId: FinishId;
  standId: StandId;
  explodeFactor: number; // 0 (assembled) .. 1 (fully exploded)
  wireframeMode?: boolean;
  cameraPreset?: CameraPresetId;
  theme: 'obsidian' | 'alabaster';
  interactive?: boolean;
  className?: string;
  activeLayerIndex?: number; // optional highlight 0..4 during anatomy scroll
  cursorHint?: string;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { theta: number; phi: number; radius: number; targetY: number }
> = {
  hero: { theta: 0.44, phi: 1.26, radius: 6.45, targetY: -0.02 },
  crown: { theta: 0.28, phi: 0.54, radius: 4.1, targetY: 0.92 },
  core: { theta: -0.35, phi: 1.48, radius: 4.35, targetY: 0.06 },
  exploded: { theta: 0.58, phi: 1.32, radius: 7.8, targetY: 0.04 }
};

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const shade = 112 + Math.floor(Math.sin(y * 0.8) * 10 + (Math.random() - 0.5) * 28);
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
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 0, 1024, 512);
    const cols = 72;
    const rows = 26;
    const dx = 1024 / cols;
    const dy = 512 / rows;
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * dx + (r % 2 === 0 ? dx * 0.5 : 0);
        const y = r * dy;
        ctx.fillStyle = '#181818';
        ctx.beginPath();
        ctx.arc(x, y, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141519';
    ctx.fillRect(0, 0, 256, 256);
    const step = 16;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const even = ((x + y) / step) % 2 === 0;
        ctx.fillStyle = even ? '#262830' : '#181a20';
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
    grad.addColorStop(0, 'rgba(0,0,0,0.62)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0.28)');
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
    ctx.strokeStyle = '#ff633d';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ff542b';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(256, 256, 206, -Math.PI * 0.78, Math.PI * 0.34);
    ctx.stroke();

    // Fine tick marks around full 360 dial
    ctx.shadowBlur = 0;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r1 = 176;
      const r2 = i % 4 === 0 ? 189 : 183;
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = i % 4 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
      ctx.lineTo(256 + Math.cos(a) * r2, 256 + Math.sin(a) * r2);
      ctx.stroke();
    }
  }
  return new THREE.CanvasTexture(canvas);
}

export const AetherStage3D: React.FC<AetherStage3DProps> = ({
  finishId,
  standId,
  explodeFactor,
  wireframeMode = false,
  cameraPreset = 'hero',
  theme,
  interactive = true,
  className = '',
  activeLayerIndex,
  cursorHint = 'drag3d'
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
    theme,
    activeLayerIndex
  });

  useEffect(() => {
    stateRef.current = {
      finishId,
      standId,
      explodeFactor,
      wireframeMode,
      cameraPreset,
      theme,
      activeLayerIndex
    };
  }, [finishId, standId, explodeFactor, wireframeMode, cameraPreset, theme, activeLayerIndex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(container.clientWidth || 600, container.clientHeight || 600);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio IBL using Three.js RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.95;

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 600) / Math.max(1, container.clientHeight || 600),
      0.1,
      50
    );

    // Architectural studio three-point lighting
    const keyLight = new THREE.DirectionalLight(0xfff6ea, 2.2);
    keyLight.position.set(4.5, 6.2, 4.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc8d8f0, 1.45);
    rimLight.position.set(-5.0, 3.2, -4.2);
    scene.add(rimLight);

    const warmUnderLight = new THREE.PointLight(0xe04e2b, 1.35, 10);
    warmUnderLight.position.set(1.8, -1.6, 2.2);
    scene.add(warmUnderLight);

    // Procedural studio textures
    const brushedTex = createBrushedMetalTexture();
    const grilleTex = createPerforatedGrilleTexture();
    const carbonTex = createCarbonWeaveTexture();
    const shadowTex = createContactShadowTexture();
    const ledArcTex = createLedArcTexture();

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
      metalness: 0.88,
      roughness: 0.36,
      map: grilleTex,
      bumpMap: grilleTex,
      bumpScale: 0.025
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialPbr.accentColor),
      emissive: new THREE.Color(initialPbr.accentColor),
      emissiveIntensity: 0.55,
      metalness: 0.5,
      roughness: 0.25
    });

    const coreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialPbr.coreColor),
      metalness: 0.65,
      roughness: 0.32,
      clearcoat: 0.2
    });

    const carbonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1a1c22'),
      map: carbonTex,
      bumpMap: carbonTex,
      bumpScale: 0.015,
      metalness: 0.35,
      roughness: 0.48
    });

    const berylliumMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#d8b896'),
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.45,
      clearcoatRoughness: 0.08
    });

    const copperMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c86d3b'),
      metalness: 0.95,
      roughness: 0.22
    });

    const wireframeOverlayMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#e04e2b'),
      wireframe: true,
      transparent: true,
      opacity: 0.26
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

    // Chamfered top cap collar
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

    // Knurled Rotary Volume Crown
    const crownGroup = new THREE.Group();
    crownGroup.position.y = 1.13;
    layer1Tweeter.add(crownGroup);

    const crownCore = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.14, 64), bodyMat);
    crownGroup.add(crownCore);
    registerWireframeClone(crownCore, crownGroup);

    // 48 machined knurled flutes around crown circumference
    const fluteGeo = new THREE.BoxGeometry(0.018, 0.11, 0.036);
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const flute = new THREE.Mesh(fluteGeo, coreMat);
      flute.position.set(Math.cos(angle) * 0.435, 0, Math.sin(angle) * 0.435);
      flute.rotation.y = -angle;
      crownGroup.add(flute);
    }

    // Recessed glowing LED arc dial on top surface
    const ledDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.39, 64),
      new THREE.MeshBasicMaterial({
        map: ledArcTex,
        transparent: true,
        opacity: 0.96
      })
    );
    ledDisc.rotation.x = -Math.PI / 2;
    ledDisc.position.y = 0.072;
    crownGroup.add(ledDisc);

    // Suspended pure beryllium tweeter dome beneath top cap
    const domeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.65),
      berylliumMat
    );
    domeMesh.position.y = 0.72;
    layer1Tweeter.add(domeMesh);
    registerWireframeClone(domeMesh, layer1Tweeter);

    // Glowing signature vermilion acoustic lens ring
    const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 20, 72), accentMat);
    lensRing.rotation.x = Math.PI / 2;
    lensRing.position.y = 0.84;
    layer1Tweeter.add(lensRing);

    // =========================================================================
    // LAYER 02: Concentric Micro-Perforated Waveguide & Planar Midrange Ring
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

    // Upper and lower anodized framing rings around grille
    const upperBezel = new THREE.Mesh(new THREE.TorusGeometry(0.862, 0.024, 24, 80), bodyMat);
    upperBezel.rotation.x = Math.PI / 2;
    upperBezel.position.y = 0.78;
    layer2Midrange.add(upperBezel);

    const lowerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.862, 0.024, 24, 80), bodyMat);
    lowerBezel.rotation.x = Math.PI / 2;
    lowerBezel.position.y = -0.06;
    layer2Midrange.add(lowerBezel);

    // Planar magnetic stator inner ring (revealed in Exploded View)
    const planarStator = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.34, 48, 1, true), coreMat);
    planarStator.position.y = 0.36;
    layer2Midrange.add(planarStator);

    const planarRibRing = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.015, 16, 64), berylliumMat);
    planarRibRing.rotation.x = Math.PI / 2;
    planarRibRing.position.y = 0.36;
    layer2Midrange.add(planarRibRing);

    // =========================================================================
    // LAYER 03: Milled Aerospace Enclosure + Carbon Fiber Acoustic Chamber
    // =========================================================================
    const layer3Chamber = new THREE.Group();
    monolith.add(layer3Chamber);

    // Sculpted lower milled aluminum outer shell via LatheGeometry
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

    // Internal carbon fiber monocoque acoustic chamber
    const carbonChamber = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 0.86, 48), carbonMat);
    carbonChamber.position.y = -0.34;
    layer3Chamber.add(carbonChamber);
    registerWireframeClone(carbonChamber, layer3Chamber);

    // Precision architectural seam indicator
    const seamAccent = new THREE.Mesh(new THREE.TorusGeometry(0.878, 0.008, 16, 80), accentMat);
    seamAccent.rotation.x = Math.PI / 2;
    seamAccent.position.y = -0.08;
    layer3Chamber.add(seamAccent);

    // =========================================================================
    // LAYER 04: Dual-Opposed Copper Voice Coil Driver
    // =========================================================================
    const layer4Coil = new THREE.Group();
    monolith.add(layer4Coil);

    const magnetCore = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.24, 48), coreMat);
    magnetCore.position.y = -0.78;
    layer4Coil.add(magnetCore);
    registerWireframeClone(magnetCore, layer4Coil);

    // Stacked flat-wound OFC copper coils
    for (let i = 0; i < 6; i++) {
      const coilTurn = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 16, 64), copperMat);
      coilTurn.rotation.x = Math.PI / 2;
      coilTurn.position.y = -0.68 - i * 0.042;
      layer4Coil.add(coilTurn);
    }

    const driverCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.32, 0.16, 48, 1, true),
      carbonMat
    );
    driverCone.position.y = -0.92;
    layer4Coil.add(driverCone);

    // =========================================================================
    // LAYER 05: Weighted Magnetic Isolation Pedestal / Desktop Isolator
    // =========================================================================
    const layer5Pedestal = new THREE.Group();
    monolith.add(layer5Pedestal);

    // Option A: Desktop Isolator
    const isolatorGroup = new THREE.Group();
    layer5Pedestal.add(isolatorGroup);

    const isoRing = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.12, 64), coreMat);
    isoRing.position.y = -0.99;
    isolatorGroup.add(isoRing);

    const isoBrassFoot = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.016, 16, 64), berylliumMat);
    isoBrassFoot.rotation.x = Math.PI / 2;
    isoBrassFoot.position.y = -1.04;
    isolatorGroup.add(isoBrassFoot);

    // Option B: Floating Magnetic Pedestal
    const pedestalGroup = new THREE.Group();
    pedestalGroup.visible = false;
    layer5Pedestal.add(pedestalGroup);

    const pedTopPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 0.09, 64), bodyMat);
    pedTopPlate.position.y = -1.04;
    pedestalGroup.add(pedTopPlate);

    const levitationGlow = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.016, 16, 64), accentMat);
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

    const pedBaseChamfer = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.015, 16, 72), bodyMat);
    pedBaseChamfer.rotation.x = Math.PI / 2;
    pedBaseChamfer.position.y = -1.67;
    pedestalGroup.add(pedBaseChamfer);

    // Contact shadow plane beneath monolith
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72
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
      pointerTiltX: 0,
      pointerTiltY: 0,
      dragging: false,
      lastX: 0,
      lastY: 0,
      lastPreset: stateRef.current.cameraPreset
    };

    let smoothExplode = stateRef.current.explodeFactor;
    const targetBodyColor = new THREE.Color();
    const targetGrilleColor = new THREE.Color();
    const targetAccentColor = new THREE.Color();
    const targetCoreColor = new THREE.Color();

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      orbit.dragging = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        orbit.pointerTiltX = nx * 0.08;
        orbit.pointerTiltY = ny * 0.05;
      }

      if (!interactive || !orbit.dragging) return;
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.targetTheta -= dx * 0.0085;
      orbit.targetPhi = Math.max(0.38, Math.min(2.15, orbit.targetPhi - dy * 0.0065));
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

    // ResizeObserver for crisp responsiveness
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

    // IntersectionObserver pauses RAF when offscreen for sustained 60fps efficiency
    let isVisible = false;
    let renderedInitialFrame = false;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? false;
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible && renderedInitialFrame) return;
      renderedInitialFrame = true;

      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const st = stateRef.current;

      // Apply new camera preset cleanly when prop changes
      if (orbit.lastPreset !== st.cameraPreset) {
        orbit.lastPreset = st.cameraPreset;
        const p = CAMERA_PRESETS[st.cameraPreset];
        orbit.targetTheta = p.theta;
        orbit.targetPhi = p.phi;
        orbit.targetRadius = p.radius;
        orbit.targetCamY = p.targetY;
      }

      // Gentle auto-orbit when idle
      if (!orbit.dragging) {
        orbit.targetTheta += dt * 0.12;
      }

      // Smooth spring damping
      const damp = 1 - Math.exp(-6.5 * dt);
      orbit.theta += (orbit.targetTheta - orbit.theta) * damp;
      orbit.phi += (orbit.targetPhi - orbit.phi) * damp;
      orbit.radius += (orbit.targetRadius - orbit.radius) * damp;
      orbit.targetY += (orbit.targetCamY - orbit.targetY) * damp;

      // Smoothly interpolate PBR finish material parameters
      const pbr = FINISH_OPTIONS[st.finishId].pbr;
      targetBodyColor.set(pbr.bodyColor);
      targetGrilleColor.set(pbr.grilleColor);
      targetAccentColor.set(pbr.accentColor);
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
      (shadowPlane.material as THREE.MeshBasicMaterial).opacity =
        st.theme === 'alabaster' ? 0.28 : 0.72;

      // Exploded view 5-layer kinematic choreography
      const targetExplode = Math.max(0, Math.min(1, st.explodeFactor));
      smoothExplode += (targetExplode - smoothExplode) * (1 - Math.exp(-6.0 * dt));

      layer1Tweeter.position.y = smoothExplode * 1.18;
      layer2Midrange.position.y = smoothExplode * 0.56;
      layer3Chamber.position.y = smoothExplode * 0.04;
      layer4Coil.position.y = -smoothExplode * 0.54;
      layer5Pedestal.position.y = -smoothExplode * 1.08;

      // Subtle floating harmonic motion on rotary crown & levitation glow
      crownGroup.rotation.y = elapsed * 0.24;
      levitationGlow.scale.setScalar(1 + Math.sin(elapsed * 2.2) * 0.025);

      // Subtle emphasis glow when scrolling anatomy chapters
      accentMat.emissiveIntensity =
        0.52 + Math.sin(elapsed * 2.5) * 0.15 + (st.activeLayerIndex !== undefined ? 0.2 : 0);

      // CAD Wireframe toggle
      wireframeOverlayMat.color.set(st.theme === 'alabaster' ? '#121316' : '#e04e2b');
      wireframeOverlayMat.opacity = st.wireframeMode ? 0.34 : 0;
      for (const wf of wireframeMeshes) {
        wf.visible = st.wireframeMode;
      }

      // Apply subtle pedestal centering shift + pointer magnetic micro-tilt
      const standCenterShift = isPedestal ? 0.34 : 0.02;
      monolith.position.y +=
        (standCenterShift + Math.sin(elapsed * 1.1) * 0.025 - monolith.position.y) * damp;
      monolith.rotation.z += (-orbit.pointerTiltX * 0.6 - monolith.rotation.z) * damp;
      monolith.rotation.x += (orbit.pointerTiltY * 0.45 - monolith.rotation.x) * damp;

      // Update camera spherical orbit
      const dynamicRadius = orbit.radius + smoothExplode * 0.95;
      camera.position.set(
        dynamicRadius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
        orbit.targetY + dynamicRadius * Math.cos(orbit.phi),
        dynamicRadius * Math.sin(orbit.phi) * Math.cos(orbit.theta)
      );
      camera.lookAt(0, orbit.targetY, 0);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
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
          <ellipse cx="180" cy="392" rx="92" ry="18" fill="rgba(0,0,0,0.28)" />
          <g transform={`translate(0, ${-sep})`}>
            <rect x="134" y="54" width="92" height="18" rx="6" fill="url(#fallbackBody)" />
            <rect x="100" y="72" width="160" height="24" rx="10" fill="url(#fallbackBody)" />
            <line x1="128" y1="88" x2="232" y2="88" stroke={pal.accent} strokeWidth="3" />
          </g>
          <g transform={`translate(0, ${-sep * 0.4})`}>
            <rect x="98" y="102" width="164" height="122" rx="4" fill={pal.bodyDark} />
            <circle cx="180" cy="162" r="36" fill="none" stroke={pal.accent} strokeWidth="2" />
          </g>
          <g transform={`translate(0, ${sep * 0.4})`}>
            <rect x="98" y="226" width="164" height="118" rx="12" fill="url(#fallbackBody)" />
          </g>
          <g transform={`translate(0, ${sep})`}>
            {standId === 'pedestal' ? (
              <>
                <rect x="164" y="346" width="32" height="36" fill="url(#fallbackBody)" />
                <rect x="116" y="378" width="128" height="12" rx="6" fill={pal.bodyDark} />
              </>
            ) : (
              <rect x="112" y="344" width="136" height="14" rx="6" fill={pal.bodyDark} />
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
      className={`relative h-full w-full touch-pan-y select-none ${
        interactive ? 'cursor-grab active:cursor-grabbing' : ''
      } ${className}`}
      aria-label="AETHER ONE Real-Time 3D Hardware Model"
    />
  );
};
