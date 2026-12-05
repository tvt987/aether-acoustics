import { describe, expect, it } from 'vitest';
import { ExtendedProceduralAudioFoley } from '../aetherAnechoicFoley';
import {
  assertRule14Consistency,
  ClientPerfTelemetryGuard,
  formatTelemetryPill
} from '../../telemetry/clientPerfTelemetryGuard';

describe('Wave 13 Aether Anechoic Foley (v2.2) & ClientPerfTelemetryGuard', () => {
  it('stays muted at T=0 with zero AudioContext allocations until unlockFromGesture()', () => {
    let ctorCalls = 0;
    const g = globalThis as unknown as { AudioContext?: unknown };
    const prev = g.AudioContext;
    g.AudioContext = class {
      constructor() {
        ctorCalls++;
      }
    };
    try {
      const foley = new ExtendedProceduralAudioFoley('aether-anechoic-sweep');
      expect(foley.isMuted).toBe(true);
      expect(foley.pooledNodeCount).toBe(0);
      expect(ctorCalls).toBe(0);
      const unscheduled = foley.triggerAnechoicSweep({ mode: 'farina-ess' });
      expect(unscheduled.scheduled).toBe(false);
    } finally {
      g.AudioContext = prev;
    }
  });

  it('allocates exact 9-node pool on unlock, locks ESS/RT60 ramps against update() clobber, and survives NaN fuzzing', async () => {
    let oscCount = 0;
    let gainCount = 0;
    let biquadCount = 0;
    let bufSrcCount = 0;
    let mockTime = 1.0;

    const makeParam = () => ({
      setValueAtTime: (_v: number, _t: number) => {},
      setTargetAtTime: (_v: number, _t: number, _tc: number) => {},
      linearRampToValueAtTime: (_v: number, _t: number) => {},
      exponentialRampToValueAtTime: (_v: number, _t: number) => {},
      cancelScheduledValues: (_t: number) => {}
    });

    const g = globalThis as unknown as { AudioContext?: unknown };
    const prev = g.AudioContext;
    g.AudioContext = class {
      sampleRate = 48000;
      state: AudioContextState = 'suspended';
      destination = {};
      get currentTime() {
        return mockTime;
      }
      async resume() {
        this.state = 'running';
      }
      async close() {
        this.state = 'closed';
      }
      createGain() {
        gainCount++;
        return { gain: makeParam(), connect: () => {}, disconnect: () => {} };
      }
      createOscillator() {
        oscCount++;
        return {
          type: 'sine',
          frequency: makeParam(),
          connect: () => {},
          disconnect: () => {},
          start: () => {},
          stop: () => {}
        };
      }
      createBiquadFilter() {
        biquadCount++;
        return {
          type: 'bandpass',
          frequency: makeParam(),
          Q: makeParam(),
          connect: () => {},
          disconnect: () => {}
        };
      }
      createBuffer(_ch: number, len: number, _sr: number) {
        const arr = new Float32Array(len);
        return { getChannelData: () => arr };
      }
      createBufferSource() {
        bufSrcCount++;
        return {
          buffer: null,
          loop: false,
          connect: () => {},
          disconnect: () => {},
          start: () => {},
          stop: () => {}
        };
      }
    };

    try {
      const foley = new ExtendedProceduralAudioFoley('aether-anechoic-sweep');
      const ok = await foley.unlockFromGesture();
      expect(ok).toBe(true);
      expect(foley.isMuted).toBe(false);
      expect(foley.pooledNodeCount).toBe(9);
      // 4 GainNodes + 2 OscillatorNodes + 2 BiquadFilterNodes + 1 AudioBufferSourceNode = 9 nodes!
      expect(gainCount + oscCount + biquadCount + bufSrcCount).toBe(9);

      const ess = foley.triggerAnechoicSweep({
        mode: 'farina-ess',
        startHz: 20,
        endHz: 20000,
        durationSec: 2.5
      });
      expect(ess.scheduled).toBe(true);
      expect(ess.endHz).toBeLessThanOrEqual(48000 * 0.45);

      const rt60 = foley.triggerAnechoicSweep({
        mode: 'rt60-burst',
        sabineRt60Sec: 0.42,
        eyringRt60Sec: 0.34
      });
      expect(rt60.scheduled).toBe(true);
      expect(rt60.effectiveRt60Sec).toBeGreaterThan(0.34);
      expect(rt60.effectiveRt60Sec).toBeLessThan(0.42);

      // 1,000 continuous ticks + tactile clicks allocate 0 extra AudioNodes
      for (let i = 0; i < 1000; i++) {
        mockTime += 0.016;
        foley.update({ rt60Sec: Number.NaN, sabineRt60Sec: 0.4, eyringRt60Sec: 0.32 });
      }
      foley.triggerTactileClick('crown');
      foley.triggerTactileClick('pusher');
      expect(gainCount + oscCount + biquadCount + bufSrcCount).toBe(9);

      await foley.dispose();
      expect(foley.isDisposed).toBe(true);
    } finally {
      g.AudioContext = prev;
    }
  });

  it('enforces skipFirstN: 5 warmup skip and Rule 14 intra-pill FPS/ms mathematical consistency', () => {
    const el = { textContent: null as string | null };
    const guard = new ClientPerfTelemetryGuard({
      skipFirstN: 5,
      windowSize: 16,
      domUpdateStride: 4,
      tierLabel: 'SW'
    });
    guard.bindElement(el);
    expect(el.textContent).toBe('WARMUP | SW');

    let t = 100;
    for (let i = 0; i < 5; i++) {
      guard.beginFrame(t);
      t += 24;
      expect(guard.endFrame(t)).toBe(false);
      t += 120;
    }
    expect(guard.getSnapshot().warmupFramesSkipped).toBe(5);
    expect(guard.getSnapshot().sampleCount).toBe(0);

    // Frame 6 records real CPU work (2.4ms) -> immediate DOM & stage metrics availability
    guard.beginFrame(t);
    expect(guard.endFrame(t + 2.4)).toBe(true);
    const snap = guard.getSnapshot();
    expect(snap.sampleCount).toBe(1);
    expect(snap.displayedFps).toBe(60);
    expect(snap.displayedMs).toBe(2.4);
    expect(el.textContent).toBe('60 FPS \u00B7 2.4ms | SW');
    expect(assertRule14Consistency(snap.displayedFps, snap.displayedMs)).toBe(true);

    // Rejects contradictory or non-finite values
    expect(assertRule14Consistency(51, 354.6)).toBe(false);
    expect(assertRule14Consistency(65, 1.0)).toBe(false);
    expect(assertRule14Consistency(Number.NaN, 2.0)).toBe(false);

    guard.setPaused(true);
    expect(formatTelemetryPill(guard.getSnapshot())).toBe('0 FPS \u00B7 PAUSED | SW');
    guard.dispose();
  });
});
