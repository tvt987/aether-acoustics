import { describe, expect, it } from 'vitest';
import {
  ACOUSTIC_TREATMENTS,
  analyzeAcousticChamber,
  CHAMBER_DIMENSIONS,
  CHAMBER_OCTAVE_BANDS,
  clampListenerPosition,
  clampSpeakerPosition,
  computeFloorStandingWaveField,
  createBareRoomChamberState,
  createOptimalStudioChamberState,
  cycleWallTreatment,
  EAR_HEIGHT_M,
  getSurfaceEffectiveAlpha,
  RAY_ORDER_COLORS,
  SPEED_OF_SOUND_M_S,
  traceAcousticRays3D,
  TWEETER_HEIGHT_M
} from '../acousticRayTracerEngine';

describe('Aether Acoustics v6.0 — 3D Acoustic Ray-Tracing & Standing-Wave Physics Engine', () => {
  it('defines exact architectural listening room dimensions 6.4m x 4.8m x 2.9m', () => {
    expect(CHAMBER_DIMENSIONS.lengthM).toBe(6.4);
    expect(CHAMBER_DIMENSIONS.widthM).toBe(4.8);
    expect(CHAMBER_DIMENSIONS.heightM).toBe(2.9);
  });

  it('cycles wall treatments deterministically across all 4 surface states', () => {
    expect(cycleWallTreatment('BARE_CONCRETE')).toBe('OAK_QRD_DIFFUSER');
    expect(cycleWallTreatment('OAK_QRD_DIFFUSER')).toBe('BROADBAND_ABSORBER');
    expect(cycleWallTreatment('BROADBAND_ABSORBER')).toBe('CORNER_BASS_TRAP');
    expect(cycleWallTreatment('CORNER_BASS_TRAP')).toBe('BARE_CONCRETE');
  });

  it('provides strictly higher absorption for acoustic treatments vs bare concrete across all octave bands', () => {
    for (const freq of CHAMBER_OCTAVE_BANDS) {
      const bare = ACOUSTIC_TREATMENTS.BARE_CONCRETE.absorption[freq];
      expect(ACOUSTIC_TREATMENTS.OAK_QRD_DIFFUSER.absorption[freq]).toBeGreaterThan(bare);
      expect(ACOUSTIC_TREATMENTS.BROADBAND_ABSORBER.absorption[freq]).toBeGreaterThan(bare);
      expect(ACOUSTIC_TREATMENTS.CORNER_BASS_TRAP.absorption[freq]).toBeGreaterThan(bare);
    }
    // Corner bass trap dominates 63Hz/125Hz sub-bass absorption
    expect(ACOUSTIC_TREATMENTS.CORNER_BASS_TRAP.lowAlpha).toBeGreaterThan(
      ACOUSTIC_TREATMENTS.BROADBAND_ABSORBER.lowAlpha
    );
    // Oak QRD diffuser has highest scattering coefficient
    expect(ACOUSTIC_TREATMENTS.OAK_QRD_DIFFUSER.scattering).toBeGreaterThan(0.75);
  });

  it('clamps left & right speaker coordinates cleanly within chamber bounds without centerline overlap', () => {
    const leftClamped = clampSpeakerPosition({ x: -10, y: 0.2, z: -10 }, 'left');
    expect(leftClamped.x).toBeGreaterThan(-CHAMBER_DIMENSIONS.widthM / 2);
    expect(leftClamped.z).toBeGreaterThan(-CHAMBER_DIMENSIONS.lengthM / 2);
    expect(leftClamped.y).toBe(TWEETER_HEIGHT_M);

    const leftCenter = clampSpeakerPosition({ x: 1.5, y: 2, z: 2.0 }, 'left');
    expect(leftCenter.x).toBeLessThan(0);

    const rightCenter = clampSpeakerPosition({ x: -1.5, y: 2, z: 2.0 }, 'right');
    expect(rightCenter.x).toBeGreaterThan(0);
    expect(rightCenter.x - leftCenter.x).toBeGreaterThanOrEqual(1.0);
  });

  it('clamps listener coordinates cleanly inside the listening zone at ear height', () => {
    const clamped = clampListenerPosition({ x: 9.0, y: 0.1, z: 9.0 });
    expect(clamped.x).toBeLessThan(CHAMBER_DIMENSIONS.widthM / 2);
    expect(clamped.z).toBeLessThan(CHAMBER_DIMENSIONS.lengthM / 2);
    expect(clamped.y).toBe(EAR_HEIGHT_M);

    const clampedNeg = clampListenerPosition({ x: -9.0, y: 2.5, z: -9.0 });
    expect(clampedNeg.x).toBeGreaterThan(-CHAMBER_DIMENSIONS.widthM / 2);
    expect(clampedNeg.z).toBeGreaterThanOrEqual(-0.35);
  });

  it('traces exact Order 0 direct rays from both speakers to listener with zero excess delay', () => {
    const bare = createBareRoomChamberState();
    const rays = traceAcousticRays3D(bare);
    const directs = rays.filter((r) => r.order === 0);

    expect(directs).toHaveLength(2);
    for (const r of directs) {
      expect(r.colorHex).toBe(RAY_ORDER_COLORS[0]);
      expect(r.points).toHaveLength(2);
      expect(r.bounceNormals).toHaveLength(0);
      expect(r.intensity).toBe(1);
      expect(r.excessDelayMs).toBe(0);
      expect(r.attenuationDb).toBe(0);
      expect(r.arrivalMs).toBeGreaterThan(4);
      expect(r.arrivalMs).toBeLessThan(18);
    }
  });

  it('traces exact 1st-order specular reflection points lying strictly on each room boundary plane', () => {
    const bare = createBareRoomChamberState();
    const rays = traceAcousticRays3D(bare);
    const firstOrder = rays.filter((r) => r.order === 1);

    // 2 speakers x 5 surfaces (left, right, front, rear, ceiling) = 10 rays
    expect(firstOrder).toHaveLength(10);

    const halfW = CHAMBER_DIMENSIONS.widthM / 2;
    const halfL = CHAMBER_DIMENSIONS.lengthM / 2;

    for (const ray of firstOrder) {
      expect(ray.colorHex).toBe(RAY_ORDER_COLORS[1]);
      expect(ray.points).toHaveLength(3);
      expect(ray.bounceNormals).toHaveLength(1);
      expect(ray.excessDelayMs).toBeGreaterThan(0);

      const hit = ray.points[1];
      const surf = ray.surfaces[0];
      if (surf === 'left') expect(hit.x).toBeCloseTo(-halfW, 3);
      if (surf === 'right') expect(hit.x).toBeCloseTo(halfW, 3);
      if (surf === 'front') expect(hit.z).toBeCloseTo(-halfL, 3);
      if (surf === 'rear') expect(hit.z).toBeCloseTo(halfL, 3);
      if (surf === 'ceiling') expect(hit.y).toBeCloseTo(CHAMBER_DIMENSIONS.heightM, 3);
    }
  });

  it('satisfies the physical law of specular reflection (angle of incidence === angle of reflection) on 1st-order walls', () => {
    const optimal = createOptimalStudioChamberState();
    const rays = traceAcousticRays3D(optimal);
    const leftWallRay = rays.find((r) => r.id === 'left-o1-left')!;
    expect(leftWallRay).toBeDefined();

    const [src, hit, dst] = leftWallRay.points;
    const n = leftWallRay.bounceNormals[0]; // (+1, 0, 0)

    const inVec = { x: src.x - hit.x, y: src.y - hit.y, z: src.z - hit.z };
    const outVec = { x: dst.x - hit.x, y: dst.y - hit.y, z: dst.z - hit.z };
    const inLen = Math.hypot(inVec.x, inVec.y, inVec.z);
    const outLen = Math.hypot(outVec.x, outVec.y, outVec.z);

    const cosInc = (inVec.x * n.x + inVec.y * n.y + inVec.z * n.z) / inLen;
    const cosRef = (outVec.x * n.x + outVec.y * n.y + outVec.z * n.z) / outLen;
    expect(cosInc).toBeCloseTo(cosRef, 3);
  });

  it('traces exact 2nd-order corner double-bounce rays with 4 vertices and 2 inward wall normals', () => {
    const bare = createBareRoomChamberState();
    const rays = traceAcousticRays3D(bare);
    const secondOrder = rays.filter((r) => r.order === 2);

    expect(secondOrder.length).toBeGreaterThanOrEqual(6);
    for (const ray of secondOrder) {
      expect(ray.colorHex).toBe(RAY_ORDER_COLORS[2]);
      expect(ray.points).toHaveLength(4);
      expect(ray.bounceNormals).toHaveLength(2);
      expect(ray.surfaces).toHaveLength(2);
      expect(ray.excessDelayMs).toBeGreaterThan(2);
      expect(ray.attenuationDb).toBeLessThan(0);
    }
  });

  it('computes exact acoustic path arrival time matching pathLength / SPEED_OF_SOUND', () => {
    const bare = createBareRoomChamberState();
    const rays = traceAcousticRays3D(bare);
    for (const ray of rays) {
      const expectedMs = (ray.pathLengthM / SPEED_OF_SOUND_M_S) * 1000;
      expect(Math.abs(ray.arrivalMs - expectedMs)).toBeLessThan(0.05);
    }
  });

  it('dramatically reduces reflected ray intensity when walls are treated with Absorbers / Diffusers / Bass Traps', () => {
    const bareAnalysis = analyzeAcousticChamber(createBareRoomChamberState());
    const treatedState = {
      ...createBareRoomChamberState(),
      walls: {
        front: 'CORNER_BASS_TRAP' as const,
        left: 'BROADBAND_ABSORBER' as const,
        right: 'BROADBAND_ABSORBER' as const,
        rear: 'OAK_QRD_DIFFUSER' as const
      }
    };
    const treatedAnalysis = analyzeAcousticChamber(treatedState);

    expect(treatedAnalysis.meanFirstOrderIntensity).toBeLessThan(
      bareAnalysis.meanFirstOrderIntensity * 0.7
    );
    expect(treatedAnalysis.meanSecondOrderIntensity).toBeLessThan(
      bareAnalysis.meanSecondOrderIntensity * 0.45
    );
  });

  it('drops RT60 from ~0.75-0.82s (Bare Concrete) down into studio mastering target ~0.27-0.36s when treated', () => {
    const bare = analyzeAcousticChamber(createBareRoomChamberState());
    const studio = analyzeAcousticChamber(createOptimalStudioChamberState());

    expect(bare.rt60Sec).toBeGreaterThanOrEqual(0.68);
    expect(bare.rt60Sec).toBeLessThanOrEqual(0.86);

    expect(studio.rt60Sec).toBeGreaterThanOrEqual(0.25);
    expect(studio.rt60Sec).toBeLessThanOrEqual(0.38);

    expect(studio.sabineRt60Sec).toBeLessThan(bare.sabineRt60Sec);
    expect(studio.eyringRt60Sec).toBeLessThan(bare.eyringRt60Sec);
    expect(studio.eyringRt60Sec).toBeLessThanOrEqual(studio.sabineRt60Sec);
  });

  it('produces monotonic RT60 reduction as each wall is progressively treated', () => {
    const s0 = createBareRoomChamberState();
    const s1 = { ...s0, walls: { ...s0.walls, front: 'CORNER_BASS_TRAP' as const } };
    const s2 = { ...s1, walls: { ...s1.walls, left: 'BROADBAND_ABSORBER' as const } };
    const s3 = { ...s2, walls: { ...s2.walls, right: 'BROADBAND_ABSORBER' as const } };
    const s4 = { ...s3, walls: { ...s3.walls, rear: 'OAK_QRD_DIFFUSER' as const } };

    const r0 = analyzeAcousticChamber(s0).rt60Sec;
    const r1 = analyzeAcousticChamber(s1).rt60Sec;
    const r2 = analyzeAcousticChamber(s2).rt60Sec;
    const r3 = analyzeAcousticChamber(s3).rt60Sec;
    const r4 = analyzeAcousticChamber(s4).rt60Sec;

    expect(r1).toBeLessThan(r0);
    expect(r2).toBeLessThan(r1);
    expect(r3).toBeLessThan(r2);
    expect(r4).toBeLessThan(r3);
  });

  it('improves ISO-3382 Clarity C80 (dB) and Phase Coherence (%) when upgrading from Bare Room to Optimal Studio', () => {
    const bare = analyzeAcousticChamber(createBareRoomChamberState());
    const studio = analyzeAcousticChamber(createOptimalStudioChamberState());

    expect(studio.clarityC80Db).toBeGreaterThan(bare.clarityC80Db + 3.5);
    expect(studio.phaseCoherencePct).toBeGreaterThan(bare.phaseCoherencePct + 12);
    expect(studio.phaseCoherencePct).toBeGreaterThanOrEqual(90);
  });

  it('locks Cardas Golden-Ratio Sweet Spot with ~60 deg equilateral apex and 0.00ms ITD in Optimal Studio preset', () => {
    const bare = analyzeAcousticChamber(createBareRoomChamberState());
    const studio = analyzeAcousticChamber(createOptimalStudioChamberState());

    expect(bare.isCardasAligned).toBe(false);
    expect(bare.itdMs).toBeGreaterThan(0.1);

    expect(studio.isCardasAligned).toBe(true);
    expect(studio.cardasScore).toBeGreaterThanOrEqual(92);
    expect(studio.itdMs).toBeCloseTo(0, 2);
    expect(Math.abs(studio.stereoApexAngleDeg - 60)).toBeLessThan(3);
  });

  it('tracks signed ITD direction accurately when listener chair is dragged left vs right', () => {
    const centered = createOptimalStudioChamberState();
    const movedLeft = {
      ...centered,
      listener: { ...centered.listener, x: -0.75 }
    };
    const movedRight = {
      ...centered,
      listener: { ...centered.listener, x: 0.75 }
    };

    const aLeft = analyzeAcousticChamber(movedLeft);
    const aRight = analyzeAcousticChamber(movedRight);

    // Moving toward Left speaker means Right path > Left path -> positive signedItdMs
    expect(aLeft.signedItdMs).toBeGreaterThan(0.5);
    expect(aRight.signedItdMs).toBeLessThan(-0.5);
    expect(aLeft.itdMs).toBeCloseTo(aRight.itdMs, 1);
  });

  it('smooths in-room low-frequency modal variance when Corner Bass Traps & absorbers are installed', () => {
    const bare = analyzeAcousticChamber(createBareRoomChamberState());
    const studio = analyzeAcousticChamber(createOptimalStudioChamberState());

    expect(bare.frequencyResponse).toHaveLength(40);
    expect(studio.frequencyResponse).toHaveLength(40);
    expect(bare.frequencyResponse[0].freqHz).toBe(25);
    expect(bare.frequencyResponse[39].freqHz).toBe(16000);
    expect(studio.modalVarianceDb).toBeLessThan(bare.modalVarianceDb);
  });

  it('returns time-sorted impulse response spikes starting with Order 0 direct arrivals', () => {
    const analysis = analyzeAcousticChamber(createOptimalStudioChamberState());
    expect(analysis.impulseSpikes.length).toBe(analysis.rays.length);
    expect(analysis.impulseSpikes[0].order).toBe(0);
    expect(analysis.impulseSpikes[1].order).toBe(0);

    for (let i = 1; i < analysis.impulseSpikes.length; i++) {
      expect(analysis.impulseSpikes[i].timeMs).toBeGreaterThanOrEqual(
        analysis.impulseSpikes[i - 1].timeMs
      );
    }
  });

  it('computes 6 octave-band Sabine & Eyring RT60 curves with finite positive values', () => {
    const analysis = analyzeAcousticChamber(createOptimalStudioChamberState());
    expect(analysis.octaveRt60).toHaveLength(6);
    for (const band of analysis.octaveRt60) {
      expect(band.effectiveAlpha).toBeGreaterThan(0.05);
      expect(band.effectiveAlpha).toBeLessThan(0.95);
      expect(band.sabineSec).toBeGreaterThan(0.1);
      expect(band.eyringSec).toBeGreaterThan(0.1);
      expect(band.eyringSec).toBeLessThanOrEqual(band.sabineSec);
    }
  });

  it('raises ceiling effective alpha modestly when studio walls are comprehensively treated', () => {
    const bareWalls = createBareRoomChamberState().walls;
    const studioWalls = createOptimalStudioChamberState().walls;
    expect(getSurfaceEffectiveAlpha('ceiling', studioWalls, 1000)).toBeGreaterThan(
      getSurfaceEffectiveAlpha('ceiling', bareWalls, 1000)
    );
  });

  it('evaluates Floor Standing-Wave Pressure Field with exact grid size and bounded [-1, 1] values', () => {
    const state = createBareRoomChamberState();
    const field = computeFloorStandingWaveField(state, 32, 40, 0.4, 0);

    expect(field.gridX).toBe(32);
    expect(field.gridZ).toBe(40);
    expect(field.values.length).toBe(32 * 40);
    expect(field.dominantModes.length).toBeGreaterThan(0);

    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < field.values.length; i++) {
      const v = field.values[i];
      expect(Number.isFinite(v)).toBe(true);
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    expect(minV).toBeGreaterThanOrEqual(-1);
    expect(maxV).toBeLessThanOrEqual(1);
    expect(maxV - minV).toBeGreaterThan(0.4);
  });

  it('reduces Floor Standing-Wave modal intensity and SWR (dB) when Corner Bass Traps are installed', () => {
    const bare = createBareRoomChamberState();
    const trapped = {
      ...bare,
      walls: {
        front: 'CORNER_BASS_TRAP' as const,
        left: 'CORNER_BASS_TRAP' as const,
        right: 'CORNER_BASS_TRAP' as const,
        rear: 'CORNER_BASS_TRAP' as const
      }
    };

    const bareField = computeFloorStandingWaveField(bare, 24, 30, 0);
    const trappedField = computeFloorStandingWaveField(trapped, 24, 30, 0);

    expect(trappedField.modalIntensityIndex).toBeLessThan(bareField.modalIntensityIndex);
    expect(trappedField.standingWaveRatioDb).toBeLessThan(bareField.standingWaveRatioDb);
  });

  it('shifts dominant room eigenmodes when switching excitation frequency between 63Hz, 85Hz, and 125Hz', () => {
    const base = createBareRoomChamberState();
    const f63 = computeFloorStandingWaveField({ ...base, modeFreqHz: 63 }, 20, 24, 0);
    const f125 = computeFloorStandingWaveField({ ...base, modeFreqHz: 125 }, 20, 24, 0);

    expect(f63.dominantModes[0].freqHz).not.toBe(f125.dominantModes[0].freqHz);
    expect(f125.dominantModes[0].freqHz).toBeGreaterThan(f63.dominantModes[0].freqHz);
  });

  it('reacts to live audio bass boost on the floor standing-wave pressure field', () => {
    const treated = createOptimalStudioChamberState();
    const idleField = computeFloorStandingWaveField(treated, 20, 24, 0, 0);
    const pulsedField = computeFloorStandingWaveField(treated, 20, 24, 0, 0.9);

    expect(pulsedField.modalIntensityIndex).toBeGreaterThan(idleField.modalIntensityIndex);
  });

  it('synthesizes live Web Audio HRTF & room-mode Biquad parameters shifting audibly from Bare Room to Treated Studio', () => {
    const bare = analyzeAcousticChamber(createBareRoomChamberState());
    const studio = analyzeAcousticChamber(createOptimalStudioChamberState());

    // Bare concrete has noticeably higher wet reverb mix & low-frequency modal boom
    expect(bare.audioDsp.wetMix).toBeGreaterThan(studio.audioDsp.wetMix + 0.25);
    expect(bare.audioDsp.bassModeDb).toBeGreaterThan(studio.audioDsp.bassModeDb + 1.5);
    expect(bare.audioDsp.reflectionDensity).toBeGreaterThan(studio.audioDsp.reflectionDensity + 0.2);

    // Optimal studio centers stereo pan & HRTF X coordinate at 0
    expect(studio.audioDsp.stereoPan).toBeCloseTo(0, 2);
    expect(studio.audioDsp.hrtfSourcePos.x).toBeCloseTo(0, 2);
    expect(studio.audioDsp.hrtfSourcePos.z).toBeLessThan(-1.0);
  });

  it('steers Web Audio HRTF X and stereoPan dynamically when listener moves off-center', () => {
    const studio = createOptimalStudioChamberState();
    const listenerLeft = analyzeAcousticChamber({
      ...studio,
      listener: { ...studio.listener, x: -0.9 }
    });
    const listenerRight = analyzeAcousticChamber({
      ...studio,
      listener: { ...studio.listener, x: 0.9 }
    });

    // When listener sits left of centerline, soundstage appears to their right (+X / +pan)
    expect(listenerLeft.audioDsp.hrtfSourcePos.x).toBeGreaterThan(0.5);
    expect(listenerLeft.audioDsp.stereoPan).toBeGreaterThan(0.3);

    // When listener sits right of centerline, soundstage appears to their left (-X / -pan)
    expect(listenerRight.audioDsp.hrtfSourcePos.x).toBeLessThan(-0.5);
    expect(listenerRight.audioDsp.stereoPan).toBeLessThan(-0.3);
  });

  it('updates treatedWallCount accurately as individual walls are upgraded', () => {
    const s = createBareRoomChamberState();
    expect(analyzeAcousticChamber(s).treatedWallCount).toBe(0);

    const s2 = {
      ...s,
      walls: { ...s.walls, left: 'OAK_QRD_DIFFUSER' as const, rear: 'OAK_QRD_DIFFUSER' as const }
    };
    expect(analyzeAcousticChamber(s2).treatedWallCount).toBe(2);
    expect(analyzeAcousticChamber(createOptimalStudioChamberState()).treatedWallCount).toBe(4);
  });

  it('remains completely deterministic across repeated invocations', () => {
    const state = createOptimalStudioChamberState();
    const a = analyzeAcousticChamber(state);
    const b = analyzeAcousticChamber(state);
    expect(a).toEqual(b);
  });
});
