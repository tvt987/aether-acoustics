import React, { memo, useEffect, useRef } from 'react';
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
  onNavClick: (sectionId: string) => void;
  shortcutsOpen?: boolean;
  onToggleShortcuts?: () => void;
}

export const Header: React.FC<HeaderProps> = memo(function Header({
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
  onNavClick,
  shortcutsOpen = false,
  onToggleShortcuts
}) {
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const syncBar = () => {
      raf = 0;
      const bar = progressBarRef.current;
      if (!bar) return;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
      bar.style.width = `${pct.toFixed(1)}%`;
    };
    const onScroll = () => {
      if (raf === 0) {
        raf = window.requestAnimationFrame(syncBar);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    syncBar();
    return () => {
      if (raf !== 0) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <header className="sticky top-0 z-50 h-12 border-b border-hairline bg-[var(--bg-primary)] transition-colors duration-200">
      <div className="mx-auto flex h-[46px] max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6">
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            onNavClick('studio');
          }}
          className="group flex shrink-0 items-center gap-2 text-left no-underline focus:outline-none"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline-strong">
            <svg viewBox="0 0 32 32" className="h-3.5 w-3.5" aria-hidden="true">
              <circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="16" cy="16" r="5.5" fill="none" stroke="var(--accent-vermilion)" strokeWidth="1.8" />
              <circle cx="16" cy="16" r="1.8" fill="var(--accent-vermilion)" />
            </svg>
          </span>
          <div className="flex items-center gap-1.5 leading-none">
            <span className="font-display text-xs font-bold tracking-[0.18em] text-[var(--text-primary)]">
              AETHER
            </span>
            <span className="font-mono-tech hidden text-[10px] tracking-[0.16em] text-[var(--text-muted)] sm:inline">
              {locale === 'vi' ? 'ÂM HỌC TOKYO · BẮC ÂU' : 'TOKYO · NORDIC SANCTUARY'}
            </span>
          </div>
        </a>

        <nav
          aria-label={locale === 'vi' ? 'Điều hướng chính' : 'Primary navigation'}
          className="hidden items-center gap-3.5 xl:flex"
        >
          {[
            { id: 'studio', label: copy.studio },
            { id: 'anatomy', label: copy.anatomy },
            { id: 'room-acoustics', label: copy.roomPhysics },
            { id: 'speaker-placement', label: copy.placementCad },
            { id: 'audition', label: copy.audition },
            { id: 'collection', label: copy.collection }
          ].map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                onNavClick(item.id);
              }}
              className="text-[11px] font-medium tracking-[0.06em] text-[var(--text-secondary)] uppercase no-underline transition-colors hover:text-[var(--text-primary)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div
            className="flex items-center rounded-full border border-hairline p-0.5 text-[10px] font-semibold"
            role="group"
            aria-label={locale === 'vi' ? 'Đơn vị tiền tệ' : 'Currency switch'}
          >
            <button
              type="button"
              id="currency-usd-btn"
              onClick={() => onCurrencyChange('USD')}
              className={`font-mono-tech rounded-full px-1.5 py-0.5 transition-colors ${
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
              className={`font-mono-tech rounded-full px-1.5 py-0.5 transition-colors ${
                currency === 'VND'
                  ? 'bg-[var(--surface-inverse)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              VNĐ
            </button>
          </div>

          <div
            className="flex items-center rounded-full border border-hairline p-0.5 text-[10px] font-semibold"
            role="group"
            aria-label={locale === 'vi' ? 'Ngôn ngữ hiển thị' : 'Language switch'}
          >
            <button
              type="button"
              onClick={() => onLocaleChange('en')}
              className={`font-mono-tech rounded-full px-1.5 py-0.5 transition-colors ${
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
              className={`font-mono-tech rounded-full px-1.5 py-0.5 transition-colors ${
                locale === 'vi'
                  ? 'bg-[var(--surface-inverse)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              VI
            </button>
          </div>

          <button
            type="button"
            id="open-compare-btn"
            onClick={onOpenCompare}
            title={locale === 'vi' ? 'Đối chiếu thông số' : 'Spec matrix'}
            aria-label={
              locale === 'vi'
                ? `Đối chiếu thông số (${compareCount})`
                : `Hardware spec matrix (${compareCount})`
            }
            className={`relative hidden h-7 items-center justify-center gap-1 rounded-full border px-2.5 transition-colors md:inline-flex ${
              compareCount > 0
                ? 'border-[var(--accent-brass)] text-[var(--accent-brass)]'
                : 'border-hairline text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span id="compare-count-badge" className="font-mono-tech text-[10px] font-bold">
              {compareCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onSoundToggle}
            title={soundEnabled ? copy.soundOn : copy.soundOff}
            aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
            className="hidden h-7 w-7 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] lg:inline-flex"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          {onToggleShortcuts && (
            <button
              type="button"
              data-testid="btn-shortcuts-toggle"
              aria-expanded={shortcutsOpen}
              aria-label={locale === 'vi' ? 'Phím tắt (?)' : 'Shortcuts (?)'}
              onClick={onToggleShortcuts}
              className={`hidden h-7 w-7 items-center justify-center rounded-full border font-mono-tech text-[11px] font-bold transition-colors sm:inline-flex ${
                shortcutsOpen
                  ? 'border-[var(--accent-vermilion)] bg-[var(--accent-vermilion)]/15 text-[var(--accent-vermilion)]'
                  : 'border-hairline text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              ?
            </button>
          )}

          <button
            type="button"
            id="theme-toggle-btn"
            onClick={onThemeToggle}
            aria-label={locale === 'vi' ? 'Đổi sắc thái giao diện' : 'Switch studio surface'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-hairline text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            {theme === 'obsidian' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <button
            key={bagPulseKey}
            type="button"
            id="open-bag-btn"
            onClick={onOpenBag}
            className={`inline-flex h-7 items-center gap-1 rounded-full border border-hairline-strong bg-[var(--surface-inverse)] px-2 text-[11px] font-semibold text-[var(--text-inverse)] uppercase transition-transform hover:scale-[1.02] sm:px-2.5 ${
              bagPulseKey > 0 ? 'animate-bag-pulse' : ''
            }`}
          >
            <ShoppingBag className="h-3 w-3" />
            <span className="hidden sm:inline">{copy.bag}</span>
            <span
              id="bag-count-badge"
              className="font-mono-tech flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent-vermilion)] px-1 text-[9px] font-bold text-white"
            >
              {bagCount}
            </span>
          </button>
        </div>
      </div>

      {/* Direct DOM scroll progress vermilion hairline (0 React setState on scroll!) */}
      <div className="h-[2px] w-full bg-transparent">
        <div
          ref={progressBarRef}
          className="h-full bg-[var(--accent-vermilion)] transition-[width] duration-75 ease-out"
          style={{ width: '0%' }}
        />
      </div>
    </header>
  );
});
