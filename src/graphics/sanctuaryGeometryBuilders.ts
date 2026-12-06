import * as THREE from 'three';
import { FINISH_OPTIONS, type FinishId } from '../data/catalog';
import type { TracedAcousticRay } from '../engines/acousticRayTracerEngine';
import {
  DisposableRegistry,
  type PbrStack,
  createWaveguideGrilleTexture,
  normalizeWorldBoxUVs,
  paintLaserSpecPlateCanvas
} from './sanctuaryPbrAndPmrem';
import { createTitaniumBrushedMaterial } from './aetherSanctuaryShaders';

/**
 * Packs Direct (0th), 1st-Order Wall/Ceiling, and 2nd-Order Corner acoustic ray paths
 * into ONE indexed BufferGeometry with `aOrder` and `aIntensity` attributes -> 1 draw call.
 */
export function buildBatchedRayRibbonGeometry(
  rays: readonly TracedAcousticRay[],
  segmentsPerRay = 22
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const rayCount = rays.length;
  if (rayCount === 0) return geo;

  const vertsPerRay = (segmentsPerRay + 1) * 2;
  const indicesPerRay = segmentsPerRay * 6;

  const positions = new Float32Array(rayCount * vertsPerRay * 3);
  const uvs = new Float32Array(rayCount * vertsPerRay * 2);
  const orders = new Float32Array(rayCount * vertsPerRay);
  const intensities = new Float32Array(rayCount * vertsPerRay);
  const indices = new Uint32Array(rayCount * indicesPerRay);

  const tmpPts: THREE.Vector3[] = [];
  const cumLen: number[] = [];
  const pCurr = new THREE.Vector3();
  const pNext = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const upHint = new THREE.Vector3(0, 1, 0);

  let vCursor = 0;
  let iCursor = 0;

  for (let r = 0; r < rayCount; r++) {
    const ray = rays[r];
    tmpPts.length = 0;
    cumLen.length = 0;

    const raw = ray.points;
    for (let i = 0; i < raw.length; i++) {
      const v = new THREE.Vector3(raw[i].x, raw[i].y, raw[i].z);
      tmpPts.push(v);
      if (i === 0) {
        cumLen.push(0);
      } else {
        cumLen.push(cumLen[i - 1] + v.distanceTo(tmpPts[i - 1]));
      }
    }

    const totalLen = Math.max(0.001, cumLen[cumLen.length - 1]);
    const halfWidth = ray.order === 0 ? 0.026 : ray.order === 1 ? 0.019 : 0.014;
    const baseVertex = vCursor;

    const sampleAt = (t: number, out: THREE.Vector3): void => {
      const targetD = t * totalLen;
      for (let seg = 0; seg < cumLen.length - 1; seg++) {
        const d0 = cumLen[seg];
        const d1 = cumLen[seg + 1];
        if (targetD <= d1 || seg === cumLen.length - 2) {
          const span = Math.max(0.0001, d1 - d0);
          const alpha = Math.min(1, Math.max(0, (targetD - d0) / span));
          out.lerpVectors(tmpPts[seg], tmpPts[seg + 1], alpha);
          return;
        }
      }
      out.copy(tmpPts[tmpPts.length - 1]);
    };

    for (let s = 0; s <= segmentsPerRay; s++) {
      const u = s / segmentsPerRay;
      sampleAt(u, pCurr);
      sampleAt(Math.min(1, u + 0.02), pNext);
      if (u > 0.98) {
        sampleAt(Math.max(0, u - 0.02), tangent);
        tangent.subVectors(pCurr, tangent).normalize();
      } else {
        tangent.subVectors(pNext, pCurr).normalize();
      }

      if (Math.abs(tangent.y) > 0.94) {
        upHint.set(1, 0, 0);
      } else {
        upHint.set(0, 1, 0);
      }
      side.crossVectors(tangent, upHint).normalize().multiplyScalar(halfWidth);

      const archLift = Math.sin(u * Math.PI) * (ray.order === 0 ? 0.015 : 0.008);

      for (let k = 0; k < 2; k++) {
        const sign = k === 0 ? -1 : 1;
        const pIdx = vCursor * 3;
        positions[pIdx] = pCurr.x + side.x * sign;
        positions[pIdx + 1] = pCurr.y + side.y * sign + archLift;
        positions[pIdx + 2] = pCurr.z + side.z * sign;

        const uvIdx = vCursor * 2;
        uvs[uvIdx] = u;
        uvs[uvIdx + 1] = k;

        orders[vCursor] = ray.order;
        intensities[vCursor] = ray.intensity;
        vCursor++;
      }
    }

    for (let s = 0; s < segmentsPerRay; s++) {
      const a = baseVertex + s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices[iCursor++] = a;
      indices[iCursor++] = c;
      indices[iCursor++] = b;
      indices[iCursor++] = b;
      indices[iCursor++] = c;
      indices[iCursor++] = d;
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aOrder', new THREE.BufferAttribute(orders, 1));
  geo.setAttribute('aIntensity', new THREE.BufferAttribute(intensities, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

export interface AetherOneMonitorRig {
  readonly root: THREE.Group;
  readonly frontBaffleGroup: THREE.Group;
  readonly crownMesh: THREE.Mesh;
  readonly internalsGroup: THREE.Group;
  readonly upperConeGroup: THREE.Group;
  readonly lowerConeGroup: THREE.Group;
  readonly cabinetMaterial: THREE.ShaderMaterial;
  readonly accentMaterial: THREE.MeshStandardMaterial;
  readonly plateCanvas: HTMLCanvasElement;
  readonly plateTexture: THREE.CanvasTexture;
}

function createRoundedStadiumShape(halfW: number, halfD: number, cornerR: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = halfW - cornerR;
  const y = halfD - cornerR;
  s.moveTo(-x, -halfD);
  s.lineTo(x, -halfD);
  s.absarc(x, -y, cornerR, -Math.PI / 2, 0, false);
  s.lineTo(halfW, y);
  s.absarc(x, y, cornerR, 0, Math.PI / 2, false);
  s.lineTo(-x, halfD);
  s.absarc(-x, y, cornerR, Math.PI / 2, Math.PI, false);
  s.lineTo(-halfW, -y);
  s.absarc(-x, -y, cornerR, Math.PI, Math.PI * 1.5, false);
  return s;
}

export function buildPrecisionAetherOneMonitor(
  finishId: FinishId,
  engravingText: string,
  titaniumPbr: PbrStack,
  fabricPbr: PbrStack,
  registry: DisposableRegistry,
  labelPrefix: string,
  sharedGrilleTex?: THREE.CanvasTexture
): AetherOneMonitorRig {
  const root = new THREE.Group();
  root.name = `${labelPrefix}-monitor`;

  const finishSpec = FINISH_OPTIONS[finishId];
  const cabinetMaterial = registry.track(createTitaniumBrushedMaterial(titaniumPbr));
  cabinetMaterial.uniforms.uBaseColor.value.set(finishSpec.pbr.bodyColor);
  cabinetMaterial.uniforms.uAccentColor.value.set(finishSpec.pbr.accentColor);
  cabinetMaterial.uniforms.uMetalness.value = finishSpec.pbr.metalness;
  cabinetMaterial.uniforms.uRoughness.value = finishSpec.pbr.roughness;

  const plinthMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#171920',
      metalness: 0.86,
      roughness: 0.28,
      normalMap: titaniumPbr.normalMap,
      normalScale: new THREE.Vector2(0.16, 0.16)
    })
  );

  const accentMaterial = registry.track(
    new THREE.MeshStandardMaterial({
      color: finishSpec.pbr.accentColor,
      metalness: 0.88,
      roughness: 0.22
    })
  );

  const carbonConeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#191c24',
      map: fabricPbr.map,
      normalMap: fabricPbr.normalMap,
      normalScale: new THREE.Vector2(0.20, 0.20),
      roughnessMap: fabricPbr.roughnessMap,
      roughness: 0.44,
      metalness: 0.24
    })
  );

  const butylSurroundMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#101217',
      roughness: 0.62,
      metalness: 0.08
    })
  );

  const copperCoilMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#f28b3c',
      emissive: new THREE.Color('#7a2e08'),
      emissiveIntensity: 0.48,
      metalness: 0.92,
      roughness: 0.18
    })
  );

  const statorDarkMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#2c3342',
      metalness: 0.84,
      roughness: 0.28
    })
  );

  const grilleTex = sharedGrilleTex ?? createWaveguideGrilleTexture(registry);
  const grilleMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: grilleTex,
      metalness: 0.78,
      roughness: 0.28
    })
  );

  // 1. Milled Floor Isolation Plinth sitting flush on y = 0.000m (Rule 4)
  const plinthGeo = registry.track(new THREE.CylinderGeometry(0.215, 0.242, 0.038, 36, 1));
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.set(0, 0.019, 0);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  plinthMesh.frustumCulled = false;
  plinthMesh.userData.inspectLabel = `${labelPrefix} · Milled Titanium Floor Isolation Plinth`;
  root.add(plinthMesh);

  const decoupleRingGeo = registry.track(new THREE.CylinderGeometry(0.185, 0.195, 0.018, 32, 1));
  const decoupleRing = new THREE.Mesh(decoupleRingGeo, accentMaterial);
  decoupleRing.position.set(0, 0.046, 0);
  decoupleRing.frustumCulled = false;
  root.add(decoupleRing);

  // 2. Main CNC Monocoque Enclosure (y = 0.054m -> 1.134m)
  const bodyShape = createRoundedStadiumShape(0.158, 0.192, 0.056);
  const rawBodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.06,
    steps: 2,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 14
  });
  rawBodyGeo.rotateX(-Math.PI / 2);
  const bodyGeo = registry.track(normalizeWorldBoxUVs(rawBodyGeo, 1.4));
  const bodyMesh = new THREE.Mesh(bodyGeo, cabinetMaterial);
  bodyMesh.position.set(0, 0.064, 0);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.frustumCulled = false;
  bodyMesh.userData.inspectLabel = `${labelPrefix} · AETHER ONE Grade-5 Brushed Titanium Monocoque`;
  root.add(bodyMesh);

  // 3. Top Chamfered Acoustic Crown (slides upward in Speaker Cutaway mode)
  const crownGeo = registry.track(new THREE.CylinderGeometry(0.148, 0.164, 0.042, 36, 1));
  const crownMesh = new THREE.Mesh(crownGeo, cabinetMaterial);
  crownMesh.position.set(0, 1.155, 0);
  crownMesh.castShadow = true;
  crownMesh.frustumCulled = false;
  crownMesh.userData.inspectLabel = `${labelPrefix} · Diffraction-Free Chamfered Waveguide Crown`;
  root.add(crownMesh);

  // 4. Curved Laser-Engraved Spec Badge (256x96 fast canvas, 0 big_tex)
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 96;
  paintLaserSpecPlateCanvas(plateCanvas, engravingText, finishId);
  const plateTexture = registry.track(new THREE.CanvasTexture(plateCanvas));
  plateTexture.colorSpace = THREE.SRGBColorSpace;
  const plateMat = registry.track(
    new THREE.MeshStandardMaterial({
      map: plateTexture,
      metalness: 0.72,
      roughness: 0.26,
      side: THREE.DoubleSide
    })
  );
  const plateGeo = registry.track(
    new THREE.CylinderGeometry(0.198, 0.198, 0.088, 24, 1, true, -0.44, 0.88)
  );
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.set(0, 0.24, 0.015);
  plateMesh.frustumCulled = false;
  plateMesh.userData.inspectLabel = `${labelPrefix} · Custom Laser-Engraved Serial & Calibration Plate`;
  root.add(plateMesh);

  // 5. Internal Cutaway Core (InstancedMesh N52 Stators, Helical 6N OFC Copper Coils, Ribs, GaN Core)
  const internalsGroup = new THREE.Group();
  internalsGroup.position.set(0, 0, 0.04);
  const partDummy = new THREE.Object3D();

  const ribGeo = registry.track(new THREE.BoxGeometry(0.26, 0.018, 0.28));
  const ribsInstanced = new THREE.InstancedMesh(ribGeo, statorDarkMat, 3);
  ribsInstanced.frustumCulled = false;
  ribsInstanced.userData.inspectLabel = `${labelPrefix} · Internal CNC Anti-Resonance Matrix Rib`;
  [0.34, 0.62, 0.90].forEach((ry, idx) => {
    partDummy.position.set(0, ry, 0);
    partDummy.updateMatrix();
    ribsInstanced.setMatrixAt(idx, partDummy.matrix);
  });
  ribsInstanced.instanceMatrix.needsUpdate = true;
  internalsGroup.add(ribsInstanced);

  const statorGeo = registry.track(new THREE.CylinderGeometry(0.072, 0.072, 0.082, 28, 1));
  statorGeo.rotateX(Math.PI / 2);
  const statorsInstanced = new THREE.InstancedMesh(statorGeo, statorDarkMat, 2);
  statorsInstanced.frustumCulled = false;
  statorsInstanced.userData.inspectLabel = `${labelPrefix} · N52 Neodymium Radial Magnet Stator`;
  [0.47, 0.76].forEach((sy, idx) => {
    partDummy.position.set(0, sy, 0.04);
    partDummy.updateMatrix();
    statorsInstanced.setMatrixAt(idx, partDummy.matrix);
  });
  statorsInstanced.instanceMatrix.needsUpdate = true;
  internalsGroup.add(statorsInstanced);

  const helixPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 56; i++) {
    const t = i / 56;
    const theta = t * Math.PI * 2 * 6.0;
    helixPts.push(
      new THREE.Vector3(
        Math.cos(theta) * 0.056,
        Math.sin(theta) * 0.056,
        (t - 0.5) * 0.078
      )
    );
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts, false);
  const coilGeo = registry.track(new THREE.TubeGeometry(helixCurve, 48, 0.0068, 8, false));
  const coilsInstanced = new THREE.InstancedMesh(coilGeo, copperCoilMat, 2);
  coilsInstanced.frustumCulled = false;
  coilsInstanced.userData.inspectLabel = `${labelPrefix} · 6N OFC Helical Solenoid Voice-Coil & Kapton Former`;
  [0.47, 0.76].forEach((cy, idx) => {
    partDummy.position.set(0, cy, 0.095);
    partDummy.updateMatrix();
    coilsInstanced.setMatrixAt(idx, partDummy.matrix);
  });
  coilsInstanced.instanceMatrix.needsUpdate = true;
  internalsGroup.add(coilsInstanced);

  const dspBlockGeo = registry.track(new THREE.BoxGeometry(0.18, 0.21, 0.08));
  const dspBlock = new THREE.Mesh(dspBlockGeo, plinthMat);
  dspBlock.position.set(0, 0.21, -0.02);
  dspBlock.frustumCulled = false;
  dspBlock.userData.inspectLabel = `${labelPrefix} · 640W Tri-Amped GaN DSP Amplifier Core`;
  internalsGroup.add(dspBlock);

  const capGeo = registry.track(new THREE.CylinderGeometry(0.024, 0.024, 0.072, 18));
  capGeo.rotateZ(Math.PI / 2);
  const capsInstanced = new THREE.InstancedMesh(capGeo, copperCoilMat, 3);
  capsInstanced.frustumCulled = false;
  [-0.02, 0.04, 0.10].forEach((cz, idx) => {
    partDummy.position.set(0, 0.23, cz);
    partDummy.updateMatrix();
    capsInstanced.setMatrixAt(idx, partDummy.matrix);
  });
  capsInstanced.instanceMatrix.needsUpdate = true;
  internalsGroup.add(capsInstanced);
  root.add(internalsGroup);

  // 6. Hinged / Sliding Front Baffle Assembly (AMT Waveguide + Dual 180mm Carbon-Rohacell Woofers)
  const frontBaffleGroup = new THREE.Group();
  frontBaffleGroup.position.set(0, 0, 0.198);

  const baffleShape = createRoundedStadiumShape(0.138, 0.50, 0.038);
  const rawBaffleGeo = new THREE.ExtrudeGeometry(baffleShape, {
    depth: 0.026,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 14
  });
  const baffleGeo = registry.track(normalizeWorldBoxUVs(rawBaffleGeo, 1.6));
  const bafflePlate = new THREE.Mesh(baffleGeo, plinthMat);
  bafflePlate.position.set(0, 0.60, -0.012);
  bafflePlate.frustumCulled = false;
  bafflePlate.userData.inspectLabel = `${labelPrefix} · Time-Aligned CNC Acoustic Front Baffle`;
  frontBaffleGroup.add(bafflePlate);

  const hornPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const r = 0.024 + Math.pow(t, 1.55) * 0.068;
    const z = t * 0.028;
    hornPts.push(new THREE.Vector2(r, z));
  }
  const hornLathe = new THREE.LatheGeometry(hornPts, 28);
  hornLathe.rotateX(Math.PI / 2);
  const hornGeo = registry.track(normalizeWorldBoxUVs(hornLathe, 2.2));
  const hornMesh = new THREE.Mesh(hornGeo, accentMaterial);
  hornMesh.position.set(0, 0.99, 0.008);
  hornMesh.frustumCulled = false;
  hornMesh.userData.inspectLabel = `${labelPrefix} · Constant-Directivity Beryllium/AMT Waveguide`;
  frontBaffleGroup.add(hornMesh);

  const amtGrilleGeo = registry.track(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 24));
  amtGrilleGeo.rotateX(Math.PI / 2);
  const amtGrille = new THREE.Mesh(amtGrilleGeo, grilleMat);
  amtGrille.position.set(0, 0.99, 0.014);
  amtGrille.frustumCulled = false;
  frontBaffleGroup.add(amtGrille);

  const buildWooferUnit = (wy: number, roleName: string): THREE.Group => {
    const wg = new THREE.Group();
    wg.position.set(0, wy, 0.022);

    const trimRingGeo = registry.track(new THREE.TorusGeometry(0.096, 0.007, 10, 28));
    const trimRing = new THREE.Mesh(trimRingGeo, accentMaterial);
    trimRing.frustumCulled = false;
    wg.add(trimRing);

    const surroundGeo = registry.track(new THREE.TorusGeometry(0.082, 0.011, 10, 28));
    const surround = new THREE.Mesh(surroundGeo, butylSurroundMat);
    surround.position.z = 0.004;
    surround.frustumCulled = false;
    wg.add(surround);

    const coneGroup = new THREE.Group();
    const conePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const r = 0.018 + t * 0.064;
      const depth = -0.024 * (1 - Math.pow(t, 1.35));
      conePts.push(new THREE.Vector2(r, depth));
    }
    const rawCone = new THREE.LatheGeometry(conePts, 28);
    rawCone.rotateX(Math.PI / 2);
    const coneGeo = registry.track(normalizeWorldBoxUVs(rawCone, 2.8));
    const coneMesh = new THREE.Mesh(coneGeo, carbonConeMat);
    coneMesh.frustumCulled = false;
    coneMesh.userData.inspectLabel = `${labelPrefix} · ${roleName}`;
    coneGroup.add(coneMesh);

    const plugPts: THREE.Vector2[] = [
      new THREE.Vector2(0.0001, 0.018),
      new THREE.Vector2(0.009, 0.015),
      new THREE.Vector2(0.016, 0.006),
      new THREE.Vector2(0.019, -0.008),
      new THREE.Vector2(0.019, -0.022)
    ];
    const rawPlug = new THREE.LatheGeometry(plugPts, 22);
    rawPlug.rotateX(Math.PI / 2);
    const plugGeo = registry.track(normalizeWorldBoxUVs(rawPlug, 3.0));
    const plugMesh = new THREE.Mesh(plugGeo, copperCoilMat);
    plugMesh.frustumCulled = false;
    coneGroup.add(plugMesh);

    wg.add(coneGroup);
    frontBaffleGroup.add(wg);
    return coneGroup;
  };

  const upperConeGroup = buildWooferUnit(0.76, '180mm Rohacell Mid-Bass Transducer');
  const lowerConeGroup = buildWooferUnit(0.47, '180mm Sub-Bass Isobaric Driver');

  root.add(frontBaffleGroup);

  return {
    root,
    frontBaffleGroup,
    crownMesh,
    internalsGroup,
    upperConeGroup,
    lowerConeGroup,
    cabinetMaterial,
    accentMaterial,
    plateCanvas,
    plateTexture
  };
}

