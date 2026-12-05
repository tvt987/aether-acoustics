import * as THREE from 'three';
import type { PbrStack } from './sanctuaryPbrAndPmrem';

// =============================================================================
// 1. AcousticWavefrontModeGLSL
// Volumetric 3D Helmholtz standing-wave pressure-node heatmap (63 / 85 / 125 Hz
// axial & tangential modes computed from exact (L, W, H), c = 343.0 m/s) pulsing
// across the smoked-oak sanctuary floor — flattening visibly from crimson modal
// peaks (+12 dB) into calm emerald linearity (±1.2 dB) under Auto-EQ + treatment.
// =============================================================================

const ACOUSTIC_WAVEFRONT_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uModeFreqHz;
  uniform float uTreatmentLinearity;
  uniform float uWaveVisibility;
  uniform vec3 uRoomDims;
  uniform vec2 uLeftSpk;
  uniform vec2 uRightSpk;
  uniform float uAudioDrive;

  varying vec3 vWorldPos;
  varying vec2 vRoomXZ;
  varying float vModalPressure;

  float evalHelmholtzField(vec2 xz, float freqHz, vec3 dims, float phase) {
    // Normalize room coordinates into [0..L] and [0..W] for cosine boundary antinodes
    float u = clamp(xz.x / max(dims.x, 0.1) + 0.5, 0.0, 1.0);
    float v = clamp(xz.y / max(dims.z, 0.1) + 0.5, 0.0, 1.0);
    float pi = 3.14159265;

    // Exact axial & tangential mode weights tuned to 63 / 85 / 125 Hz excitation
    float w63 = 1.0 - smoothstep(63.0, 88.0, freqHz);
    float w85 = 1.0 - abs(freqHz - 85.0) / 38.0;
    float w125 = smoothstep(82.0, 125.0, freqHz);

    float m10 = cos(1.0 * pi * v);
    float m20 = cos(2.0 * pi * v);
    float m01 = cos(1.0 * pi * u);
    float m02 = cos(2.0 * pi * u);
    float m11 = cos(1.0 * pi * u) * cos(1.0 * pi * v);
    float m21 = cos(2.0 * pi * u) * cos(1.0 * pi * v);
    float m12 = cos(1.0 * pi * u) * cos(2.0 * pi * v);

    float rawMode =
      w63 * (0.58 * m20 + 0.42 * m11) +
      max(w85, 0.0) * (0.48 * m02 + 0.36 * m21 + 0.24 * m10) +
      w125 * (0.44 * m12 + 0.34 * m21 + 0.28 * cos(3.0 * pi * v));

    // Coherent spherical wavefront ripple from L & R Aether One floorstanders
    float k = (2.0 * pi * freqHz) / 343.0;
    float dL = length(xz - uLeftSpk);
    float dR = length(xz - uRightSpk);
    float spkWave = (cos(k * dL - phase * 1.35) / (1.0 + dL * 0.45) +
                     cos(k * dR - phase * 1.35) / (1.0 + dR * 0.45)) * 0.38;

    return rawMode * cos(phase) * 0.78 + spkWave;
  }

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float phase = uTime * (1.85 + uAudioDrive * 1.6);
    float pRaw = evalHelmholtzField(wp.xz, uModeFreqHz, uRoomDims, phase);

    // Physical flattening: untreated room exhibits tall modal crests; Auto-EQ + QRD/Traps damps peaks by 82%
    float modalAmp = mix(1.0, 0.18, clamp(uTreatmentLinearity, 0.0, 1.0));
    float pScaled = pRaw * modalAmp;

    wp.y += pScaled * 0.055 * uWaveVisibility * (0.65 + uAudioDrive * 0.55);

    vWorldPos = wp.xyz;
    vRoomXZ = wp.xz;
    vModalPressure = pScaled;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ACOUSTIC_WAVEFRONT_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uModeFreqHz;
  uniform float uTreatmentLinearity;
  uniform float uWaveVisibility;
  uniform float uDaylightFactor;
  uniform vec3 uRoomDims;
  uniform vec2 uListenerXZ;

  varying vec3 vWorldPos;
  varying vec2 vRoomXZ;
  varying float vModalPressure;

  void main() {
    if (uWaveVisibility <= 0.01) discard;

    float lin = clamp(uTreatmentLinearity, 0.0, 1.0);
    float mag = clamp(abs(vModalPressure), 0.0, 1.0);

    // Untreated: Crimson/Coral high-pressure antinodes + Deep Cyan cancellations
    vec3 crimsonPeak = vec3(0.92, 0.24, 0.18);
    vec3 amberMid = vec3(0.95, 0.62, 0.20);
    vec3 cyanNull = vec3(0.10, 0.58, 0.86);
    vec3 untreatedCol = vModalPressure >= 0.0
      ? mix(amberMid, crimsonPeak, smoothstep(0.18, 0.72, mag))
      : mix(vec3(0.12, 0.34, 0.52), cyanNull, smoothstep(0.15, 0.68, mag));

    // Treated + Auto-EQ: Calm Emerald-Mint acoustic linearity field
    vec3 emeraldLinear = mix(vec3(0.06, 0.52, 0.39), vec3(0.20, 0.82, 0.58), 0.45 + 0.55 * mag);
    vec3 baseCol = mix(untreatedCol, emeraldLinear, smoothstep(0.15, 0.92, lin));

    // Crisp iso-baric acoustic pressure contour lines
    float contour = smoothstep(0.032, 0.004, abs(fract(mag * 4.5) - 0.5));
    baseCol += vec3(0.32, 0.36, 0.38) * contour * (0.45 - 0.22 * lin);

    // Precision 1.0m architectural floor datum grid
    vec2 gridDist = abs(fract(vRoomXZ + 0.5) - 0.5);
    float gridLine = 1.0 - smoothstep(0.006, 0.018, min(gridDist.x, gridDist.y));
    vec3 gridCol = mix(vec3(0.84, 0.72, 0.54), vec3(0.14, 0.18, 0.24), uDaylightFactor);
    baseCol = mix(baseCol, gridCol, gridLine * 0.28);

    // Listener Cardas Sweet-Spot target halo
    float distListener = length(vRoomXZ - uListenerXZ);
    float sweetRing = smoothstep(0.035, 0.006, abs(distListener - 0.58));
    vec3 ringTint = mix(vec3(0.96, 0.62, 0.14), vec3(0.12, 0.84, 0.56), lin);
    baseCol = mix(baseCol, ringTint, sweetRing * 0.85);

    // Smooth edge feather near sanctuary perimeter walls
    vec2 edgeNorm = abs(vRoomXZ) / (vec2(uRoomDims.x, uRoomDims.z) * 0.5);
    float edgeFade = 1.0 - smoothstep(0.86, 0.995, max(edgeNorm.x, edgeNorm.y));

    float baseAlpha = mix(0.22 + mag * 0.56, 0.26 + mag * 0.28, lin);
    float alpha = clamp((baseAlpha + gridLine * 0.10 + sweetRing * 0.35) * edgeFade * uWaveVisibility, 0.0, 0.86);

    gl_FragColor = vec4(baseCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createAcousticWavefrontMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: ACOUSTIC_WAVEFRONT_VERT,
    fragmentShader: ACOUSTIC_WAVEFRONT_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uModeFreqHz: { value: 63 },
      uTreatmentLinearity: { value: 0 },
      uWaveVisibility: { value: 0.72 },
      uDaylightFactor: { value: 0 },
      uRoomDims: { value: new THREE.Vector3(4.8, 2.9, 6.4) },
      uLeftSpk: { value: new THREE.Vector2(-1.56, -2.44) },
      uRightSpk: { value: new THREE.Vector2(1.56, -2.44) },
      uListenerXZ: { value: new THREE.Vector2(0.22, 0.95) },
      uAudioDrive: { value: 0.15 }
    }
  });
  mat.userData.tvtCustomShader = 'AcousticWavefrontModeGLSL';
  return mat;
}

