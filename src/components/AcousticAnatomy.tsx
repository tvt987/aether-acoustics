import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ANATOMY_LAYERS, FINISH_OPTIONS, type FinishId } from '../data/catalog';
import type { CopyBundle, Locale } from '../i18n/copy';

interface AcousticAnatomyProps {
  copy: CopyBundle['anatomy'];
  locale: Locale;
  finishId: FinishId;
  onInspectCutaway3D?: () => void;
  onDetentClick: (pitch?: number) => void;
}

export const AcousticAnatomy: React.FC<AcousticAnatomyProps> = ({
  copy,
  locale,
  finishId,
  onInspectCutaway3D,
  onDetentClick
}) => {
  const [explodeRatio, setExplodeRatio] = useState(0.45);
  const [activeIdx, setActiveIdx] = useState(0);

  const currentLayer = ANATOMY_LAYERS[activeIdx] ?? ANATOMY_LAYERS[0];
  const axialSeparationMm = Math.round(explodeRatio * 290);
  const finishSpec = FINISH_OPTIONS[finishId];
  const spread = explodeRatio * 28;

  return (
    <section id="anatomy" className="relative border-b border-hairline py-16 sm:py-24">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-2 flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-vermilion)]" />
              <span className="font-mono-tech text-[11px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
                {copy.eyebrow}
              </span>
            </div>
            <h2 className="font-display text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
              <span>{copy.title} </span>
              <span className="font-editorial font-normal italic text-[var(--accent-brass)]">
                {copy.titleItalic}
              </span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              {copy.subtitle}
            </p>
          </div>

          {onInspectCutaway3D && (
            <button
              type="button"
              onClick={() => {
                onDetentClick(1.15);
                onInspectCutaway3D();
              }}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)]/12 px-4 py-2.5 font-mono-tech text-xs font-semibold tracking-wider text-[var(--accent-vermilion)] uppercase transition-colors hover:bg-[var(--accent-vermilion)] hover:text-white"
            >
              <span>
                {locale === 'vi'
                  ? 'Mở Mặt Cắt 3D Trực Tiếp'
                  : 'Inspect Live 3D Cutaway'}
              </span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: 5 Engineering Chapters */}
          <div className="space-y-3 lg:col-span-5">
            {ANATOMY_LAYERS.map((layer, index) => {
              const isActive = index === activeIdx;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => {
                    onDetentClick(0.95 + index * 0.06);
                    setActiveIdx(index);
                    setExplodeRatio(Math.min(1, (index + 1) / ANATOMY_LAYERS.length));
                  }}
                  className={`block w-full rounded-2xl border p-5 text-left transition-colors ${
                    isActive
                      ? 'surface-elevated border-[var(--accent-vermilion)]'
                      : 'surface-card border-hairline opacity-80 hover:border-hairline-strong hover:opacity-100'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`font-mono-tech flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold ${
                          isActive
                            ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] text-white'
                            : 'border-hairline-strong text-[var(--text-muted)]'
                        }`}
                      >
                        {layer.index}
                      </span>
                      <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[var(--accent-brass)] uppercase">
                        {layer.elevationMm}
                      </span>
                    </div>
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                      {layer.tolerance}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-semibold">
                    {locale === 'en' ? layer.titleEn : layer.titleVi}
                  </h3>
                  <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {locale === 'en' ? layer.materialEn : layer.materialVi}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {locale === 'en' ? layer.descEn : layer.descVi}
                  </p>

                  <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2.5 font-mono-tech text-[10px] tracking-[0.14em] uppercase">
                    <span className="text-[var(--text-muted)]">
                      {locale === 'vi' ? 'CHỈ TIÊU KỸ THUẬT' : 'SPEC TARGET'}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">{layer.metric}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Interactive 2D Vector Axial Cross-Section Blueprint (0 duplicate WebGL canvases!) */}
          <div className="lg:sticky lg:top-16 lg:col-span-7">
            <div className="surface-card overflow-hidden rounded-2xl border border-hairline">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline bg-[var(--bg-secondary)] px-5 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase">
                    {copy.activeAssembly}
                  </span>
                  <span className="font-mono-tech rounded-full bg-[var(--accent-vermilion)] px-2.5 py-0.5 text-[10px] font-bold text-white">
                    {currentLayer.index} / 05
                  </span>
                </div>

                <div className="font-mono-tech text-[10px] tracking-[0.14em]">
                  <span className="text-[var(--text-muted)]">{copy.explodedDepth}: </span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {axialSeparationMm} MM
                  </span>
                </div>
              </div>

              <div className="relative flex h-[440px] items-center justify-center bg-[#0c0d11] p-6">
                <svg
                  viewBox="0 0 640 420"
                  className="h-full w-full max-w-[580px]"
                  role="img"
                  aria-label={
                    locale === 'vi'
                      ? 'Bản vẽ kỹ thuật phân rã 5 lớp loa Aether One'
                      : 'Aether One 5-layer axial cross-section engineering blueprint'
                  }
                >
                  {/* Precision CAD Datum Grid */}
                  <defs>
                    <pattern id="anatomy-cad-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(148,163,184,0.09)" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="640" height="420" fill="url(#anatomy-cad-grid)" rx="12" />
                  <line x1="320" y1="24" x2="320" y2="396" stroke="#e04e2b" strokeOpacity="0.4" strokeDasharray="4 4" />

                  {/* Layer 01: Diffraction-Free Crown & AMT Waveguide */}
                  <g transform={`translate(0, ${-spread * 1.4})`}>
                    <rect
                      x="225"
                      y="56"
                      width="190"
                      height="34"
                      rx="10"
                      fill={activeIdx === 0 ? finishSpec.svg.accent : '#1e2430'}
                      stroke="#cbd5e1"
                      strokeWidth={activeIdx === 0 ? '2' : '1'}
                    />
                    <text x="435" y="77" fill="#cbd5e1" fontSize="11" fontFamily="monospace">
                      01 · AMT WAVEGUIDE CROWN
                    </text>
                  </g>

                  {/* Layer 02: Grade-5 Titanium Billet Monocoque Shell */}
                  <g transform={`translate(0, ${-spread * 0.6})`}>
                    <rect
                      x="208"
                      y="106"
                      width="224"
                      height="76"
                      rx="14"
                      fill={finishSpec.svg.bodyMid}
                      fillOpacity="0.88"
                      stroke={activeIdx === 1 ? '#e04e2b' : '#94a3b8'}
                      strokeWidth={activeIdx === 1 ? '2.4' : '1.2'}
                    />
                    <circle cx="320" cy="144" r="24" fill="none" stroke="#e04e2b" strokeWidth="2" />
                    <circle cx="320" cy="144" r="9" fill="#d97836" />
                    <text x="448" y="148" fill="#cbd5e1" fontSize="11" fontFamily="monospace">
                      02 · GRADE-5 Ti ENCLOSURE
                    </text>
                  </g>

                  {/* Layer 03: N52 Neodymium Radial Motor & 6N OFC Helical Voice-Coil */}
                  <g>
                    <rect
                      x="228"
                      y="196"
                      width="184"
                      height="64"
                      rx="10"
                      fill="#171b24"
                      stroke={activeIdx === 2 ? '#e04e2b' : '#d97836'}
                      strokeWidth={activeIdx === 2 ? '2.4' : '1.4'}
                    />
                    <path
                      d="M 252 228 Q 272 206 292 228 T 332 228 T 372 228 T 392 228"
                      fill="none"
                      stroke="#d97836"
                      strokeWidth="3"
                    />
                    <text x="435" y="232" fill="#cbd5e1" fontSize="11" fontFamily="monospace">
                      03 · N52 MOTOR &amp; OFC COIL
                    </text>
                  </g>

                  {/* Layer 04: 640W Tri-Amped GaN Class-D & DSP Core */}
                  <g transform={`translate(0, ${spread * 0.7})`}>
                    <rect
                      x="236"
                      y="274"
                      width="168"
                      height="48"
                      rx="8"
                      fill="#12161f"
                      stroke={activeIdx === 3 ? '#10b981' : '#64748b'}
                      strokeWidth={activeIdx === 3 ? '2.4' : '1.2'}
                    />
                    <line x1="256" y1="298" x2="384" y2="298" stroke="#10b981" strokeWidth="2" strokeDasharray="6 4" />
                    <text x="425" y="302" fill="#cbd5e1" fontSize="11" fontFamily="monospace">
                      04 · 640W GaN DSP CORE
                    </text>
                  </g>

                  {/* Layer 05: Milled Acoustic Floor Isolation Plinth */}
                  <g transform={`translate(0, ${spread * 1.45})`}>
                    <polygon
                      points="196,358 444,358 424,336 216,336"
                      fill="#1e222b"
                      stroke={activeIdx === 4 ? '#c8a97e' : '#94a3b8'}
                      strokeWidth={activeIdx === 4 ? '2.4' : '1.2'}
                    />
                    <text x="456" y="352" fill="#cbd5e1" fontSize="11" fontFamily="monospace">
                      05 · ISOLATION PLINTH
                    </text>
                  </g>
                </svg>
              </div>

              <div className="border-t border-hairline bg-[var(--bg-secondary)] px-5 py-3.5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-semibold">
                      {locale === 'en' ? currentLayer.titleEn : currentLayer.titleVi}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {locale === 'vi'
                        ? 'Kéo thanh trượt để tách trục cơ khí 5 tầng'
                        : 'Scrub axial separation across all 5 CNC assemblies'}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">0%</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(explodeRatio * 100)}
                      aria-label={
                        locale === 'vi'
                          ? 'Thanh trượt tách lớp mặt cắt cơ khí'
                          : 'Manual exploded assembly scrub'
                      }
                      onChange={(e) => {
                        const v = Number(e.target.value) / 100;
                        setExplodeRatio(v);
                        setActiveIdx(
                          Math.min(ANATOMY_LAYERS.length - 1, Math.floor(v * ANATOMY_LAYERS.length))
                        );
                      }}
                      className="h-1.5 w-36 cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent-vermilion)]"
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