export function buildSculptedSweetSpotLoungeChair(
  walnutPbr: PbrStack,
  fabricPbr: PbrStack,
  titaniumPbr: PbrStack,
  registry: DisposableRegistry
): THREE.Group {
  const chair = new THREE.Group();
  chair.name = 'sweet-spot-lounge-chair';

  const walnutMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#8f623d',
      map: walnutPbr.map,
      normalMap: walnutPbr.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: walnutPbr.roughnessMap,
      roughness: 0.44,
      metalness: 0.04
    })
  );

  const leatherMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#202228',
      map: fabricPbr.map,
      normalMap: fabricPbr.normalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: fabricPbr.roughnessMap,
      roughness: 0.56,
      metalness: 0.06
    })
  );

  const castAluMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#343944',
      normalMap: titaniumPbr.normalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      metalness: 0.86,
      roughness: 0.28
    })
  );

  // 1. 5-Star Die-Cast Aluminum Swivel Base (2 InstancedMeshes, glides flush on y = 0.000m)
  const glideGeo = registry.track(new THREE.CylinderGeometry(0.024, 0.028, 0.016, 14));
  const legGeo = registry.track(new THREE.BoxGeometry(0.036, 0.024, 0.36));
  const legsInstanced = new THREE.InstancedMesh(legGeo, castAluMat, 5);
  const glidesInstanced = new THREE.InstancedMesh(glideGeo, castAluMat, 5);
  legsInstanced.frustumCulled = false;
  glidesInstanced.frustumCulled = false;

  const baseDummy = new THREE.Object3D();
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.3;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);

    baseDummy.position.set(sinA * 0.17, 0.045, cosA * 0.17);
    baseDummy.rotation.set(0, angle, 0);
    baseDummy.rotateX(0.16);
    baseDummy.updateMatrix();
    legsInstanced.setMatrixAt(i, baseDummy.matrix);

    baseDummy.position.set(sinA * 0.34, 0.008, cosA * 0.34);
    baseDummy.rotation.set(0, angle, 0);
    baseDummy.updateMatrix();
    glidesInstanced.setMatrixAt(i, baseDummy.matrix);
  }
  legsInstanced.instanceMatrix.needsUpdate = true;
  glidesInstanced.instanceMatrix.needsUpdate = true;
  chair.add(legsInstanced);
  chair.add(glidesInstanced);

  const spindleGeo = registry.track(new THREE.CylinderGeometry(0.032, 0.038, 0.29, 18));
  const spindle = new THREE.Mesh(spindleGeo, castAluMat);
  spindle.position.set(0, 0.195, 0);
  spindle.castShadow = true;
  spindle.frustumCulled = false;
  chair.add(spindle);

  // 2. Continuous Molded Bent-Walnut Ergonomic Lounge Shell
  const shellShape = new THREE.Shape();
  shellShape.moveTo(-0.26, 0.33);
  shellShape.quadraticCurveTo(0.06, 0.28, 0.25, 0.36);
  shellShape.quadraticCurveTo(0.28, 0.38, 0.26, 0.40);
  shellShape.quadraticCurveTo(0.05, 0.32, -0.22, 0.37);
  shellShape.quadraticCurveTo(-0.34, 0.62, -0.38, 0.92);
  shellShape.quadraticCurveTo(-0.39, 0.95, -0.42, 0.94);
  shellShape.quadraticCurveTo(-0.38, 0.60, -0.26, 0.33);

  const rawShellGeo = new THREE.ExtrudeGeometry(shellShape, {
    depth: 0.62,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 16
  });
  rawShellGeo.translate(0, 0, -0.31);
  rawShellGeo.rotateY(Math.PI / 2);
  const shellGeo = registry.track(normalizeWorldBoxUVs(rawShellGeo, 1.5));
  const shellMesh = new THREE.Mesh(shellGeo, walnutMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  shellMesh.frustumCulled = false;
  shellMesh.userData.inspectLabel = 'Cardas Sweet-Spot · Molded Bent-Walnut Acoustic Lounge Chair';
  chair.add(shellMesh);

  // 3. Plush Charcoal Aniline Leather Seat & Backrest Cushions
  const seatShape = createRoundedStadiumShape(0.28, 0.23, 0.065);
  const rawSeatGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.068,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 14
  });
  rawSeatGeo.rotateX(-Math.PI / 2);
  const seatGeo = registry.track(normalizeWorldBoxUVs(rawSeatGeo, 2.2));
  const seatMesh = new THREE.Mesh(seatGeo, leatherMat);
  seatMesh.position.set(0, 0.355, 0.02);
  seatMesh.rotation.x = -0.11;
  seatMesh.castShadow = true;
  seatMesh.frustumCulled = false;
  seatMesh.userData.inspectLabel = 'Cardas Sweet-Spot · Ear-Height 1.05m Calibration Reference Position';
  chair.add(seatMesh);

  const backMesh = new THREE.Mesh(seatGeo, leatherMat);
  backMesh.position.set(0, 0.67, -0.255);
  backMesh.rotation.x = Math.PI / 2 - 0.26;
  backMesh.scale.set(0.94, 0.88, 1.05);
  backMesh.castShadow = true;
  backMesh.frustumCulled = false;
  chair.add(backMesh);

  return chair;
}

