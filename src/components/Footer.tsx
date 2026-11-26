import React from 'react';
import type { CopyBundle } from '../i18n/copy';

interface FooterProps {
  copy: CopyBundle['footer'];
}

export const Footer: React.FC<FooterProps> = ({ copy }) => {
  return (
    <footer className="surface-secondary py-16 sm:py-20">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        <div className="grid grid-cols-1 gap-10 border-b border-hairline pb-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-hairline-strong">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-vermilion)]" />
              </span>
              <span className="font-display text-lg font-bold tracking-[0.24em]">
                AETHER ACOUSTICS
              </span>
            </div>
            <p className="font-editorial mt-5 max-w-lg text-2xl leading-snug italic text-[var(--text-secondary)]">
              {copy.manifesto}
            </p>
          </div>

          <div className="lg:col-span-3">
            <div className="font-mono-tech text-[10px] tracking-[0.22em] text-[var(--accent-brass)] uppercase">
              {copy.atelierTitle}
            </div>
            <ul className="mt-4 space-y-2.5 font-mono-tech text-xs text-[var(--text-secondary)]">
              {copy.atelierLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <div className="font-mono-tech text-[10px] tracking-[0.22em] text-[var(--accent-brass)] uppercase">
              {copy.craftTitle}
            </div>
            <ul className="mt-4 space-y-2.5 font-mono-tech text-xs text-[var(--text-secondary)]">
              {copy.craftLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 font-mono-tech text-[10px] tracking-[0.16em] text-[var(--text-muted)] uppercase sm:flex-row sm:items-center sm:justify-between">
          <span>{copy.rights}</span>
          <span>{copy.credits}</span>
        </div>
      </div>
    </footer>
  );
};
