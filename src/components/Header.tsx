import React from 'react';
import { Moon, ShoppingBag, Sun, Volume2, VolumeX } from 'lucide-react';
import type { CopyBundle, Locale } from '../i18n/copy';

interface HeaderProps {
  copy: CopyBundle['nav'];
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  theme: 'obsidian' | 'alabaster';
  onThemeToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
  soundEnabled: boolean;
  onSoundToggle: () => void;
  bagCount: number;
  bagPulseKey: number;
  onOpenBag: () => void;
  scrollProgress: number;
  onNavClick: (sectionId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  copy,
  locale,
  onLocaleChange,
  theme,
  onThemeToggle,
  soundEnabled,
  onSoundToggle,
  bagCount,
  bagPulseKey,
  onOpenBag,
  scrollProgress,
  onNavClick
}) => {
  return (
    <header
      className="fixed top-0 right-0 left-0 z-50 border-b border-hairline backdrop-blur-xl transition-colors duration-300"
      style={{ backgroundColor: 'var(--bg-glass)' }}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-8">
        {/* Monolith Brand Mark */}
        <button
          type="button"
          onClick={() => onNavClick('studio')}
          className="group flex items-center gap-3 text-left focus:outline-none"
          data-cursor="explore"
        >
          <span className="relative flex h-8 w-8 items-center justify-center rounded-full border border-hairline-strong transition-transform duration-300 group-hover:scale-105">
            <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
              <circle
                cx="16"
                cy="16"
                r="11"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <circle
                cx="16"
                cy="16"
                r="5.5"
                fill="none"
                stroke="var(--accent-vermilion)"
                strokeWidth="1.7"
              />
              <circle cx="16" cy="16" r="1.8" fill="var(--accent-vermilion)" />
            </svg>
          </span>
          <div className="flex flex-col leading-none">
            <span className="font-display text-sm font-bold tracking-[0.22em]">AETHER</span>
            <span className="font-mono-tech mt-0.5 text-[9px] tracking-[0.26em] text-[var(--text-muted)]">
              ACOUSTICS
            </span>
          </div>
        </button>

        {/* Architectural Section Links */}
        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {[
            { id: 'studio', label: copy.studio, idx: '01' },
            { id: 'anatomy', label: copy.anatomy, idx: '02' },
            { id: 'audition', label: copy.audition, idx: '03' },
            { id: 'collection', label: copy.collection, idx: '04' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavClick(item.id)}
              className="group flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-[var(--text-secondary)] uppercase transition-colors hover:text-[var(--text-primary)]"
              data-cursor="explore"
            >
              <span className="font-mono-tech text-[10px] text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-vermilion)]">
                {item.idx}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Utility Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Bilingual EN / VI Switch */}
          <div
            className="flex items-center rounded-full border border-hairline p-0.5 text-[10px] font-semibold tracking-[0.14em]"
            role="group"
            aria-label="Language switch"
          >
            <button
              type="button"
              onClick={() => onLocaleChange('en')}
              className={`font-mono-tech rounded-full px-2 py-1 transition-colors ${
                locale === 'en'
                  ? 'bg-[var(--surface-inverse)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLocaleChange('vi')}
              className={`font-mono-tech rounded-full px-2 py-1 transition-colors ${
                locale === 'vi'
                  ? 'bg-[var(--surface-inverse)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              VI
            </button>
          </div>

          {/* Tactile Aluminum Detent Sound Toggle */}
          <button
            type="button"
            onClick={onSoundToggle}
            title={soundEnabled ? copy.soundOn : copy.soundOff}
            aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)] sm:inline-flex"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {/* Circular View-Transition Theme Wipe Button */}
          <button
            type="button"
            id="theme-toggle-btn"
            onClick={onThemeToggle}
            title={theme === 'obsidian' ? copy.themeLight : copy.themeDark}
            aria-label={theme === 'obsidian' ? copy.themeLight : copy.themeDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)]"
          >
            {theme === 'obsidian' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Shopping Bag Drawer Trigger */}
          <button
            key={bagPulseKey}
            type="button"
            id="open-bag-btn"
            onClick={onOpenBag}
            data-cursor="explore"
            className={`inline-flex h-9 items-center gap-2 rounded-full border border-hairline-strong bg-[var(--surface-inverse)] px-3.5 text-xs font-semibold tracking-[0.12em] text-[var(--text-inverse)] uppercase transition-transform hover:scale-[1.02] active:scale-[0.98] ${
              bagPulseKey > 0 ? 'animate-bag-pulse' : ''
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{copy.bag}</span>
            <span
              id="bag-count-badge"
              className="font-mono-tech flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--accent-vermilion)] px-1.5 text-[10px] font-bold text-white"
            >
              {bagCount}
            </span>
          </button>
        </div>
      </div>

      {/* Scroll progress vermilion hairline */}
      <div className="h-[2px] w-full bg-transparent">
        <div
          className="h-full bg-[var(--accent-vermilion)] transition-[width] duration-75 ease-out"
          style={{ width: `${Math.min(100, Math.max(0, scrollProgress * 100))}%` }}
        />
      </div>
    </header>
  );
};