export function buildReferenceDacCredenza(
  smokedOakPbr: PbrStack,
  titaniumPbr: PbrStack,
  registry: DisposableRegistry
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'reference-dac-credenza';

  const oakMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#5b4230',
      map: smokedOakPbr.map,
      normalMap: smokedOakPbr.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: smokedOakPbr.roughnessMap,
      roughness: 0.46,
      metalness: 0.05
    })
  );

  const chassisMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#1b1e26',
      normalMap: titaniumPbr.normalMap,
      normalScale: new THREE.Vector2(0.15, 0.15),
      metalness: 0.88,
      roughness: 0.24
    })
  );

  const brassMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#c8a46e',
      metalness: 0.90,
      roughness: 0.24
    })
  );

  const footGeo = registry.track(new THREE.CylinderGeometry(0.022, 0.026, 0.09, 14));
  const feetInstanced = new THREE.InstancedMesh(footGeo, brassMat, 4);
  feetInstanced.frustumCulled = false;
  const footDummy = new THREE.Object3D();
  let fIdx = 0;
  for (const fx of [-0.66, 0.66]) {
    for (const fz of [-0.18, 0.18]) {
      footDummy.position.set(fx, 0.045, fz);
      footDummy.updateMatrix();
      feetInstanced.setMatrixAt(fIdx++, footDummy.matrix);
    }
  }
  feetInstanced.instanceMatrix.needsUpdate = true;
  group.add(feetInstanced);

  const credenzaGeo = registry.track(
    normalizeWorldBoxUVs(new THREE.BoxGeometry(1.48, 0.28, 0.46, 2, 1, 1), 1.2)
  );
  const credenzaMesh = new THREE.Mesh(credenzaGeo, oakMat);
  credenzaMesh.position.set(0, 0.23, 0);
  credenzaMesh.castShadow = true;
  credenzaMesh.receiveShadow = true;
  credenzaMesh.frustumCulled = false;
  credenzaMesh.userData.inspectLabel = 'Smoked-Oak Low-Profile Audiophile Credenza';
  group.add(credenzaMesh);

  const dacGeo = registry.track(new THREE.BoxGeometry(0.44, 0.086, 0.34));
  const dacMesh = new THREE.Mesh(dacGeo, chassisMat);
  dacMesh.position.set(0, 0.413, 0);
  dacMesh.castShadow = true;
  dacMesh.frustumCulled = false;
  dacMesh.userData.inspectLabel = 'AETHER CORE · 32-Bit R-2R Ladder DAC & DSP Crossover Engine';
  group.add(dacMesh);

  const dialGeo = registry.track(new THREE.CylinderGeometry(0.026, 0.026, 0.022, 22));
  dialGeo.rotateX(Math.PI / 2);
  const dialMesh = new THREE.Mesh(dialGeo, brassMat);
  dialMesh.position.set(0.13, 0.413, 0.178);
  dialMesh.frustumCulled = false;
  group.add(dialMesh);

  return group;
}

