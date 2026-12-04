import React from 'react';
import { Columns3, Moon, ShoppingBag, Sun, Volume2, VolumeX } from 'lucide-react';
import type { CopyBundle, Locale } from '../i18n/copy';
import type { CurrencyCode } from '../engines/commerce';

interface HeaderProps {
  copy: CopyBundle['nav'];
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  currency: CurrencyCode;
  onCurrencyChange: (cur: CurrencyCode) => void;
  theme: 'obsidian' | 'alabaster';
  onThemeToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
  soundEnabled: boolean;
  onSoundToggle: () => void;
  compareCount: number;
  onOpenCompare: () => void;
  bagCount: number;
  bagPulseKey: number;
  onOpenBag: () => void;
  scrollProgress: number;
  onNavClick: (sectionId: string) => void;
  shortcutsOpen?: boolean;
  onToggleShortcuts?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  copy,
  locale,
  onLocaleChange,
  currency,
  onCurrencyChange,
  theme,
  onThemeToggle,
  soundEnabled,
  onSoundToggle,
  compareCount,
  onOpenCompare,
  bagCount,
  bagPulseKey,
  onOpenBag,
  scrollProgress,
  onNavClick,
  shortcutsOpen = false,
  onToggleShortcuts
}) => {
  return (
    <header
      className="fixed top-0 right-0 left-0 z-50 border-b border-hairline backdrop-blur-xl transition-colors duration-300"
      style={{ backgroundColor: 'var(--bg-glass)' }}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-8">
        {/* Monolith Brand Mark + V3.0 PRO Badge */}
        <button
          type="button"
          onClick={() => onNavClick('studio')}
          className="group flex shrink-0 items-center gap-2 text-left focus:outline-none sm:gap-3"
          data-cursor="explore"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full border border-hairline-strong transition-transform duration-300 group-hover:scale-105 sm:h-8 sm:w-8">
            <svg viewBox="0 0 32 32" className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true">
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
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xs font-bold tracking-[0.16em] sm:text-sm sm:tracking-[0.22em]">
                AETHER
              </span>
              <span className="font-mono-tech hidden rounded border border-[var(--accent-vermilion)]/50 bg-[var(--accent-vermilion)]/12 px-1 py-[1px] text-[8px] font-semibold tracking-[0.12em] text-[var(--accent-vermilion)] min-[440px]:inline-block">
                {copy.versionBadge}
              </span>
            </div>
            <span className="font-mono-tech mt-0.5 text-[8px] tracking-[0.2em] text-[var(--text-muted)] sm:text-[9px] sm:tracking-[0.26em]">
              ACOUSTICS
            </span>
          </div>
        </button>

        {/* Architectural Section Links */}
        <nav aria-label="Primary" className="hidden items-center gap-4 xl:flex">
          {[
            { id: 'studio', label: copy.studio, idx: '01' },
            { id: 'anatomy', label: copy.anatomy, idx: '02' },
            { id: 'room-acoustics', label: copy.roomPhysics, idx: '03' },
            { id: 'speaker-placement', label: copy.placementCad, idx: '04' },
            { id: 'audition', label: copy.audition, idx: '05' },
            { id: 'collection', label: copy.collection, idx: '06' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavClick(item.id)}
              className="group flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-medium tracking-[0.08em] text-[var(--text-secondary)] uppercase transition-colors hover:text-[var(--text-primary)] xl:text-[11px] xl:tracking-[0.1em]"
              data-cursor="explore"
            >
              <span className="font-mono-tech hidden text-[10px] text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-vermilion)] xl:inline">
                {item.idx}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Utility Controls */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
          {/* Live USD / VNĐ Currency Switch */}
          <div
            className="flex items-center rounded-full border border-hairline p-0.5 text-[9px] font-semibold tracking-[0.06em] sm:text-[10px] sm:tracking-[0.12em]"
            role="group"
            aria-label="Currency switch"
          >
            <button
              type="button"
              id="currency-usd-btn"
              onClick={() => onCurrencyChange('USD')}
              className={`font-mono-tech rounded-full px-1.5 py-0.5 transition-colors sm:px-2 sm:py-1 ${
                currency === 'USD'
                  ? 'bg-[var(--surface-inverse)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              USD
            </button>
            <button
              type="button"
              id="currency-vnd-btn"
              onClick={() => onCurrencyChange('VND')}
              className={`font-mono-tech rounded-full px-1.5 py-0.5 transition-colors sm:px-2 sm:py-1 ${
                currency === 'VND'
                  ? 'bg-[var(--surface-inverse)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              VNĐ
            </button>
          </div>

          {/* Bilingual EN / VI Switch */}
          <div
            className="flex items-center rounded-full border border-hairline p-0.5 text-[9px] font-semibold tracking-[0.08em] sm:text-[10px] sm:tracking-[0.14em]"
            role="group"
            aria-label="Language switch"
          >
            <button
              type="button"
              onClick={() => onLocaleChange('en')}
              className={`font-mono-tech rounded-full px-1.5 py-0.5 transition-colors sm:px-2 sm:py-1 ${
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
              className={`font-mono-tech rounded-full px-1.5 py-0.5 transition-colors sm:px-2 sm:py-1 ${
                locale === 'vi'
                  ? 'bg-[var(--surface-inverse)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              VI
            </button>
          </div>

          {/* Hardware Compare Drawer Trigger (shown sm+ in header; also directly accessible in Collection on mobile) */}
          <button
            type="button"
            id="open-compare-btn"
            onClick={onOpenCompare}
            title={copy.compare}
            aria-label={`${copy.compare} (${compareCount})`}
            className={`relative hidden h-9 items-center justify-center gap-1.5 rounded-full border px-3 transition-colors sm:inline-flex ${
              compareCount > 0
                ? 'border-[var(--accent-brass)] text-[var(--accent-brass)]'
                : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]'
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span className="font-mono-tech hidden text-[10px] font-semibold tracking-[0.12em] uppercase 2xl:inline">
              {copy.compare}
            </span>
            <span
              id="compare-count-badge"
              className="font-mono-tech text-[10px] font-bold"
            >
              {compareCount}
            </span>
          </button>

          {/* Tactile Aluminum Detent Sound Toggle */}
          <button
            type="button"
            onClick={onSoundToggle}
            title={soundEnabled ? copy.soundOn : copy.soundOff}
            aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)] md:inline-flex"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {/* Studio Keyboard Shortcuts Toggle (?) */}
          {onToggleShortcuts && (
            <button
              type="button"
              data-testid="btn-shortcuts-toggle"
              aria-expanded={shortcutsOpen}
              aria-label={locale === 'vi' ? 'Phím tắt Studio (?)' : 'Studio keyboard shortcuts (?)'}
              title={locale === 'vi' ? 'Phím tắt (?)' : 'Shortcuts (?)'}
              onClick={onToggleShortcuts}
              className={`hidden h-9 w-9 items-center justify-center rounded-full border font-mono-tech text-xs font-bold transition-colors sm:inline-flex cursor-pointer ${
                shortcutsOpen
                  ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)]/15 text-[var(--accent-vermilion)]'
                  : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]'
              }`}
            >
              ?
            </button>
          )}

          {/* Circular View-Transition Theme Wipe Button */}
          <button
            type="button"
            id="theme-toggle-btn"
            onClick={onThemeToggle}
            title={theme === 'obsidian' ? copy.themeLight : copy.themeDark}
            aria-label={theme === 'obsidian' ? copy.themeLight : copy.themeDark}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] transition-colors hover:border-hairline-strong hover:text-[var(--text-primary)] sm:h-9 sm:w-9"
          >
            {theme === 'obsidian' ? <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>

          {/* Shopping Bag Drawer Trigger */}
          <button
            key={bagPulseKey}
            type="button"
            id="open-bag-btn"
            onClick={onOpenBag}
            data-cursor="explore"
            className={`inline-flex h-8 items-center gap-1 rounded-full border border-hairline-strong bg-[var(--surface-inverse)] px-2 text-xs font-semibold tracking-[0.12em] text-[var(--text-inverse)] uppercase transition-transform hover:scale-[1.02] active:scale-[0.98] sm:h-9 sm:gap-2 sm:px-3.5 ${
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
