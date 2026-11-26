import React, { useId } from 'react';
import { FINISH_OPTIONS, type FinishId } from '../data/catalog';

interface ProductArtworkProps {
  productId: string;
  finishId: FinishId;
  className?: string;
}

/**
 * Museum-grade procedural industrial design SVG studio renders for all 6 hardware SKUs.
 * Dynamically adapts surface gradients, metallic specular rim lighting, and accent highlights
 * instantaneously when users switch finishes.
 */
export const ProductArtwork: React.FC<ProductArtworkProps> = ({
  productId,
  finishId,
  className = 'w-full h-full'
}) => {
  const uid = useId().replace(/:/g, '');
  const pal = FINISH_OPTIONS[finishId].svg;

  const bodyGrad = `body-${uid}`;
  const vertGrad = `vert-${uid}`;
  const shadowGrad = `shad-${uid}`;
  const glowGrad = `glow-${uid}`;

  return (
    <svg
      viewBox="0 0 360 300"
      className={className}
      role="img"
      aria-label={`${productId} in ${finishId} finish`}
    >
      <defs>
        <linearGradient id={bodyGrad} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={pal.bodyDark} />
          <stop offset="26%" stopColor={pal.bodyLight} />
          <stop offset="56%" stopColor={pal.bodyMid} />
          <stop offset="84%" stopColor={pal.bodyDark} />
          <stop offset="100%" stopColor={pal.bodyMid} />
        </linearGradient>

        <linearGradient id={vertGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={pal.bodyLight} />
          <stop offset="48%" stopColor={pal.bodyMid} />
          <stop offset="100%" stopColor={pal.bodyDark} />
        </linearGradient>

        <radialGradient id={shadowGrad} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(0,0,0,0.42)" />
          <stop offset="65%" stopColor="rgba(0,0,0,0.12)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>

        <radialGradient id={glowGrad} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={pal.accent} stopOpacity="0.42" />
          <stop offset="100%" stopColor={pal.accent} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Subtle architectural plinth reflection */}
      <ellipse cx="180" cy="256" rx="112" ry="20" fill={`url(#${shadowGrad})`} />

      {productId === 'aether-one' && (
        <g>
          {/* Floating crown */}
          <rect x="148" y="34" width="64" height="14" rx="4" fill={`url(#${bodyGrad})`} />
          <line x1="158" y1="36" x2="202" y2="36" stroke={pal.rim} strokeOpacity="0.55" strokeWidth="1" />
          {/* Top chamfered bezel */}
          <rect x="118" y="48" width="124" height="22" rx="8" fill={`url(#${bodyGrad})`} />
          {/* Vermilion precision ring */}
          <rect x="118" y="69" width="124" height="3" fill={pal.accent} />
          {/* Acoustic perforated grille section */}
          <rect x="118" y="72" width="124" height="86" fill={pal.bodyDark} />
          {Array.from({ length: 7 }).map((_, r) =>
            Array.from({ length: 12 }).map((__, c) => (
              <circle
                key={`${r}-${c}`}
                cx={128 + c * 9.5}
                cy={82 + r * 11}
                r="1.45"
                fill={pal.detail}
                fillOpacity="0.45"
              />
            ))
          )}
          {/* Suspended inner acoustic tweeter glow */}
          <circle cx="180" cy="115" r="24" fill={`url(#${glowGrad})`} />
          <circle cx="180" cy="115" r="14" fill="none" stroke={pal.accent} strokeWidth="1.6" />
          <circle cx="180" cy="115" r="5" fill={pal.rim} fillOpacity="0.85" />
          {/* Lower milled aluminum body */}
          <rect x="118" y="158" width="124" height="80" rx="8" fill={`url(#${bodyGrad})`} />
          <line x1="118" y1="160" x2="242" y2="160" stroke={pal.rim} strokeOpacity="0.4" strokeWidth="1" />
          {/* Base isolator */}
          <rect x="128" y="238" width="104" height="11" rx="4" fill={pal.bodyDark} />
          <line x1="138" y1="248" x2="222" y2="248" stroke={pal.accent} strokeOpacity="0.7" strokeWidth="1.5" />
        </g>
      )}

      {productId === 'aether-arc' && (
        <g>
          {/* Machined steel headband arc */}
          <path
            d="M 94 148 C 94 52, 266 52, 266 148"
            fill="none"
            stroke={`url(#${bodyGrad})`}
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M 102 146 C 102 64, 258 64, 258 146"
            fill="none"
            stroke={pal.bodyDark}
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Left & Right CNC Yokes */}
          <rect x="86" y="138" width="12" height="36" rx="5" fill={`url(#${vertGrad})`} />
          <rect x="262" y="138" width="12" height="36" rx="5" fill={`url(#${vertGrad})`} />
          {/* Left earcup */}
          <rect x="74" y="158" width="44" height="82" rx="22" fill={`url(#${bodyGrad})`} />
          <rect x="110" y="164" width="16" height="70" rx="8" fill={pal.bodyDark} />
          <circle cx="93" cy="199" r="15" fill={pal.bodyDark} stroke={pal.rim} strokeOpacity="0.4" />
          <circle cx="93" cy="199" r="7" fill="none" stroke={pal.accent} strokeWidth="1.8" />
          {/* Right earcup */}
          <rect x="242" y="158" width="44" height="82" rx="22" fill={`url(#${bodyGrad})`} />
          <rect x="234" y="164" width="16" height="70" rx="8" fill={pal.bodyDark} />
          <circle cx="267" cy="199" r="15" fill={pal.bodyDark} stroke={pal.rim} strokeOpacity="0.4" />
          <circle cx="267" cy="199" r="7" fill="none" stroke={pal.accent} strokeWidth="1.8" />
          {/* Precision horizontal guide ticks */}
          <line x1="158" y1="68" x2="202" y2="68" stroke={pal.accent} strokeWidth="2" />
        </g>
      )}

      {productId === 'aether-dac-01' && (
        <g>
          {/* Solid billet desktop chassis */}
          <rect x="52" y="124" width="256" height="96" rx="10" fill={`url(#${bodyGrad})`} />
          <rect x="56" y="128" width="248" height="88" rx="7" fill="none" stroke={pal.rim} strokeOpacity="0.25" />
          {/* Recessed OLED display window */}
          <rect x="74" y="148" width="114" height="48" rx="5" fill="#0d0e11" stroke={pal.detail} strokeOpacity="0.3" />
          {/* Amber/vermilion precision matrix readout */}
          <text
            x="88"
            y="168"
            fill={pal.accent}
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            letterSpacing="1.5"
          >
            PCM 768kHz
          </text>
          <text
            x="88"
            y="186"
            fill="#f4f2ed"
            fontSize="13"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="600"
          >
            -12.5 dB
          </text>
          {/* Balanced Pentaconn & XLR jacks */}
          <circle cx="206" cy="172" r="8" fill="#0d0e11" stroke={pal.rim} strokeWidth="1.8" />
          <circle cx="206" cy="172" r="3.5" fill={pal.accent} />
          {/* Weighted brass stepped attenuator knob */}
          <circle cx="256" cy="172" r="28" fill={pal.bodyDark} />
          <circle cx="256" cy="172" r="23" fill={`url(#${vertGrad})`} stroke={pal.rim} strokeOpacity="0.45" />
          <line x1="256" y1="154" x2="256" y2="164" stroke={pal.accent} strokeWidth="2.6" strokeLinecap="round" />
          {/* Isolation feet */}
          <rect x="74" y="220" width="28" height="9" rx="3" fill={pal.bodyDark} />
          <rect x="258" y="220" width="28" height="9" rx="3" fill={pal.bodyDark} />
        </g>
      )}

      {productId === 'aether-field' && (
        <g>
          {/* Teenage-Engineering-inspired ultra-thin CNC unibody synth/recorder */}
          <rect x="44" y="102" width="272" height="124" rx="12" fill={`url(#${bodyGrad})`} />
          <rect x="50" y="108" width="260" height="112" rx="8" fill="none" stroke={pal.rim} strokeOpacity="0.32" />
          {/* Micro speaker grille matrix left */}
          {Array.from({ length: 5 }).map((_, r) =>
            Array.from({ length: 5 }).map((__, c) => (
              <circle
                key={`${r}-${c}`}
                cx={66 + c * 7.5}
                cy={124 + r * 7.5}
                r="1.7"
                fill={pal.bodyDark}
              />
            ))
          )}
          {/* Crisp graphic OLED screen */}
          <rect x="114" y="118" width="76" height="40" rx="4" fill="#0c0d10" />
          <path
            d="M 122 142 Q 134 124, 148 138 T 174 134 T 184 140"
            fill="none"
            stroke={pal.accent}
            strokeWidth="2"
          />
          <circle cx="179" cy="126" r="2.2" fill="#f4f2ed" />
          {/* 4 Color-coded hall-effect encoders */}
          {[
            { cx: 212, col: '#e04e2b' },
            { cx: 238, col: '#c8a97e' },
            { cx: 264, col: '#5a8dee' },
            { cx: 290, col: '#e6e4de' }
          ].map((enc) => (
            <g key={enc.cx}>
              <circle cx={enc.cx} cy="138" r="10" fill={pal.bodyDark} />
              <circle cx={enc.cx} cy="138" r="7.2" fill={enc.col} />
              <line x1={enc.cx} y1="131" x2={enc.cx} y2="136" stroke="#0c0d10" strokeWidth="1.6" />
            </g>
          ))}
          {/* Precision scissor-switch keybed */}
          {Array.from({ length: 12 }).map((_, idx) => (
            <rect
              key={idx}
              x={62 + idx * 19.6}
              y={174}
              width="16"
              height="34"
              rx="3"
              fill={idx % 3 === 1 ? pal.bodyDark : '#f4f2ed'}
              fillOpacity={idx % 3 === 1 ? 0.85 : 0.92}
              stroke={pal.bodyDark}
              strokeOpacity="0.25"
            />
          ))}
        </g>
      )}

      {productId === 'aether-sub-x' && (
        <g>
          {/* Architectural monolith cube with radiused chamfers */}
          <rect x="92" y="64" width="176" height="176" rx="22" fill={`url(#${bodyGrad})`} />
          <rect x="98" y="70" width="164" height="164" rx="18" fill="none" stroke={pal.rim} strokeOpacity="0.3" />
          {/* Force-canceling 220mm carbon woofer surround */}
          <circle cx="180" cy="152" r="64" fill={pal.bodyDark} />
          <circle cx="180" cy="152" r="56" fill="none" stroke={pal.detail} strokeWidth="6" strokeOpacity="0.55" />
          <circle cx="180" cy="152" r="44" fill="#131419" />
          <circle cx="180" cy="152" r="24" fill={`url(#${vertGrad})`} />
          <circle cx="180" cy="152" r="26" fill="none" stroke={pal.accent} strokeWidth="2" />
          {/* Corner micro bolts */}
          {[
            [114, 86],
            [246, 86],
            [114, 218],
            [246, 218]
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill={pal.bodyDark} />
          ))}
          {/* Isolation rail */}
          <rect x="112" y="240" width="136" height="9" rx="4" fill={pal.bodyDark} />
        </g>
      )}

      {productId === 'aether-stand' && (
        <g>
          {/* Top magnetic cradle plate */}
          <ellipse cx="180" cy="70" rx="64" ry="12" fill={`url(#${bodyGrad})`} stroke={pal.rim} strokeOpacity="0.45" />
          <ellipse cx="180" cy="70" rx="42" ry="7" fill="none" stroke={pal.accent} strokeWidth="2" />
          {/* Milled billet column */}
          <rect x="167" y="76" width="26" height="156" rx="4" fill={`url(#${bodyGrad})`} />
          {/* Flush vertical cable channel */}
          <rect x="178" y="86" width="4" height="136" rx="2" fill={pal.bodyDark} />
          {/* Weighted floor base */}
          <ellipse cx="180" cy="236" rx="86" ry="15" fill={pal.bodyDark} />
          <ellipse cx="180" cy="232" rx="84" ry="13" fill={`url(#${bodyGrad})`} stroke={pal.rim} strokeOpacity="0.4" />
        </g>
      )}
    </svg>
  );
};