export interface SanctuaryTreatmentRig {
  readonly group: THREE.Group;
  readonly floorMaterial: THREE.ShaderMaterial;
  readonly coveTimberMaterial: THREE.ShaderMaterial;
  readonly nordicQrdMaterial: THREE.ShaderMaterial;
  readonly wallMaterial: THREE.MeshStandardMaterial;
  readonly sconceMaterial: THREE.MeshBasicMaterial;
  updateTreatmentProgress(progress: number): void;
  setTreatmentForceVisible(visible: boolean): void;
}

export interface SanctuaryAuxStageMeshes {
  readonly backdropDome: THREE.Mesh;
  readonly pucksInstanced: THREE.InstancedMesh;
  readonly waveMesh: THREE.Mesh;
  readonly rayMesh: THREE.Mesh;
}

export function createSanctuaryAuxStageMeshes(
  registry: DisposableRegistry,
  backdropMat: THREE.ShaderMaterial,
  waveMat: THREE.ShaderMaterial,
  rayMat: THREE.ShaderMaterial,
  isSoftware = false
): SanctuaryAuxStageMeshes {
  const backdropGeo = registry.track(
    new THREE.SphereGeometry(22, isSoftware ? 20 : 28, isSoftware ? 12 : 18)
  );
  const backdropDome = new THREE.Mesh(backdropGeo, backdropMat);
  backdropDome.frustumCulled = false;

  const puckGeo = registry.track(new THREE.CylinderGeometry(0.026, 0.032, 0.02, 16));
  const puckMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#d4a86a',
      metalness: 0.92,
      roughness: 0.22
    })
  );
  const pucksInstanced = new THREE.InstancedMesh(puckGeo, puckMat, 8);
  pucksInstanced.frustumCulled = false;

  const waveGeo = registry.track(
    new THREE.PlaneGeometry(4.72, 6.28, isSoftware ? 22 : 34, isSoftware ? 28 : 42)
  );
  waveGeo.rotateX(-Math.PI / 2);
  const waveMesh = new THREE.Mesh(waveGeo, waveMat);
  waveMesh.position.set(0, 0.012, 0);
  waveMesh.frustumCulled = false;

  const initialRayGeo = registry.track(new THREE.BufferGeometry());
  const rayMesh = new THREE.Mesh(initialRayGeo, rayMat);
  rayMesh.frustumCulled = false;

  return {
    backdropDome,
    pucksInstanced,
    waveMesh,
    rayMesh
  };
}

