import React from 'react';

interface CraftMarqueeProps {
  items: string[];
}

export const CraftMarquee: React.FC<CraftMarqueeProps> = ({ items }) => {
  const repeated = [...items, ...items];
  return (
    <div
      className="surface-secondary overflow-hidden border-b border-hairline py-4 select-none"
      aria-label="Acoustic engineering specifications"
    >
      <div className="animate-aether-marquee flex items-center gap-10">
        {repeated.map((phrase, idx) => (
          <div key={`${phrase}-${idx}`} className="flex items-center gap-10">
            <span className="font-mono-tech text-[11px] tracking-[0.26em] text-[var(--text-secondary)] uppercase whitespace-nowrap">
              {phrase}
            </span>
            <span className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[var(--accent-vermilion)]" />
          </div>
        ))}
      </div>
    </div>
  );
};
