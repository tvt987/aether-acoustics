import React, { useEffect, useRef, useState } from 'react';
import { Activity, Pause, Play, Radio, SlidersHorizontal, Volume2 } from 'lucide-react';
import type { CopyBundle } from '../i18n/copy';
import { AetherAudioEngine, type DspProfileId } from '../engines/audioEngine';

interface SpatialAuditionLabProps {
  copy: CopyBundle['audition'];
  theme: 'obsidian' | 'alabaster';
  onDetentClick: (pitch?: number) => void;
}

export const SpatialAuditionLab: React.FC<SpatialAuditionLabProps> = ({
  copy,
  theme,
  onDetentClick
}) => {
  const engineRef = useRef<AetherAudioEngine | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [profile, setProfile] = useState<DspProfileId>('flat');
  const [volume, setVolume] = useState(0.72);
  const [energyDb, setEnergyDb] = useState(-48);
  const [sampleRate, setSampleRate] = useState(48000);

  const profileRef = useRef<DspProfileId>(profile);
  const themeRef = useRef(theme);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const engine = new AetherAudioEngine();
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // 60fps Canvas Acoustic Harmonic Field + Real-Time Spectrum Curve
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const freqData = new Uint8Array(128);
    const waveData = new Uint8Array(128);
    let rafId = 0;
    let t = 0;
    let lastUiTick = 0;

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      if (!isVisible) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(240, Math.floor(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      t += 0.018;
      const telemetry = engineRef.current?.getTelemetry(freqData, waveData) ?? {
        active: false,
        energy: 0
      };

      if (now - lastUiTick > 140) {
        lastUiTick = now;
        const db = telemetry.active
          ? Math.round(-46 + telemetry.energy * 44)
          : -54;
        setEnergyDb(db);
      }

      const isLight = themeRef.current === 'alabaster';
      const activeProfile = profileRef.current;
      const cx = width * 0.5;
      const cy = height * 0.44;
      const baseRadius = Math.min(width, height) * 0.25;

      // Subtle architectural polar grid
      ctx.strokeStyle = isLight ? 'rgba(18,19,22,0.08)' : 'rgba(244,242,237,0.07)';
      ctx.lineWidth = 1;
      for (let ring = 1; ring <= 4; ring++) {
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius * (0.45 + ring * 0.28), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Crosshair axes
      ctx.beginPath();
      ctx.moveTo(cx - baseRadius * 1.65, cy);
      ctx.lineTo(cx + baseRadius * 1.65, cy);
      ctx.moveTo(cx, cy - baseRadius * 1.45);
      ctx.lineTo(cx, cy + baseRadius * 1.45);
      ctx.stroke();

      // Dynamic golden / vermilion circular harmonic field (3 concentric ribbons)
      const ribbonConfigs = [
        {
          radiusScale: 0.88,
          amp: telemetry.active ? 26 : 6,
          color: '#c8a97e',
          alpha: 0.88,
          speed: 1.0
        },
        {
          radiusScale: 1.04,
          amp: telemetry.active ? 34 : 9,
          color: '#e04e2b',
          alpha: 0.92,
          speed: -0.75
        },
        {
          radiusScale: 1.2,
          amp: telemetry.active ? 20 : 5,
          color: isLight ? '#2a2d36' : '#f4f2ed',
          alpha: isLight ? 0.35 : 0.28,
          speed: 0.45
        }
      ];

      const points = 96;
      for (const rib of ribbonConfigs) {
        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const ratio = i / points;
          const angle = ratio * Math.PI * 2;
          const bin = Math.floor((ratio * 64) % 64);
          const fftVal = telemetry.active ? freqData[bin] / 255 : 0;
          const waveVal = telemetry.active ? (waveData[bin] - 128) / 128 : 0;

          const profileMod =
            activeProfile === 'spatial'
              ? Math.sin(angle * 5 + t * 2.2) * 0.45
              : activeProfile === 'warm'
                ? Math.cos(angle * 3 - t * 1.4) * 0.35
                : Math.sin(angle * 4 + t * 1.6) * 0.2;

          const r =
            baseRadius * rib.radiusScale +
            (fftVal * 0.72 + Math.abs(waveVal) * 0.35) * rib.amp +
            Math.sin(angle * 6 + t * rib.speed) * (telemetry.active ? 7 : 3.5) +
            profileMod * (telemetry.active ? 14 : 4);

          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = rib.color;
        ctx.globalAlpha = rib.alpha;
        ctx.lineWidth = rib.color === '#e04e2b' ? 2.1 : 1.4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Center acoustic lens pulse dot
      const pulseR = 6 + (telemetry.active ? telemetry.energy * 16 : Math.sin(t * 2) * 1.5);
      const radGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, pulseR * 3.4);
      radGrad.addColorStop(0, 'rgba(224,78,43,0.68)');
      radGrad.addColorStop(1, 'rgba(224,78,43,0)');
      ctx.fillStyle = radGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR * 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e04e2b';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      // Bottom Precision Frequency Spectrum Curve (20Hz - 20kHz)
      const specLeft = 28;
      const specRight = width - 28;
      const specWidth = specRight - specLeft;
      const specBaseY = height - 28;
      const specMaxH = 62;

      ctx.beginPath();
      const bars = 48;
      for (let i = 0; i <= bars; i++) {
        const u = i / bars;
        const x = specLeft + u * specWidth;
        const fftSample = telemetry.active ? freqData[Math.floor(u * 78)] / 255 : 0;

        // Profile response curve shaping preview
        const eqTilt =
          activeProfile === 'warm'
            ? (1 - u) * 0.36 - u * 0.16
            : activeProfile === 'spatial'
              ? Math.sin(u * Math.PI) * 0.16 + u * 0.24
              : 0.08;

        const idleWave = 0.08 + Math.sin(u * Math.PI * 3 + t * 1.4) * 0.04;
        const amp = Math.max(0.03, Math.min(1, telemetry.active ? fftSample * 0.85 + eqTilt * 0.4 : idleWave + eqTilt * 0.28));
        const y = specBaseY - amp * specMaxH;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      const specGrad = ctx.createLinearGradient(specLeft, specBaseY - specMaxH, specRight, specBaseY);
      specGrad.addColorStop(0, '#c8a97e');
      specGrad.addColorStop(0.5, '#e04e2b');
      specGrad.addColorStop(1, '#c8a97e');
      ctx.strokeStyle = specGrad;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle area fill under curve
      ctx.lineTo(specRight, specBaseY);
      ctx.lineTo(specLeft, specBaseY);
      ctx.closePath();
      const fillGrad = ctx.createLinearGradient(0, specBaseY - specMaxH, 0, specBaseY);
      fillGrad.addColorStop(0, 'rgba(224,78,43,0.22)');
      fillGrad.addColorStop(1, 'rgba(224,78,43,0)');
      ctx.fillStyle = fillGrad;
      ctx.fill();

      // Frequency labels along baseline
      ctx.fillStyle = isLight ? 'rgba(18,19,22,0.5)' : 'rgba(244,242,237,0.42)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ['20Hz', '120Hz', '1kHz', '8kHz', '20kHz'].forEach((lbl, idx, arr) => {
        const lx = specLeft + (idx / (arr.length - 1)) * specWidth;
        ctx.textAlign = idx === 0 ? 'left' : idx === arr.length - 1 ? 'right' : 'center';
        ctx.fillText(lbl, lx, height - 10);
      });

      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
    };
  }, []);

  const handleTogglePlay = async () => {
    onDetentClick(isPlaying ? 0.9 : 1.2);
    const engine = engineRef.current;
    if (!engine) return;
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
    } else {
      engine.setProfile(profile);
      engine.setVolume(volume);
      const started = await engine.start();
      setSampleRate(engine.getSampleRate());
      setIsPlaying(started);
    }
  };

  const handleProfileChange = (next: DspProfileId) => {
    onDetentClick(next === 'flat' ? 1.0 : next === 'warm' ? 0.92 : 1.15);
    setProfile(next);
    engineRef.current?.setProfile(next);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    engineRef.current?.setVolume(val);
  };

  const profileOrder: DspProfileId[] = ['flat', 'warm', 'spatial'];

  return (
    <section id="audition" className="relative border-b border-hairline py-20 sm:py-28">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        <div className="mb-12 grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-3 flex items-center gap-3">
              <span
                className={`h-2 w-2 rounded-full ${
                  isPlaying ? 'animate-pulse bg-[var(--accent-vermilion)]' : 'bg-[var(--accent-brass)]'
                }`}
              />
              <span className="font-mono-tech text-[11px] tracking-[0.22em] text-[var(--text-muted)] uppercase">
                {copy.eyebrow}
              </span>
            </div>
            <h2 className="font-display text-3xl leading-[1.04] font-bold tracking-[-0.025em] sm:text-5xl">
              <span>{copy.title} </span>
              <span className="font-editorial font-normal italic text-[var(--accent-brass)]">
                {copy.titleItalic}
              </span>
            </h2>
          </div>

          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base lg:col-span-5">
            {copy.subtitle}
          </p>
        </div>

        {/* Audition Lab Workbench */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Live 60fps Harmonic Field & Spectrum Canvas */}
          <div className="surface-stage relative flex flex-col justify-between overflow-hidden rounded-2xl border border-hairline shadow-[var(--shadow-ambient)] lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-[var(--bg-glass)] px-5 py-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2.5 font-mono-tech text-[10px] tracking-[0.18em] uppercase">
                <Radio
                  className={`h-3.5 w-3.5 ${
                    isPlaying ? 'text-[var(--accent-vermilion)]' : 'text-[var(--text-muted)]'
                  }`}
                />
                <span className={isPlaying ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}>
                  {isPlaying ? copy.statusActive : copy.statusIdle}
                </span>
              </div>
              <span className="font-mono-tech rounded-full border border-hairline px-2.5 py-0.5 text-[10px] text-[var(--accent-brass)]">
                {copy.profiles[profile].eqTag}
              </span>
            </div>

            <div className="relative h-[340px] w-full sm:h-[410px]" data-cursor="audition">
              <canvas ref={canvasRef} className="h-full w-full" />
            </div>

            {/* Bottom Master Transport Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline bg-[var(--bg-glass)] px-5 py-4 backdrop-blur-md">
              <button
                type="button"
                id="audition-play-btn"
                onClick={handleTogglePlay}
                data-cursor="audition"
                className={`inline-flex items-center gap-2.5 rounded-full px-6 py-3 text-xs font-semibold tracking-[0.16em] uppercase transition-all ${
                  isPlaying
                    ? 'bg-[var(--accent-vermilion)] text-white shadow-lg'
                    : 'bg-[var(--surface-inverse)] text-[var(--text-inverse)] hover:opacity-95'
                }`}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isPlaying ? copy.pauseBtn : copy.playBtn}</span>
              </button>

              <div className="flex items-center gap-3">
                <Volume2 className="h-4 w-4 text-[var(--text-muted)]" />
                <span className="font-mono-tech hidden text-[10px] tracking-[0.16em] text-[var(--text-muted)] uppercase sm:inline">
                  {copy.volumeLabel}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  aria-label={copy.volumeLabel}
                  onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                  className="h-1 w-28 cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
                />
                <span className="font-mono-tech w-9 text-right text-[11px] text-[var(--text-secondary)]">
                  {Math.round(volume * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT: 3 Real-Time DSP Voicing Profile Selectors + Live Telemetry */}
          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            <div className="surface-card rounded-2xl border border-hairline p-6">
              <div className="mb-5 flex items-center justify-between border-b border-hairline pb-3.5">
                <span className="font-mono-tech text-[11px] font-medium tracking-[0.18em] text-[var(--text-muted)] uppercase">
                  {copy.profileTitle}
                </span>
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-brass)]" />
              </div>

              <div className="space-y-3">
                {profileOrder.map((pid) => {
                  const p = copy.profiles[pid];
                  const active = pid === profile;
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-dsp-profile={pid}
                      onClick={() => handleProfileChange(pid)}
                      data-cursor="audition"
                      className={`block w-full rounded-xl border p-4 text-left transition-all ${
                        active
                          ? 'border-[var(--accent-vermilion)] bg-[var(--bg-elevated)] shadow-sm'
                          : 'border-hairline hover:border-hairline-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`font-mono-tech text-xs font-semibold ${
                              active ? 'text-[var(--accent-vermilion)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {p.code}.
                          </span>
                          <span className="font-display text-sm font-semibold">{p.name}</span>
                        </div>
                        <span
                          className={`h-2 w-2 rounded-full transition-colors ${
                            active ? 'bg-[var(--accent-vermilion)]' : 'bg-[var(--border-strong)]'
                          }`}
                        />
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {p.desc}
                      </p>
                      <div className="mt-2.5 font-mono-tech text-[10px] tracking-[0.16em] text-[var(--accent-brass)] uppercase">
                        {p.eqTag}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Precision Live Telemetry Strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="surface-card rounded-xl border border-hairline p-4">
                <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                  {copy.telemetry.sampleRate}
                </div>
                <div className="font-mono-tech mt-1.5 text-sm font-semibold">
                  {(sampleRate / 1000).toFixed(1)} kHz
                </div>
              </div>
              <div className="surface-card rounded-xl border border-hairline p-4">
                <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                  {copy.telemetry.peakDb}
                </div>
                <div className="font-mono-tech mt-1.5 flex items-center gap-1.5 text-sm font-semibold">
                  <Activity className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                  <span>{energyDb} dBFS</span>
                </div>
              </div>
              <div className="surface-card rounded-xl border border-hairline p-4">
                <div className="font-mono-tech text-[9px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                  {copy.telemetry.dspEngine}
                </div>
                <div className="font-mono-tech mt-1.5 text-sm font-semibold text-[var(--accent-brass)] uppercase">
                  {profile}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