interface TransformTarget {
  readonly pos: THREE.Vector3;
  readonly rotY: number;
  readonly scale: THREE.Vector3;
}

/**
 * Builds the Tokyo/Nordic Smoked-Oak Sanctuary room envelope, slatted Cedar-Walnut
 * acoustic ceiling cove, and physical InstancedMesh Nordic Oak QRD-7 Quadratic Residue
 * Diffusers (n^2 mod 7 sequence) + Corner Superchunk Bass Traps.
 */
export function buildSanctuaryArchitectureAndTreatment(
  smokedOakPbr: PbrStack,
  fabricPbr: PbrStack,
  floorMaterial: THREE.ShaderMaterial,
  coveTimberMaterial: THREE.ShaderMaterial,
  nordicQrdMaterial: THREE.ShaderMaterial,
  registry: DisposableRegistry
): SanctuaryTreatmentRig {
  const group = new THREE.Group();
  group.name = 'sanctuary-architecture-and-qrd';

  // 1. Honed Smoked-Oak Floor Deck (top surface strictly at y = 0.000m)
  const floorGeo = registry.track(new THREE.BoxGeometry(6.2, 0.12, 7.4, 6, 1, 6));
  const floorMesh = new THREE.Mesh(floorGeo, floorMaterial);
  floorMesh.position.set(0, -0.06, 0);
  floorMesh.receiveShadow = true;
  floorMesh.frustumCulled = false;
  floorMesh.userData.inspectLabel = 'Honed Smoked-Oak Floating Sanctuary Floor';
  group.add(floorMesh);

  // 2. Front Feature Wall (z = -3.22m) & Left Reflection Wall (x = -2.44m)
  // Right & Front-Right stay open so camera sightlines remain 100% unobstructed (Rule 13).
  const wallDarkMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#191513',
      normalMap: smokedOakPbr.normalMap,
      normalScale: new THREE.Vector2(0.09, 0.09),
      roughness: 0.78,
      metalness: 0.04
    })
  );

  const frontWallGeo = registry.track(new THREE.BoxGeometry(4.96, 2.92, 0.12));
  const frontWall = new THREE.Mesh(frontWallGeo, wallDarkMat);
  frontWall.position.set(0, 1.46, -3.24);
  frontWall.receiveShadow = true;
  frontWall.frustumCulled = false;
  frontWall.userData.inspectLabel = 'Front Acoustic Boundary Wall (SBIR Cancellation Datum)';
  group.add(frontWall);

  const leftWallGeo = registry.track(new THREE.BoxGeometry(0.12, 2.92, 6.48));
  const leftWall = new THREE.Mesh(leftWallGeo, wallDarkMat);
  leftWall.position.set(-2.46, 1.46, 0);
  leftWall.receiveShadow = true;
  leftWall.frustumCulled = false;
  leftWall.userData.inspectLabel = 'Lateral First-Reflection Wall Boundary';
  group.add(leftWall);

  // Warm recessed LED cove light valence strips (emissive architectural trim, 0 PointLights!)
  const sconceMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#ffcf91'
    })
  );
  const frontSconceGeo = registry.track(new THREE.BoxGeometry(4.72, 0.022, 0.03));
  const frontSconce = new THREE.Mesh(frontSconceGeo, sconceMat);
  frontSconce.position.set(0, 2.81, -3.14);
  frontSconce.frustumCulled = false;
  group.add(frontSconce);

  const leftSconceGeo = registry.track(new THREE.BoxGeometry(0.03, 0.022, 6.20));
  const leftSconce = new THREE.Mesh(leftSconceGeo, sconceMat);
  leftSconce.position.set(-2.36, 2.81, 0);
  leftSconce.frustumCulled = false;
  group.add(leftSconce);

  // 3. Slatted Cedar-Walnut Ceiling Cove + Front Vertical Timber Baffles (1 InstancedMesh = 56 slats)
  const slatUnitGeo = registry.track(new THREE.BoxGeometry(1, 1, 1));
  const totalSlats = 30 + 26;
  const slatsInstanced = new THREE.InstancedMesh(slatUnitGeo, coveTimberMaterial, totalSlats);
  slatsInstanced.frustumCulled = false;
  slatsInstanced.userData.inspectLabel = 'Slatted Cedar-Walnut Acoustic Ceiling Cove';

  const dummy = new THREE.Object3D();
  let sIdx = 0;
  // 30 Overhead Ceiling Cove Slats at y = 2.88m
  for (let i = 0; i < 30; i++) {
    const x = -2.32 + (i / 29) * 4.64;
    const archDrop = Math.pow(Math.abs(x) / 2.32, 2.0) * 0.08;
    dummy.position.set(x, 2.88 - archDrop, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.058, 0.085, 6.32);
    dummy.updateMatrix();
    slatsInstanced.setMatrixAt(sIdx++, dummy.matrix);
  }
  // 26 Vertical Cedar-Walnut Architectural Ribs on Front Wall
  for (let i = 0; i < 26; i++) {
    const x = -2.30 + (i / 25) * 4.60;
    dummy.position.set(x, 1.44, -3.15);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.042, 2.78, 0.052);
    dummy.updateMatrix();
    slatsInstanced.setMatrixAt(sIdx++, dummy.matrix);
  }
  slatsInstanced.instanceMatrix.needsUpdate = true;
  group.add(slatsInstanced);

  // 4. Physical InstancedMesh Nordic Oak QRD-7 Diffusers (n^2 mod 7: [1, 2, 5, 3, 3, 5, 2] depths)
  const qrdSequence = [0.22, 0.38, 0.86, 0.54, 0.54, 0.86, 0.38];
  const panelMounts: Array<{ cx: number; cy: number; cz: number; rotY: number }> = [
    // Front wall flanking DAC credenza (1st-order front SBIR diffusion)
    { cx: -0.92, cy: 1.42, cz: -3.08, rotY: 0 },
    { cx: 0.92, cy: 1.42, cz: -3.08, rotY: 0 },
    // Left side wall 1st-order mirror points
    { cx: -2.34, cy: 1.32, cz: -1.35, rotY: Math.PI / 2 },
    { cx: -2.34, cy: 1.32, cz: -0.15, rotY: Math.PI / 2 },
    { cx: -2.34, cy: 1.32, cz: 1.05, rotY: Math.PI / 2 },
    { cx: -2.34, cy: 1.32, cz: 2.15, rotY: Math.PI / 2 }
  ];

  const qrdTargets: TransformTarget[] = [];
  for (const pm of panelMounts) {
    // 2 rows x 7 Prime-7 wells per QRD cassette = 14 wells * 6 cassettes = 84 instances
    for (let row = 0; row < 2; row++) {
      const localY = (row === 0 ? -0.27 : 0.27) + pm.cy;
      for (let w = 0; w < 7; w++) {
        const offsetAlong = (w - 3) * 0.088;
        const depthM = 0.035 + qrdSequence[w] * 0.115;
        const normalOut = depthM * 0.5;
        const wx = pm.rotY === 0 ? pm.cx + offsetAlong : pm.cx + normalOut;
        const wz = pm.rotY === 0 ? pm.cz + normalOut : pm.cz + offsetAlong;
        qrdTargets.push({
          pos: new THREE.Vector3(wx, localY, wz),
          rotY: pm.rotY,
          scale: new THREE.Vector3(0.078, 0.50, depthM)
        });
      }
    }
  }

  const qrdInstanced = new THREE.InstancedMesh(slatUnitGeo, nordicQrdMaterial, qrdTargets.length);
  qrdInstanced.frustumCulled = false;
  qrdInstanced.userData.inspectLabel = 'Nordic Oak QRD-7 Quadratic Residue Diffuser Array (n² mod 7)';
  group.add(qrdInstanced);

  // 5. Corner Superchunk Bass Traps (4 floor-to-ceiling mineral wool traps grounded at y = 0.000m!)
  const trapMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#1e242b',
      map: fabricPbr.map,
      normalMap: fabricPbr.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: fabricPbr.roughnessMap,
      roughness: 0.78,
      metalness: 0.08
    })
  );

  const trapGeo = registry.track(new THREE.CylinderGeometry(0.28, 0.28, 2.76, 6, 1));
  const trapTargets: TransformTarget[] = [
    { pos: new THREE.Vector3(-2.22, 1.38, -2.98), rotY: Math.PI / 4, scale: new THREE.Vector3(1, 1, 1) },
    { pos: new THREE.Vector3(2.22, 1.38, -2.98), rotY: -Math.PI / 4, scale: new THREE.Vector3(1, 1, 1) },
    { pos: new THREE.Vector3(-2.22, 1.38, 2.86), rotY: Math.PI / 4, scale: new THREE.Vector3(1, 1, 1) },
    { pos: new THREE.Vector3(2.22, 0.69, -2.98), rotY: 0, scale: new THREE.Vector3(0.65, 0.5, 0.65) }
  ];
  const trapsInstanced = new THREE.InstancedMesh(trapGeo, trapMat, trapTargets.length);
  trapsInstanced.frustumCulled = false;
  trapsInstanced.userData.inspectLabel = 'Tri-Corner Superchunk Broadband Bass Trap (40–160 Hz)';
  group.add(trapsInstanced);

  // 6. Ceiling Cloud Absorber Rafts (3 suspended mineral-wool acoustic clouds under slatted cove)
  const cloudTargets: TransformTarget[] = [
    { pos: new THREE.Vector3(-0.78, 2.66, -0.65), rotY: 0, scale: new THREE.Vector3(1.18, 0.055, 1.48) },
    { pos: new THREE.Vector3(0.78, 2.66, -0.65), rotY: 0, scale: new THREE.Vector3(1.18, 0.055, 1.48) },
    { pos: new THREE.Vector3(0.0, 2.66, 0.85), rotY: 0, scale: new THREE.Vector3(1.56, 0.055, 1.18) }
  ];
  const cloudsInstanced = new THREE.InstancedMesh(slatUnitGeo, trapMat, cloudTargets.length);
  cloudsInstanced.frustumCulled = false;
  cloudsInstanced.userData.inspectLabel = 'Suspended Ceiling Early-Reflection Cloud Absorber';
  group.add(cloudsInstanced);

  let lastProgress = -1;
  let forceVisible = false;

  const setTreatmentForceVisible = (visible: boolean): void => {
    forceVisible = visible;
    if (visible) {
      qrdInstanced.visible = true;
      trapsInstanced.visible = true;
      cloudsInstanced.visible = true;
    } else {
      lastProgress = -1;
    }
  };

  const updateTreatmentProgress = (rawProgress: number): void => {
    const p = Math.min(1, Math.max(0, rawProgress));
    const show = forceVisible || p > 0.005;
    qrdInstanced.visible = show;
    trapsInstanced.visible = show;
    cloudsInstanced.visible = show;
    if (!show) {
      lastProgress = 0;
      return;
    }
    if (Math.abs(p - lastProgress) < 0.002) return;
    lastProgress = p;

    const ease = p <= 0.005 ? 0.0001 : 1 - Math.pow(1 - p, 3);

    for (let i = 0; i < qrdTargets.length; i++) {
      const t = qrdTargets[i];
      dummy.position.copy(t.pos);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale.x * ease, t.scale.y * ease, Math.max(0.0001, t.scale.z * ease));
      dummy.updateMatrix();
      qrdInstanced.setMatrixAt(i, dummy.matrix);
    }
    qrdInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < trapTargets.length; i++) {
      const t = trapTargets[i];
      const sy = t.scale.y * ease;
      dummy.position.set(t.pos.x, t.pos.y * ease, t.pos.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale.x * ease, Math.max(0.0001, sy), t.scale.z * ease);
      dummy.updateMatrix();
      trapsInstanced.setMatrixAt(i, dummy.matrix);
    }
    trapsInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < cloudTargets.length; i++) {
      const t = cloudTargets[i];
      dummy.position.set(t.pos.x, 2.82 - (2.82 - t.pos.y) * ease, t.pos.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale.x * ease, Math.max(0.0001, t.scale.y * ease), t.scale.z * ease);
      dummy.updateMatrix();
      cloudsInstanced.setMatrixAt(i, dummy.matrix);
    }
    cloudsInstanced.instanceMatrix.needsUpdate = true;
  };

  updateTreatmentProgress(0);

  return {
    group,
    floorMaterial,
    coveTimberMaterial,
    nordicQrdMaterial,
    wallMaterial: wallDarkMat,
    sconceMaterial: sconceMat,
    updateTreatmentProgress,
    setTreatmentForceVisible
  };
}
