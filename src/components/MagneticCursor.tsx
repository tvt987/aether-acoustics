import React, { useEffect, useRef, useState } from 'react';
import type { CopyBundle } from '../i18n/copy';

interface MagneticCursorProps {
  copy: CopyBundle['cursor'];
}

export const MagneticCursor: React.FC<MagneticCursorProps> = ({ copy }) => {
  const dotRef = useRef<HTMLDivElement | null>(null);
  const badgeRef = useRef<HTMLDivElement | null>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(hover: none), (pointer: coarse)').matches) return;

    let mouseX = -100;
    let mouseY = -100;
    let posX = -100;
    let posY = -100;
    let rafId = 0;

    const mapCursorLabel = (token: string | null): string | null => {
      switch (token) {
        case 'drag3d':
          return copy.drag3d;
        case 'explore':
          return copy.explore;
        case 'audition':
          return copy.audition;
        case 'quickview':
          return copy.quickView;
        case 'addtobag':
          return copy.addToBag;
        default:
          return null;
      }
    };

    const onMove = (e: PointerEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      setVisible(true);

      const target = e.target as HTMLElement | null;
      const cursorEl = target?.closest<HTMLElement>('[data-cursor]');
      const token = cursorEl?.getAttribute('data-cursor') ?? null;
      setLabel(mapCursorLabel(token));
    };

    const onScroll = () => {
      if (mouseX < 0 || mouseY < 0) return;
      const el = document.elementFromPoint(mouseX, mouseY) as HTMLElement | null;
      const cursorEl = el?.closest<HTMLElement>('[data-cursor]');
      setLabel(mapCursorLabel(cursorEl?.getAttribute('data-cursor') ?? null));
    };

    const onLeave = () => {
      setVisible(false);
      setLabel(null);
    };

    const tick = () => {
      posX += (mouseX - posX) * 0.2;
      posY += (mouseY - posY) * 0.2;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      }
      if (badgeRef.current) {
        badgeRef.current.style.transform = `translate3d(${posX}px, ${posY}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [copy]);

  return (
    <>
      <div
        ref={dotRef}
        aria-hidden="true"
        className={`aether-magnetic-cursor pointer-events-none fixed top-0 left-0 z-[100] h-2 w-2 rounded-full bg-[var(--accent-vermilion)] transition-opacity duration-200 ${
          visible && !label ? 'opacity-90' : 'opacity-0'
        }`}
      />
      <div
        ref={badgeRef}
        aria-hidden="true"
        className={`aether-magnetic-cursor pointer-events-none fixed top-0 left-0 z-[100] flex items-center justify-center rounded-full border transition-all duration-200 ${
          visible
            ? label
              ? 'h-9 min-w-[92px] border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)] px-3.5 text-[10px] font-semibold tracking-[0.16em] text-white opacity-100 shadow-lg'
              : 'h-7 w-7 border-[var(--border-strong)] bg-transparent opacity-60'
            : 'h-4 w-4 opacity-0'
        }`}
      >
        {label && <span className="font-mono-tech whitespace-nowrap">{label}</span>}
      </div>
    </>
  );
};
