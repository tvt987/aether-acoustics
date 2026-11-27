import { describe, expect, it } from 'vitest';
import { DEFAULT_EQ_BANDS, SWEET_SPOT_POSITION } from '../acoustics';
import {
  clampRoomDimensions,
  clampSpeakerSeparationM,
  clampToeInDeg,
  computeFrequencyResponseSeries,
  computeSpatialRadarMetrics,
  computeThdCurveSeries,
  DEFAULT_ROOM_DIMENSIONS,
  evaluateAmplifierTelemetryAtWattage,
  simulateRoomAcoustics,
  SPEED_OF_SOUND_MS,
  SURFACE_MATERIAL_LIST,
  SURFACE_MATERIALS,
  THD_SAMPLE_WATTS
} from '../spatialAcoustics';

describe('v3.0 Spatial Acoustics, HRTF Radar, Sabine/Eyring RT60 & THD+N Engine', () => {
  it('clamps room dimensions, toe-in angles, and speaker separation to physical bounds', () => {
    expect(clampRoomDimensions({ length: 1, width: 20, height: Number.NaN })).toEqual({
      length: 3.5,
      width: 9.0,
      height: DEFAULT_ROOM_DIMENSIONS.height
    });
    expect(clampToeInDeg(-10)).toBe(0);
    expect(clampToeInDeg(45)).toBe(25);
    expect(clampToeInDeg(Number.NaN)).toBe(12);
    expect(clampSpeakerSeparationM(0.5)).toBe(1.8);
    expect(clampSpeakerSeparationM(8.2)).toBe(4.5);
    expect(clampSpeakerSeparationM(2.74)).toBe(2.7);
  });

  it('defines all 5 architectural acoustic surface materials with valid multi-band alphas', () => {
    const names = SURFACE_MATERIAL_LIST.map((m) => m.nameEn);
    expect(names).toEqual([
      'Raw Concrete',
      'Walnut Acoustic Slats',
      'Plush Velvet Drapes',
      'Studio Broadband Traps',
      'Glass Loft'
    ]);

    for (const mat of SURFACE_MATERIAL_LIST) {
      for (const band of ['125Hz', '500Hz', '1kHz', '4kHz'] as const) {
        expect(mat.absorption[band]).toBeGreaterThan(0);
        expect(mat.absorption[band]).toBeLessThan(1);
      }
    }
  });

  it('satisfies Eyring < Sabine RT60 invariant across all 4 octave bands and all 5 materials', () => {
    for (const mat of SURFACE_MATERIAL_LIST) {
      const sim = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, mat.id);
      expect(sim.bands).toHaveLength(4);
      expect(sim.bands.map((b) => b.band)).toEqual(['125Hz', '500Hz', '1kHz', '4kHz']);
      for (const band of sim.bands) {
        expect(band.eyringSec).toBeLessThanOrEqual(band.sabineSec);
        expect(band.eyringSec).toBeGreaterThanOrEqual(0.07);
      }
    }
  });

  it('orders multi-band RT60 physically across broadband traps, walnut slats, velvet, glass, and raw concrete', () => {
    const traps = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'broadband-traps');
    const walnut = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'walnut-slats');
    const velvet = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'velvet-drapes');
    const glass = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'glass-loft');
    const concrete = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'raw-concrete');

    expect(traps.rt60MidSec).toBeLessThan(walnut.rt60MidSec);
    expect(walnut.rt60MidSec).toBeLessThan(glass.rt60MidSec);
    expect(glass.rt60MidSec).toBeLessThan(concrete.rt60MidSec);

    // Velvet drapes damp 4kHz far more effectively than Glass Loft
    const velvet4k = velvet.bands.find((b) => b.band === '4kHz')!;
    const glass4k = glass.bands.find((b) => b.band === '4kHz')!;
    expect(velvet4k.eyringSec).toBeLessThan(glass4k.eyringSec * 0.45);

    // Glass Loft passes 125Hz sub-bass better than Raw Concrete
    const glass125 = glass.bands.find((b) => b.band === '125Hz')!;
    const concrete125 = concrete.bands.find((b) => b.band === '125Hz')!;
    expect(glass125.eyringSec).toBeLessThan(concrete125.eyringSec);
  });

  it('scales RT60 proportionally upward as room volume grows', () => {
    const smallRoom = simulateRoomAcoustics({ length: 4.0, width: 3.5, height: 2.6 }, 'walnut-slats');
    const largeHall = simulateRoomAcoustics({ length: 10.5, width: 8.0, height: 4.4 }, 'walnut-slats');

    expect(largeHall.volumeM3).toBeGreaterThan(smallRoom.volumeM3 * 4);
    expect(largeHall.rt60MidSec).toBeGreaterThan(smallRoom.rt60MidSec);
    expect(largeHall.schroederFreqHz).toBeLessThan(smallRoom.schroederFreqHz);
  });

  it('computes exact axial standing-wave modes (1st-3rd order) and Schroeder frequency', () => {
    const dim = { length: 6.0, width: 4.5, height: 3.0 };
    const sim = simulateRoomAcoustics(dim, 'walnut-slats');

    expect(sim.axialModes).toHaveLength(9);
    // Verify ascending frequency order
    for (let i = 1; i < sim.axialModes.length; i++) {
      expect(sim.axialModes[i].freqHz).toBeGreaterThanOrEqual(sim.axialModes[i - 1].freqHz);
    }

    const l1 = sim.axialModes.find((m) => m.label === 'L1')!;
    const w1 = sim.axialModes.find((m) => m.label === 'W1')!;
    const h1 = sim.axialModes.find((m) => m.label === 'H1')!;
    const h2 = sim.axialModes.find((m) => m.label === 'H2')!;

    expect(l1.freqHz).toBeCloseTo(SPEED_OF_SOUND_MS / (2 * 6.0), 1);
    expect(w1.freqHz).toBeCloseTo(SPEED_OF_SOUND_MS / (2 * 4.5), 1);
    expect(h1.freqHz).toBeCloseTo(SPEED_OF_SOUND_MS / (2 * 3.0), 1);
    expect(h2.freqHz).toBeCloseTo((2 * SPEED_OF_SOUND_MS) / (2 * 3.0), 1);

    // Schroeder f_s = 2000 * sqrt(RT60 / V)
    const expectedSchroeder = Math.round(2000 * Math.sqrt(sim.rt60MidSec / sim.volumeM3));
    expect(sim.schroederFreqHz).toBe(expectedSchroeder);
  });

  it('detects modal clustering when room dimensions share coincident integer ratios', () => {
    // 6.0m x 6.0m x 3.0m has L1 = W1 = 28.6 Hz and L2 = H1 = 57.2 Hz (severe clustering!)
    const cubicRatio = simulateRoomAcoustics({ length: 6.0, width: 6.0, height: 3.0 }, 'raw-concrete');
    expect(cubicRatio.modalClusteringWarning).toBe(true);

    // Bolt/golden-ratio inspired non-coincident room
    const balanced = simulateRoomAcoustics({ length: 6.7, width: 4.9, height: 2.9 }, 'walnut-slats');
    expect(balanced.axialModes.find((m) => m.label === 'L1')!.freqHz).not.toBeCloseTo(
      balanced.axialModes.find((m) => m.label === 'W1')!.freqHz,
      0
    );
  });

  it('recommends escalating acoustic treatment kits from reference trim to full architectural overhaul', () => {
    const trapsSim = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'broadband-traps');
    const concreteLoft = simulateRoomAcoustics({ length: 9.0, width: 7.0, height: 4.0 }, 'raw-concrete');

    expect(trapsSim.treatmentKit.tier).toBe('reference-locked');
    expect(concreteLoft.treatmentKit.tier).toBe('architectural-overhaul');
    expect(concreteLoft.treatmentKit.bassTrapsCount).toBeGreaterThanOrEqual(6);
    expect(concreteLoft.treatmentKit.predictedRt60MidSec).toBeLessThan(concreteLoft.rt60MidSec * 0.5);
  });

  it('locks binaural sweet spot with 0 us ITD and centered HRTF vector on symmetry axis', () => {
    const centered = computeSpatialRadarMetrics({
      listenerNorm: { x: 0.5, y: 0.52 },
      speakerToeInDeg: 18,
      speakerSeparationM: 2.6,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'walnut-slats'
    });

    expect(centered.itdUs).toBe(0);
    expect(centered.absItdUs).toBe(0);
    expect(centered.pathDeltaM).toBe(0);
    expect(centered.azimuthDeg).toBe(0);
    expect(centered.stereoPan).toBe(0);
    expect(centered.hrtfSourcePos.x).toBeCloseTo(0, 2);
    expect(centered.hrtfSourcePos.z).toBeLessThan(0);
    expect(centered.imagingCoherencePct).toBeGreaterThanOrEqual(85);
    expect(centered.phantomCenterPct).toBeGreaterThanOrEqual(85);
    expect(centered.sweetSpotLocked).toBe(true);
  });

  it('computes symmetric signed ITD (us) and opposite HRTF X vectors when shifting listener left vs right', () => {
    const leftSeat = computeSpatialRadarMetrics({
      listenerNorm: { x: 0.25, y: 0.6 },
      speakerToeInDeg: 14,
      speakerSeparationM: 2.6,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'walnut-slats'
    });
    const rightSeat = computeSpatialRadarMetrics({
      listenerNorm: { x: 0.75, y: 0.6 },
      speakerToeInDeg: 14,
      speakerSeparationM: 2.6,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'walnut-slats'
    });

    // Moving left makes left speaker closer -> negative ITD (L arrives first)
    expect(leftSeat.itdUs).toBeLessThan(-400);
    expect(rightSeat.itdUs).toBeGreaterThan(400);
    expect(leftSeat.itdUs).toBe(-rightSeat.itdUs);

    // HRTF X coordinate shifts opposite to listener lateral displacement
    expect(leftSeat.hrtfSourcePos.x).toBeGreaterThan(0);
    expect(rightSeat.hrtfSourcePos.x).toBeLessThan(0);
    expect(leftSeat.hrtfSourcePos.x).toBeCloseTo(-rightSeat.hrtfSourcePos.x, 2);

    // Off-axis Haas shift degrades phantom center stability & unlocks sweet spot
    expect(leftSeat.sweetSpotLocked).toBe(false);
    expect(leftSeat.phantomCenterPct).toBeLessThan(65);
  });

  it('constrains speaker separation inside narrow room walls and rewards optimal toe-in alignment', () => {
    const narrowRoom = { length: 5.0, width: 3.2, height: 2.8 };
    const metrics = computeSpatialRadarMetrics({
      listenerNorm: { x: 0.5, y: 0.6 },
      speakerToeInDeg: 15,
      speakerSeparationM: 4.5, // wider than room width!
      room: narrowRoom,
      surfaceMaterialId: 'walnut-slats'
    });

    expect(metrics.effectiveSeparationM).toBeLessThanOrEqual(narrowRoom.width - 0.7);
    expect(metrics.leftSpeakerM.x).toBeGreaterThan(0.2);
    expect(metrics.rightSpeakerM.x).toBeLessThan(narrowRoom.width - 0.2);

    // Comparing 0° parallel vs optimal toe-in at wide separation
    const parallel = computeSpatialRadarMetrics({
      listenerNorm: { x: 0.5, y: 0.55 },
      speakerToeInDeg: 0,
      speakerSeparationM: 3.4,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'broadband-traps'
    });
    const aligned = computeSpatialRadarMetrics({
      listenerNorm: { x: 0.5, y: 0.55 },
      speakerToeInDeg: 22,
      speakerSeparationM: 3.4,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'broadband-traps'
    });

    expect(aligned.toeInErrorDeg).toBeLessThan(parallel.toeInErrorDeg);
    expect(aligned.imagingCoherencePct).toBeGreaterThan(parallel.imagingCoherencePct);
    expect(aligned.phantomCenterPct).toBeGreaterThan(parallel.phantomCenterPct);
  });

  it('generates 20Hz-20kHz log frequency response where DSP room correction flattens raw concrete modes', () => {
    const roomSim = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'raw-concrete');
    const radarMetrics = computeSpatialRadarMetrics({
      listenerNorm: SWEET_SPOT_POSITION,
      speakerToeInDeg: 14,
      speakerSeparationM: 2.6,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'raw-concrete'
    });

    const fr = computeFrequencyResponseSeries({
      roomSim,
      eqBands: DEFAULT_EQ_BANDS,
      radarMetrics,
      pointCount: 72
    });

    expect(fr.points).toHaveLength(72);
    expect(fr.points[0].freqHz).toBeCloseTo(20, 1);
    expect(fr.points[71].freqHz).toBeCloseTo(20000, 0);
    for (let i = 1; i < fr.points.length; i++) {
      expect(fr.points[i].freqHz).toBeGreaterThan(fr.points[i - 1].freqHz);
    }

    // Raw concrete room has significant modal peaks; DSP FIR correction dramatically reduces deviation
    expect(fr.rawDeviationDb).toBeGreaterThan(4.0);
    expect(fr.correctedDeviationDb).toBeLessThan(fr.rawDeviationDb * 0.35);
    expect(fr.phaseCoherencePct).toBeGreaterThanOrEqual(80);
  });

  it('propagates user 5-band parametric EQ changes directly into the DSP room-corrected curve', () => {
    const roomSim = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'broadband-traps');
    const radarMetrics = computeSpatialRadarMetrics({
      listenerNorm: SWEET_SPOT_POSITION,
      speakerToeInDeg: 14,
      speakerSeparationM: 2.6,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'broadband-traps'
    });

    const flatFr = computeFrequencyResponseSeries({
      roomSim,
      eqBands: DEFAULT_EQ_BANDS,
      radarMetrics,
      pointCount: 64
    });

    const boostedEq = DEFAULT_EQ_BANDS.map((b) => (b.id === 'presence' ? { ...b, gainDb: 6 } : b));
    const boostedFr = computeFrequencyResponseSeries({
      roomSim,
      eqBands: boostedEq,
      radarMetrics,
      pointCount: 64
    });

    // Find point closest to 1000Hz
    const idx1k = flatFr.points.reduce(
      (best, pt, idx) =>
        Math.abs(pt.freqHz - 1000) < Math.abs(flatFr.points[best].freqHz - 1000) ? idx : best,
      0
    );

    expect(boostedFr.points[idx1k].dspCorrectedDb - flatFr.points[idx1k].dspCorrectedDb).toBeGreaterThan(
      4.5
    );
  });

  it('hits exact 0.0018% THD+N reference floor at 50W nominal output in Flat DSP mode', () => {
    const ref = evaluateAmplifierTelemetryAtWattage(50, 'flat', 2.6);
    expect(ref.watts).toBe(50);
    expect(ref.thdPct).toBe(0.0018);
    expect(ref.sinadDb).toBeCloseTo(94.9, 1);
    expect(ref.headroomDb).toBeCloseTo(7.0, 1);
  });

  it('models low-watt noise floor, high-watt thermal knee, warm tube H2 lift, and SPL power scaling', () => {
    const w1 = evaluateAmplifierTelemetryAtWattage(1, 'flat', 2.5);
    const w50 = evaluateAmplifierTelemetryAtWattage(50, 'flat', 2.5);
    const w100 = evaluateAmplifierTelemetryAtWattage(100, 'flat', 2.5);
    const w250 = evaluateAmplifierTelemetryAtWattage(250, 'flat', 2.5);
    const warm50 = evaluateAmplifierTelemetryAtWattage(50, 'warm', 2.5);

    expect(w1.thdPct).toBeGreaterThan(w50.thdPct);
    expect(w250.thdPct).toBeGreaterThan(w50.thdPct);
    expect(w250.headroomDb).toBe(0);

    // Doubling power 50W -> 100W increases SPL by +3.0 dB
    expect(w100.splAtSeatDb - w50.splAtSeatDb).toBeCloseTo(3.0, 1);

    // Warm analog tube profile introduces deliberate even-order H2 harmonic warmth
    expect(warm50.harmonicsDbc.h2).toBeGreaterThan(w50.harmonicsDbc.h2 + 10);
    expect(warm50.thdPct).toBeGreaterThan(w50.thdPct);
  });

  it('generates 13 monotonic wattage points across 1W-250W for the THD+N analyzer curve', () => {
    const series = computeThdCurveSeries('flat');
    expect(series).toHaveLength(THD_SAMPLE_WATTS.length);
    expect(series[0].watts).toBe(1);
    expect(series[series.length - 1].watts).toBe(250);
    expect(series.find((p) => p.watts === 50)?.thdPct).toBe(0.0018);
    expect(SURFACE_MATERIALS['raw-concrete'].legacyRoomId).toBe('concrete');
    expect(SURFACE_MATERIALS['broadband-traps'].legacyRoomId).toBe('anechoic');
  });

  it('computes SPL inverse-square attenuation accurately as listener distance doubles', () => {
    const near = evaluateAmplifierTelemetryAtWattage(50, 'flat', 1.5);
    const far = evaluateAmplifierTelemetryAtWattage(50, 'flat', 3.0);
    // Doubling distance drops acoustic SPL by ~6.02 dB (within 0.1 dB display rounding)
    const drop = near.splAtSeatDb - far.splAtSeatDb;
    expect(drop).toBeGreaterThanOrEqual(5.9);
    expect(drop).toBeLessThanOrEqual(6.15);
  });

  it('clamps amplifier wattage safely for out-of-range and NaN inputs', () => {
    expect(evaluateAmplifierTelemetryAtWattage(0, 'flat').watts).toBe(1);
    expect(evaluateAmplifierTelemetryAtWattage(999, 'flat').watts).toBe(250);
    expect(evaluateAmplifierTelemetryAtWattage(Number.NaN, 'flat').watts).toBe(50);
  });

  it('keeps spatial DSP profile distortion close to flat reference without tube H2 bloat', () => {
    const flat50 = evaluateAmplifierTelemetryAtWattage(50, 'flat');
    const spatial50 = evaluateAmplifierTelemetryAtWattage(50, 'spatial');
    expect(spatial50.thdPct).toBeCloseTo(0.002, 4);
    expect(spatial50.harmonicsDbc.h2).toBe(flat50.harmonicsDbc.h2);
  });

  it('clamps listener coordinates safely inside spatial radar room bounds', () => {
    const extreme = computeSpatialRadarMetrics({
      listenerNorm: { x: -5, y: 12 },
      speakerToeInDeg: 14,
      speakerSeparationM: 2.6,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'walnut-slats'
    });
    expect(extreme.listenerNorm.x).toBe(0.1);
    expect(extreme.listenerNorm.y).toBe(0.9);
    expect(extreme.stereoPan).toBeGreaterThanOrEqual(-0.95);
    expect(extreme.stereoPan).toBeLessThanOrEqual(0.95);
  });

  it('maps HRTF elevation Y smoothly with speaker toe-in angle', () => {
    const lowToe = computeSpatialRadarMetrics({
      listenerNorm: SWEET_SPOT_POSITION,
      speakerToeInDeg: 0,
      speakerSeparationM: 2.6,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'walnut-slats'
    });
    const highToe = computeSpatialRadarMetrics({
      listenerNorm: SWEET_SPOT_POSITION,
      speakerToeInDeg: 25,
      speakerSeparationM: 2.6,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'walnut-slats'
    });
    expect(highToe.hrtfSourcePos.y).toBeGreaterThan(lowToe.hrtfSourcePos.y);
  });

  it('produces higher raw room HF energy in Glass Loft than in Plush Velvet Drapes', () => {
    const radar = computeSpatialRadarMetrics({
      listenerNorm: SWEET_SPOT_POSITION,
      speakerToeInDeg: 14,
      speakerSeparationM: 2.6,
      room: DEFAULT_ROOM_DIMENSIONS,
      surfaceMaterialId: 'glass-loft'
    });
    const glassFr = computeFrequencyResponseSeries({
      roomSim: simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'glass-loft'),
      eqBands: DEFAULT_EQ_BANDS,
      radarMetrics: radar,
      pointCount: 64
    });
    const velvetFr = computeFrequencyResponseSeries({
      roomSim: simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'velvet-drapes'),
      eqBands: DEFAULT_EQ_BANDS,
      radarMetrics: { ...radar },
      pointCount: 64
    });

    const lastIdx = glassFr.points.length - 1; // 20kHz
    expect(glassFr.points[lastIdx].rawRoomDb).toBeGreaterThan(velvetFr.points[lastIdx].rawRoomDb);
  });

  it('marks multi-band RT60 target corridor flags accurately for studio broadband vs raw concrete', () => {
    const traps = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'broadband-traps');
    const concrete = simulateRoomAcoustics(DEFAULT_ROOM_DIMENSIONS, 'raw-concrete');

    expect(traps.bands.some((b) => b.inTargetZone)).toBe(true);
    expect(concrete.bands.every((b) => !b.inTargetZone)).toBe(true);
  });

  it('keeps speaker positions symmetric across room center for any valid separation', () => {
    const dim = { length: 7.4, width: 6.2, height: 3.2 };
    const m = computeSpatialRadarMetrics({
      listenerNorm: SWEET_SPOT_POSITION,
      speakerToeInDeg: 16,
      speakerSeparationM: 3.4,
      room: dim,
      surfaceMaterialId: 'velvet-drapes'
    });
    expect(m.leftSpeakerM.x + m.rightSpeakerM.x).toBeCloseTo(dim.width, 2);
    expect(m.rightSpeakerM.x - m.leftSpeakerM.x).toBeCloseTo(3.4, 2);
    expect(m.leftSpeakerM.y).toBe(m.rightSpeakerM.y);
  });
});
