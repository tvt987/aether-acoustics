import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ANATOMY_LAYERS, type FinishId, type StandId } from '../data/catalog';
import type { CopyBundle, Locale } from '../i18n/copy';
import type { StudioLightingMoodId } from '../types/studio';

const AetherStage3D = lazy(() => import('./AetherStage3D'));

gsap.registerPlugin(ScrollTrigger);

interface AcousticAnatomyProps {
  copy: CopyBundle['anatomy'];
  locale: Locale;
  theme: 'obsidian' | 'alabaster';
  finishId: FinishId;
  standId: StandId;
  engraving: string;
  lightingMood: StudioLightingMoodId;
  onDetentClick: (pitch?: number) => void;
}

export const AcousticAnatomy: React.FC<AcousticAnatomyProps> = ({
  copy,
  locale,
  theme,
  finishId,
  standId,
  engraving,
  lightingMood,
  onDetentClick
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [scrollExplode, setScrollExplode] = useState(0.22);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top 65%',
        end: 'bottom 55%',
        scrub: 0.4,
        onUpdate: (self) => {
          const p = Math.max(0, Math.min(1, self.progress));
          setScrollExplode(p);
          const nextIdx = Math.min(ANATOMY_LAYERS.length - 1, Math.floor(p * ANATOMY_LAYERS.length));
          setActiveIdx(nextIdx);
        }
      });
    }, el);

    return () => ctx.revert();
  }, []);

  const currentLayer = ANATOMY_LAYERS[activeIdx] ?? ANATOMY_LAYERS[0];
  const axialSeparationMm = Math.round(scrollExplode * 290);

  return (
    <section
      ref={sectionRef}
      id="anatomy"
      className="relative border-b border-hairline py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        {/* Section Header */}
        <div className="mb-14 max-w-3xl">
          <div className="mb-3 flex items-center gap-3">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-vermilion)]" />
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
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {copy.subtitle}
          </p>
        </div>

        {/* Sticky 3D Exploded Stage + 5 Engineering Layers */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* LEFT: 5 Sequential Engineering Chapters */}
          <div className="space-y-4 lg:col-span-5">
            {ANATOMY_LAYERS.map((layer, index) => {
              const isActive = index === activeIdx;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => {
                    onDetentClick(0.95 + index * 0.06);
                    setActiveIdx(index);
                    setScrollExplode(Math.min(1, (index + 1) / ANATOMY_LAYERS.length));
                  }}
                  className={`group block w-full rounded-2xl border p-6 text-left transition-all duration-300 ${
                    isActive
                      ? 'surface-elevated border-[var(--accent-vermilion)] shadow-lg'
                      : 'surface-card border-hairline opacity-75 hover:border-hairline-strong hover:opacity-100'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono-tech flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-semibold ${
                          isActive
                            ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] text-white'
                            : 'border-hairline-strong text-[var(--text-muted)]'
                        }`}
                      >
                        {layer.index}
                      </span>
                      <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--accent-brass)] uppercase">
                        {layer.elevationMm}
                      </span>
                    </div>
                    <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--text-muted)]">
                      {layer.tolerance}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-semibold tracking-[-0.01em]">
                    {locale === 'en' ? layer.titleEn : layer.titleVi}
                  </h3>
                  <div className="mt-1 text-xs font-medium text-[var(--text-muted)]">
                    {locale === 'en' ? layer.materialEn : layer.materialVi}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                    {locale === 'en' ? layer.descEn : layer.descVi}
                  </p>

                  <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3 font-mono-tech text-[10px] tracking-[0.16em] uppercase">
                    <span className="text-[var(--text-muted)]">SPEC TARGET</span>
                    <span className="font-semibold text-[var(--text-primary)]">{layer.metric}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* RIGHT: Sticky Synchronized Three.js Exploded CAD Stage */}
          <div className="lg:sticky lg:top-24 lg:col-span-7">
            <div className="surface-stage relative overflow-hidden rounded-2xl border border-hairline shadow-[var(--shadow-ambient)]">
              {/* Top Telemetry Strip */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-hairline bg-[var(--bg-glass)] px-5 py-3.5 backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                    {copy.activeAssembly}
                  </span>
                  <span className="font-mono-tech rounded-full bg-[var(--accent-vermilion)] px-2.5 py-0.5 text-[10px] font-bold text-white">
                    {currentLayer.index} / 05
                  </span>
                </div>

                <div className="flex items-center gap-5 font-mono-tech text-[10px] tracking-[0.16em]">
                  <div>
                    <span className="text-[var(--text-muted)]">{copy.explodedDepth}: </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {axialSeparationMm} MM
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">{copy.scrollProgress}: </span>
                    <span className="font-semibold text-[var(--accent-brass)]">
                      {Math.round(scrollExplode * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Real-Time Scroll-Synchronized 3D Exploded Viewport */}
              <div className="relative h-[440px] sm:h-[540px]">
                <Suspense
                  fallback={
                    <div className="flex h-full w-full items-center justify-center font-mono-tech text-[10px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                      LOADING EXPLODED ASSEMBLY
                    </div>
                  }
                >
                  <AetherStage3D
                    finishId={finishId}
                    standId={standId}
                    explodeFactor={scrollExplode}
                    cameraPreset={scrollExplode > 0.35 ? 'exploded' : 'hero'}
                    lightingMood={lightingMood}
                    engravingText={engraving}
                    theme={theme}
                    activeLayerIndex={activeIdx}
                    cursorHint="drag3d"
                  />
                </Suspense>

                {/* Vertical Elevation Axis Ruler HUD */}
                <div className="pointer-events-none absolute top-8 right-5 bottom-8 hidden flex-col items-end justify-between font-mono-tech text-[9px] tracking-[0.16em] text-[var(--text-muted)] sm:flex">
                  {ANATOMY_LAYERS.map((l, i) => (
                    <div
                      key={l.id}
                      className={`flex items-center gap-2 transition-colors ${
                        i === activeIdx ? 'font-bold text-[var(--accent-vermilion)]' : ''
                      }`}
                    >
                      <span>{l.elevationMm}</span>
                      <span
                        className={`h-px transition-all ${
                          i === activeIdx
                            ? 'w-7 bg-[var(--accent-vermilion)]'
                            : 'w-3 bg-[var(--border-strong)]'
                        }`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Manual Scrub Bar + Active Component Caption */}
              <div className="relative z-10 border-t border-hairline bg-[var(--bg-glass)] px-5 py-4 backdrop-blur-md">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-semibold">
                      {locale === 'en' ? currentLayer.titleEn : currentLayer.titleVi}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{copy.dragHint}</div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">0%</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(scrollExplode * 100)}
                      aria-label="Manual exploded assembly scrub"
                      onChange={(e) => {
                        const v = Number(e.target.value) / 100;
                        setScrollExplode(v);
                        setActiveIdx(
                          Math.min(ANATOMY_LAYERS.length - 1, Math.floor(v * ANATOMY_LAYERS.length))
                        );
                      }}
                      className="h-1 w-36 cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
                    />
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">100%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