// =============================================================================
// 2. RayBounceRibbonGLSL
// Batched single-draw-call translucent 3D SBIR reflection ribbons (Direct Order 0,
// 1st-Order Wall/Ceiling, 2nd-Order Corner) attenuating physically with alpha(f).
// =============================================================================

const RAY_RIBBON_VERT = /* glsl */ `
  attribute float aOrder;
  attribute float aIntensity;

  varying vec2 vUv;
  varying float vOrder;
  varying float vIntensity;

  void main() {
    vUv = uv;
    vOrder = aOrder;
    vIntensity = aIntensity;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RAY_RIBBON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uRayVisibility;
  uniform float uAudioDrive;
  uniform float uDaylightFactor;

  varying vec2 vUv;
  varying float vOrder;
  varying float vIntensity;

  void main() {
    if (uRayVisibility <= 0.01) discard;

    // Cross-ribbon profile: silky anti-aliased core + soft atmospheric aura
    float crossDist = abs(vUv.y * 2.0 - 1.0);
    float core = exp(-crossDist * crossDist * 7.5);
    float aura = exp(-crossDist * crossDist * 2.1);

    // Color coding: Order 0 = Emerald Direct, Order 1 = Warm Champagne/Amber SBIR, Order 2 = Coral-Crimson Corner
    vec3 colDirect = mix(vec3(0.08, 0.82, 0.56), vec3(0.04, 0.62, 0.42), uDaylightFactor * 0.5);
    vec3 colFirst = mix(vec3(0.96, 0.68, 0.24), vec3(0.82, 0.48, 0.10), uDaylightFactor * 0.5);
    vec3 colSecond = mix(vec3(0.94, 0.28, 0.36), vec3(0.78, 0.18, 0.26), uDaylightFactor * 0.4);

    vec3 baseCol = vOrder < 0.5 ? colDirect : (vOrder < 1.5 ? colFirst : colSecond);

    // Traveling acoustic wavefront packet along path progress vUv.x
    float speed = vOrder < 0.5 ? 0.85 : (vOrder < 1.5 ? 0.68 : 0.52);
    float packetPhase = fract(vUv.x * 2.6 - uTime * (speed + uAudioDrive * 0.55));
    float packet = exp(-pow((packetPhase - 0.5) * 6.2, 2.0));

    // Smooth path endpoint taper + physical absorption attenuation (vIntensity = sqrt((1-alpha)*(1-scatter)))
    float endFade = smoothstep(0.0, 0.06, vUv.x) * (1.0 - smoothstep(0.94, 1.0, vUv.x));
    float energy = vOrder < 0.5 ? 0.95 : clamp(vIntensity * 1.05, 0.08, 0.92);

    vec3 finalCol = baseCol * (0.72 + core * 0.55 + packet * 0.95) + vec3(1.0) * core * packet * 0.35;
    float alpha = (core * 0.72 + aura * 0.28 + packet * core * 0.42) * energy * endFade * uRayVisibility;

    gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 0.92));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createRayBounceRibbonMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: RAY_RIBBON_VERT,
    fragmentShader: RAY_RIBBON_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uRayVisibility: { value: 1.0 },
      uAudioDrive: { value: 0.15 },
      uDaylightFactor: { value: 0 }
    }
  });
  mat.userData.tvtCustomShader = 'RayBounceRibbonGLSL';
  return mat;
}

// =============================================================================
// 3. TitaniumAnodizedBrushedGLSL
// Anisotropic brushed Grade-5 Titanium / Obsidian / Champagne / Ceramic cabinet
// shader with PBR normal/roughness micro-grain (normalScale <= 0.20) & waveguide sheen.
// =============================================================================

const TITANIUM_BRUSHED_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vLocalPos = position;
    #ifdef USE_INSTANCING
      vec4 localP = instanceMatrix * vec4(position, 1.0);
      vec3 localN = mat3(instanceMatrix) * normal;
    #else
      vec4 localP = vec4(position, 1.0);
      vec3 localN = normal;
    #endif
    vec4 wp = modelMatrix * localP;
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localN);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TITANIUM_BRUSHED_FRAG = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uAccentColor;
  uniform float uMetalness;
  uniform float uRoughness;
  uniform float uAnisotropy;
  uniform float uAudioDrive;
  uniform float uDaylightFactor;
  uniform float uCutaway;
  uniform vec3 uKeyLightDir;
  uniform vec3 uKeyLightColor;
  uniform vec3 uRimLightDir;
  uniform vec3 uRimLightColor;
  uniform sampler2D uNormalMap;
  uniform sampler2D uRoughnessMap;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec2 vUv;

  void main() {
    // Precision CNC axial section cutaway exposing internal N52 stators, 6N OFC copper coils & GaN core
    float cutPlaneX = vLocalPos.x - mix(0.32, 0.085, uCutaway);
    float cutPlaneZ = (-0.015 - vLocalPos.z);
    if (uCutaway > 0.04 && cutPlaneX < 0.0 && cutPlaneZ < 0.0) {
      discard;
    }
    float cutEdge = uCutaway > 0.04
      ? (1.0 - smoothstep(0.0, 0.016, min(abs(cutPlaneX), abs(cutPlaneZ)))) * step(-0.02, -min(cutPlaneX, cutPlaneZ))
      : 0.0;

    vec3 N0 = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);

    vec3 mapN = texture2D(uNormalMap, vUv * vec2(2.0, 3.0)).xyz * 2.0 - 1.0;
    vec3 refUp = abs(N0.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 T = normalize(cross(refUp, N0));
    vec3 B = cross(N0, T);
    vec3 N = normalize(N0 + (T * mapN.x + B * mapN.y) * 0.18);

    float texRough = texture2D(uRoughnessMap, vUv * vec2(2.0, 3.0)).r;
    float rough = clamp(mix(uRoughness, texRough, 0.35), 0.08, 0.85);
    float NdotV = max(dot(N, V), 0.001);

    vec3 L1 = normalize(uKeyLightDir);
    vec3 H1 = normalize(V + L1);
    float NdotL1 = max(dot(N, L1), 0.0);
    float TdotH1 = dot(T, H1);
    float BdotH1 = dot(B, H1);
    float NdotH1 = max(dot(N, H1), 0.001);
    float ax = max(0.06, rough * (1.0 - 0.55 * uAnisotropy));
    float ay = max(0.06, rough * (1.0 + 0.85 * uAnisotropy));
    float anisoTerm = ((TdotH1 * TdotH1) / (ax * ax) + (BdotH1 * BdotH1) / (ay * ay)) / (NdotH1 * NdotH1 + 0.02);
    float spec1 = (1.0 / (1.0 + anisoTerm + 0.5 * anisoTerm * anisoTerm)) / (4.0 * 3.14159 * ax * ay + 0.01) * NdotL1 * 0.24;

    vec3 L2 = normalize(uRimLightDir);
    vec3 H2 = normalize(V + L2);
    float NdotL2 = max(dot(N, L2), 0.0);
    float nh2 = max(dot(N, H2), 0.0);
    float nh4 = nh2 * nh2 * nh2 * nh2;
    float spec2 = nh4 * nh4 * NdotL2 * (0.68 - rough * 0.45);

    vec3 R = reflect(-V, N);
    vec3 envZenith = mix(vec3(0.32, 0.27, 0.23), vec3(0.88, 0.93, 0.98), uDaylightFactor);
    vec3 envHorizon = mix(vec3(0.56, 0.44, 0.33), vec3(0.96, 0.95, 0.92), uDaylightFactor);
    vec3 envGround = mix(vec3(0.10, 0.08, 0.07), vec3(0.45, 0.41, 0.36), uDaylightFactor);
    vec3 envCol = R.y >= 0.0
      ? mix(envHorizon, envZenith, clamp(R.y, 0.0, 1.0))
      : mix(envHorizon * 0.65, envGround, clamp(-R.y, 0.0, 1.0));

    float oneMinusV = 1.0 - NdotV;
    float omv2 = oneMinusV * oneMinusV;
    vec3 f0 = mix(vec3(0.04), uBaseColor, uMetalness);
    vec3 fresnel = f0 + (1.0 - f0) * (omv2 * omv2 * oneMinusV);

    vec3 interiorTint = gl_FrontFacing ? uBaseColor : vec3(0.16, 0.19, 0.25);
    vec3 diffuse = interiorTint * (1.0 - uMetalness * (gl_FrontFacing ? 0.82 : 0.45)) * (0.30 + NdotL1 * 0.62 + NdotL2 * 0.28);
    vec3 specular =
      envCol * fresnel * (1.15 - rough * 0.45) +
      uKeyLightColor * f0 * spec1 * 1.45 +
      uRimLightColor * mix(vec3(1.0), f0, 0.6) * spec2;

    float dyWave = (vLocalPos.y - 1.02) * 8.5;
    float waveguideBand = 1.0 / (1.0 + dyWave * dyWave);
    vec3 waveguideGlow = uAccentColor * waveguideBand * (0.08 + uAudioDrive * 0.24);
    vec3 cutRimGlow = vec3(0.96, 0.44, 0.18) * cutEdge * 1.65;

    vec3 color = diffuse + specular + waveguideGlow + cutRimGlow;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createTitaniumBrushedMaterial(titaniumStack: PbrStack): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: TITANIUM_BRUSHED_VERT,
    fragmentShader: TITANIUM_BRUSHED_FRAG,
    side: THREE.DoubleSide,
    uniforms: {
      uBaseColor: { value: new THREE.Color('#23262f') },
      uAccentColor: { value: new THREE.Color('#e04e2b') },
      uMetalness: { value: 0.88 },
      uRoughness: { value: 0.24 },
      uAnisotropy: { value: 0.72 },
      uAudioDrive: { value: 0.12 },
      uDaylightFactor: { value: 0 },
      uCutaway: { value: 0 },
      uKeyLightDir: { value: new THREE.Vector3(3.8, 6.8, 4.4).normalize() },
      uKeyLightColor: { value: new THREE.Color('#fff4e4') },
      uRimLightDir: { value: new THREE.Vector3(-4.8, 4.2, -3.6).normalize() },
      uRimLightColor: { value: new THREE.Color('#b6d4ff') },
      uNormalMap: { value: titaniumStack.normalMap },
      uRoughnessMap: { value: titaniumStack.roughnessMap }
    }
  });
  mat.userData.tvtCustomShader = 'TitaniumAnodizedBrushedGLSL';
  mat.userData.pbrTextures = [
    titaniumStack.map,
    titaniumStack.normalMap,
    titaniumStack.roughnessMap,
    ...(titaniumStack.metalnessMap ? [titaniumStack.metalnessMap] : [])
  ];
  return mat;
}

// =============================================================================
// 4. AcousticTimberCoveGLSL
// Smoked-oak floor & slatted cedar-walnut / Nordic-oak acoustic wall/ceiling
// cove shader with world-space planar grain (normalScale <= 0.20) & sconce wash.
// Supports both standard THREE.Mesh and THREE.InstancedMesh seamlessly.
// =============================================================================

const TIMBER_COVE_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    #ifdef USE_INSTANCING
      vec4 localP = instanceMatrix * vec4(position, 1.0);
      vec3 localN = mat3(instanceMatrix) * normal;
    #else
      vec4 localP = vec4(position, 1.0);
      vec3 localN = normal;
    #endif
    vec4 wp = modelMatrix * localP;
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localN);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TIMBER_COVE_FRAG = /* glsl */ `
  uniform sampler2D uAlbedoMap;
  uniform sampler2D uNormalMap;
  uniform sampler2D uRoughnessMap;
  uniform vec3 uTint;
  uniform vec2 uUvScale;
  uniform float uSconceWarmth;
  uniform float uDaylightFactor;
  uniform vec3 uKeyLightDir;
  uniform vec2 uLeftSpkXZ;
  uniform vec2 uRightSpkXZ;
  uniform vec2 uChairXZ;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vec3 N0 = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // World-space box UV projection guarantees identical plank/grain scale on all faces (Rule 2!)
    vec2 boxUv = abs(N0.y) > 0.75
      ? vWorldPos.xz * uUvScale
      : (abs(N0.x) > 0.75 ? vWorldPos.zy * uUvScale : vWorldPos.xy * uUvScale);

    vec3 texCol = texture2D(uAlbedoMap, boxUv).rgb * uTint;
    vec3 mapN = texture2D(uNormalMap, boxUv).xyz * 2.0 - 1.0;
    float rough = clamp(texture2D(uRoughnessMap, boxUv).r, 0.28, 0.88);

    vec3 refUp = abs(N0.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 T = normalize(cross(refUp, N0));
    vec3 B = cross(N0, T);
    // Bounded wood micro-grain normalScale = 0.18 (<= 0.22 Rule 2 cap)
    vec3 N = normalize(N0 + (T * mapN.x + B * mapN.y) * 0.18);

    vec3 L = normalize(uKeyLightDir);
    float NdotL = max(dot(N, L), 0.0);
    vec3 H = normalize(V + L);
    float nh = max(dot(N, H), 0.0);
    float nh4 = nh * nh * nh * nh;
    float spec = nh4 * nh4 * (1.0 - rough) * 0.28;

    float ceilingCove = smoothstep(1.5, 2.88, vWorldPos.y) * (0.45 + 0.55 * smoothstep(1.2, 2.38, abs(vWorldPos.x)));
    float dzFront = abs(vWorldPos.z + 3.15) * 0.85;
    float frontWash = (1.0 / (1.0 + dzFront + 0.5 * dzFront * dzFront)) * smoothstep(0.2, 2.75, vWorldPos.y);
    vec3 sconceColor = mix(vec3(1.0, 0.74, 0.44), vec3(1.0, 0.97, 0.92), uDaylightFactor * 0.75);
    vec3 coveIllum = sconceColor * (ceilingCove * 0.48 + frontWash * 0.42) * uSconceWarmth;

    float floorMask = smoothstep(0.12, 0.0, abs(vWorldPos.y));
    vec2 vSpkL = vWorldPos.xz - uLeftSpkXZ;
    vec2 vSpkR = vWorldPos.xz - uRightSpkXZ;
    vec2 vChair = vWorldPos.xz - uChairXZ;
    vec2 vCred = (vWorldPos.xz - vec2(0.0, -2.52)) * vec2(0.55, 1.4);
    float contactAo = 1.0 - floorMask * (
      0.52 / (1.0 + dot(vSpkL, vSpkL) * 8.0) +
      0.52 / (1.0 + dot(vSpkR, vSpkR) * 8.0) +
      0.44 / (1.0 + dot(vChair, vChair) * 4.2) +
      0.42 / (1.0 + dot(vCred, vCred) * 3.5)
    );

    // Sunlit Nordic Birch-Oak tone shift in Daylight Noon mode
    vec3 woodAlbedo = mix(texCol, min(vec3(0.95), texCol * vec3(2.05, 1.95, 1.80) + vec3(0.08, 0.07, 0.05)), uDaylightFactor * 0.72);
    vec3 ambColor = mix(vec3(0.42, 0.35, 0.30), vec3(0.96, 0.96, 0.98), uDaylightFactor);
    vec3 keyColor = mix(vec3(1.0, 0.91, 0.78), vec3(1.0, 0.99, 0.96), uDaylightFactor);

    vec3 lit = woodAlbedo * (ambColor * (0.58 + 0.46 * uDaylightFactor) + keyColor * NdotL * (0.78 + 0.32 * uDaylightFactor));
    lit = (lit + woodAlbedo * coveIllum + keyColor * spec) * clamp(contactAo, 0.35, 1.0);

    gl_FragColor = vec4(lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createAcousticTimberCoveMaterial(
  timberStack: PbrStack,
  options: { tintHex?: string; uvScale?: [number, number]; shaderTag?: string } = {}
): THREE.ShaderMaterial {
  const [sx, sy] = options.uvScale ?? [0.48, 0.48];
  const mat = new THREE.ShaderMaterial({
    vertexShader: TIMBER_COVE_VERT,
    fragmentShader: TIMBER_COVE_FRAG,
    uniforms: {
      uAlbedoMap: { value: timberStack.map },
      uNormalMap: { value: timberStack.normalMap },
      uRoughnessMap: { value: timberStack.roughnessMap },
      uTint: { value: new THREE.Color(options.tintHex ?? '#ffffff') },
      uUvScale: { value: new THREE.Vector2(sx, sy) },
      uSconceWarmth: { value: 1.0 },
      uDaylightFactor: { value: 0.0 },
      uKeyLightDir: { value: new THREE.Vector3(3.8, 6.8, 4.4).normalize() },
      uLeftSpkXZ: { value: new THREE.Vector2(-1.56, -2.44) },
      uRightSpkXZ: { value: new THREE.Vector2(1.56, -2.44) },
      uChairXZ: { value: new THREE.Vector2(0.22, 0.95) }
    }
  });
  mat.userData.tvtCustomShader = options.shaderTag ?? 'AcousticTimberCoveGLSL';
  mat.userData.pbrTextures = [timberStack.map, timberStack.normalMap, timberStack.roughnessMap];
  return mat;
}

// =============================================================================
// 5. SanctuaryBackdropCoveGLSL
// Enclosing radial architectural cove dome eliminating flat solid void walls.
// =============================================================================

const BACKDROP_COVE_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BACKDROP_COVE_FRAG = /* glsl */ `
  uniform float uDaylightFactor;
  uniform float uBlueprintFactor;
  varying vec3 vDir;

  void main() {
    float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
    float radial = 0.5 + 0.5 * vDir.z;

    vec3 darkLow = vec3(0.06, 0.055, 0.05);
    vec3 darkMid = vec3(0.14, 0.11, 0.09);
    vec3 darkHigh = vec3(0.08, 0.075, 0.085);
    vec3 darkCove = mix(darkLow, darkMid, smoothstep(0.28, 0.62, h)) + vec3(0.05, 0.035, 0.02) * (1.0 - radial);
    darkCove = mix(darkCove, darkHigh, smoothstep(0.68, 1.0, h));

    vec3 dayLow = vec3(0.80, 0.77, 0.72);
    vec3 dayMid = vec3(0.92, 0.90, 0.87);
    vec3 dayHigh = vec3(0.84, 0.89, 0.95);
    vec3 dayCove = mix(dayLow, dayMid, smoothstep(0.25, 0.60, h));
    dayCove = mix(dayCove, dayHigh, smoothstep(0.65, 1.0, h));

    vec3 bpCove = mix(vec3(0.03, 0.07, 0.14), vec3(0.07, 0.16, 0.29), smoothstep(0.2, 0.85, h));

    vec3 col = mix(darkCove, dayCove, clamp(uDaylightFactor, 0.0, 1.0));
    col = mix(col, bpCove, clamp(uBlueprintFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSanctuaryBackdropMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: BACKDROP_COVE_VERT,
    fragmentShader: BACKDROP_COVE_FRAG,
    uniforms: {
      uDaylightFactor: { value: 0.0 },
      uBlueprintFactor: { value: 0.0 }
    }
  });
  mat.userData.tvtCustomShader = 'SanctuaryBackdropCoveGLSL';
  return mat;
}
