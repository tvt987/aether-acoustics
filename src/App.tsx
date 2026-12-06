import React, {
  Suspense,
  lazy,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useState
} from 'react';
import { flushSync } from 'react-dom';
import { COPY, type Locale } from './i18n/copy';
import type { CatalogProduct, FinishId, StandId } from './data/catalog';
import {
  cartReducer,
  computeCartSummary,
  loadCartFromStorage,
  saveCartToStorage,
  type CartItem
} from './engines/cart';
import {
  getSharedAudioEngine,
  playAluminumDetentClick,
  type DspProfileId
} from './engines/audioEngine';
import {
  computeRoomCalibrationMetrics,
  createEqBandsForProfile,
  SWEET_SPOT_POSITION,
  type AudioStemId,
  type EqBandConfig,
  type ListenerPosition,
  type RoomMaterialId
} from './engines/acoustics';
import type { RoomDimensionsM, SurfaceMaterialId } from './engines/spatialAcoustics';
import {
  mapAutoEqToFiveBandStudioEq,
  type AutoEqFilter
} from './engines/roomAcousticsEngine';
import {
  buildCollectorSpecSheet,
  downloadJsonFile,
  type CurrencyCode
} from './engines/commerce';
import type { OrderCertificate } from './engines/checkout';
import type { HeroStageModeId, StudioLightingMood } from './types/studio';
import { resolveStudioShortcutAction } from './utils/studioMotion';
import { Header } from './components/Header';
import { HeroConfigurator } from './components/HeroConfigurator';
import { CraftMarquee } from './components/CraftMarquee';
import { Footer } from './components/Footer';
import type { WorkbenchSectionTabId } from './components/WorkbenchDeep';

const WorkbenchDeep = lazy(() => import('./components/WorkbenchDeep'));

type ThemeMode = 'obsidian' | 'alabaster';

const INITIAL_ROOM_DIMS: RoomDimensionsM = {
  length: 6.4,
  width: 4.8,
  height: 2.9
};

export function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [theme, setTheme] = useState<ThemeMode>('obsidian');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  // Unified Hero 3D Sanctuary & Bespoke Configurator State
  const [finishId, setFinishId] = useState<FinishId>('obsidian');
  const [standId, setStandId] = useState<StandId>('isolator');
  const [engraving, setEngraving] = useState<string>('');
  const [stageMode, setStageMode] = useState<HeroStageModeId>('sanctuary');
  const [lightingMood, setLightingMood] = useState<StudioLightingMood>('sanctuary');

  // Deferred Below-Fold Acoustic Labs State (strictly active-tab only)
  const [workbenchMounted, setWorkbenchMounted] = useState<boolean>(false);
  const [activeWorkbenchTab, setActiveWorkbenchTab] = useState<WorkbenchSectionTabId>('anatomy');
  const [pendingNavTarget, setPendingNavTarget] = useState<string | null>(null);

  const [dspProfile, setDspProfile] = useState<DspProfileId>('flat');
  const [stemId, setStemId] = useState<AudioStemId>('chamber-rhodes');
  const [eqBands, setEqBands] = useState<EqBandConfig[]>(() => createEqBandsForProfile('flat'));
  const [roomMaterial, setRoomMaterial] = useState<RoomMaterialId>('cedar');
  const [listenerPos, setListenerPos] = useState<ListenerPosition>({ ...SWEET_SPOT_POSITION });
  const [speakerToeInDeg, setSpeakerToeInDeg] = useState<number>(14);
  const [speakerSeparationM, setSpeakerSeparationM] = useState<number>(2.6);
  const [hrtfEnabled, setHrtfEnabled] = useState<boolean>(true);
  const [roomDimensions, setRoomDimensions] = useState<RoomDimensionsM>({ ...INITIAL_ROOM_DIMS });
  const [surfaceMaterialId, setSurfaceMaterialId] = useState<SurfaceMaterialId>('walnut-slats');
  const [ampWatts, setAmpWatts] = useState<number>(50);

  // Commerce, Compare Drawer & Bag State
  const [cartState, dispatchCart] = useReducer(cartReducer, undefined, () =>
    loadCartFromStorage()
  );
  const [compareIds, setCompareIds] = useState<string[]>(['aether-one', 'aether-arc']);
  const [compareOpen, setCompareOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [bagPulseKey, setBagPulseKey] = useState(0);
  const [quickViewState, setQuickViewState] = useState<{
    product: CatalogProduct | null;
    finish: FinishId;
  }>({ product: null, finish: 'obsidian' });

  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const copy = COPY[locale];
  const cartSummary = useMemo(() => computeCartSummary(cartState), [cartState]);

  useEffect(() => {
    saveCartToStorage(cartState);
  }, [cartState]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'obsidian' ? '#0B0B0D' : '#F4F1EA');
    }
  }, [theme]);

  // Pause background 3D WebGL whenever any modal or drawer overlay is open
  useEffect(() => {
    const anyOverlayOpen =
      compareOpen || bagOpen || checkoutOpen || quickViewState.product !== null;
    window.dispatchEvent(
      new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: anyOverlayOpen } })
    );
  }, [compareOpen, bagOpen, checkoutOpen, quickViewState.product]);

  // Wave 15 Anti-Lag: idle prefetch AFTER T=0 paint + strict 280ms post-wheel/scroll settle mount (0 scroll setState!)
  useEffect(() => {
    if (workbenchMounted) return;
    let settleTimer = 0;
    let shouldMount = false;
    const prefetchTimer = window.setTimeout(() => {
      const ric = (
        window as Window & {
          requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
        }
      ).requestIdleCallback;
      const run = () => {
        void import('./components/WorkbenchDeep').catch(() => {});
      };
      if (ric) ric(run, { timeout: 2400 });
      else run();
    }, 1800);

    const bumpSettleTimer = (): void => {
      if (!shouldMount) return;
      if (settleTimer) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        settleTimer = 0;
        startTransition(() => setWorkbenchMounted(true));
      }, 280);
    };

    const onNativeScroll = (): void => {
      if (window.scrollY > 24) {
        shouldMount = true;
      }
      bumpSettleTimer();
    };

    const onNativeWheel = (): void => {
      if (window.scrollY > 8) {
        shouldMount = true;
      }
      bumpSettleTimer();
    };

    window.addEventListener('scroll', onNativeScroll, { passive: true });
    window.addEventListener('wheel', onNativeWheel, { passive: true });
    return () => {
      window.clearTimeout(prefetchTimer);
      if (settleTimer) window.clearTimeout(settleTimer);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('wheel', onNativeWheel);
    };
  }, [workbenchMounted]);

  // Complete deferred section navigation once WorkbenchDeep mounts
  useEffect(() => {
    if (!workbenchMounted || !pendingNavTarget) return;
    const timer = window.setTimeout(() => {
      const target =
        document.getElementById(pendingNavTarget) ??
        document.getElementById('workbench-deep-anchor');
      if (target) {
        target.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
      setPendingNavTarget(null);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [workbenchMounted, pendingNavTarget]);

  const handleDetentClick = useCallback(
    (pitch = 1) => {
      playAluminumDetentClick(soundEnabled, pitch);
    },
    [soundEnabled]
  );

  const handleLocaleChange = useCallback(
    (loc: Locale) => {
      handleDetentClick(1.05);
      setLocale(loc);
    },
    [handleDetentClick]
  );

  const handleCurrencyChange = useCallback(
    (cur: CurrencyCode) => {
      handleDetentClick(1.08);
      setCurrency(cur);
    },
    [handleDetentClick]
  );

  const handleSoundToggle = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) playAluminumDetentClick(true, 1.15);
      return next;
    });
  }, []);

  const handleOpenCompare = useCallback(() => {
    handleDetentClick(1.08);
    startTransition(() => {
      setWorkbenchMounted(true);
      setCompareOpen(true);
    });
  }, [handleDetentClick]);

  const handleOpenBag = useCallback(() => {
    handleDetentClick(1.05);
    startTransition(() => {
      setWorkbenchMounted(true);
      setBagOpen(true);
    });
  }, [handleDetentClick]);

  const handleToggleShortcuts = useCallback(() => {
    setShortcutsOpen((prev) => !prev);
  }, []);

  const handleLightingMoodChange = useCallback((mood: StudioLightingMood) => {
    startTransition(() => {
      setLightingMood(mood);
      setTheme(mood === 'daylight' ? 'alabaster' : 'obsidian');
    });
  }, []);

  const handleThemeToggle = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      handleDetentClick(theme === 'obsidian' ? 1.18 : 0.92);
      const nextTheme: ThemeMode = theme === 'obsidian' ? 'alabaster' : 'obsidian';

      const rect = e.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const maxR = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      document.documentElement.style.setProperty('--vt-x', `${x}px`);
      document.documentElement.style.setProperty('--vt-y', `${y}px`);
      document.documentElement.style.setProperty('--vt-r', `${maxR}px`);

      const syncThemeAndLighting = (): void => {
        setTheme(nextTheme);
        setLightingMood(nextTheme === 'alabaster' ? 'daylight' : 'sanctuary');
        setStageMode((prev) => {
          if (nextTheme === 'alabaster' && prev === 'sanctuary') return 'daylight';
          if (nextTheme === 'obsidian' && prev === 'daylight') return 'sanctuary';
          return prev;
        });
      };

      if (
        typeof document.startViewTransition === 'function' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        document.startViewTransition(() => {
          flushSync(() => {
            syncThemeAndLighting();
          });
          document.documentElement.setAttribute('data-theme', nextTheme);
        });
      } else {
        syncThemeAndLighting();
      }
    },
    [theme, handleDetentClick]
  );

  const handleNavClick = useCallback(
    (sectionId: string) => {
      handleDetentClick(1.0);
      if (sectionId === 'studio') {
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      const tabIds: readonly WorkbenchSectionTabId[] = [
        'anatomy',
        'room-acoustics',
        'speaker-placement',
        'audition',
        'collection'
      ];
      if ((tabIds as readonly string[]).includes(sectionId)) {
        startTransition(() => {
          setActiveWorkbenchTab(sectionId as WorkbenchSectionTabId);
          setWorkbenchMounted(true);
          setPendingNavTarget(sectionId);
        });
        return;
      }
      const existing = document.getElementById(sectionId);
      if (existing) {
        existing.scrollIntoView({ behavior: 'auto' });
      } else {
        startTransition(() => {
          setWorkbenchMounted(true);
          setPendingNavTarget(sectionId);
        });
      }
    },
    [handleDetentClick]
  );

  useEffect(() => {
    const heroModes: HeroStageModeId[] = ['sanctuary', 'daylight', 'cutaway', 'modes', 'treated'];

    const onKeyDown = (event: KeyboardEvent): void => {
      const action = resolveStudioShortcutAction(event, {
        viewCount: 6,
        shortcutsOpen
      });
      if (!action) return;

      if (action.type === 'select-view') {
        if (action.index < heroModes.length) {
          const next = heroModes[action.index];
          startTransition(() => {
            setStageMode(next);
            if (next === 'daylight') setLightingMood('daylight');
            else if (next === 'sanctuary' || next === 'cutaway') setLightingMood('sanctuary');
          });
        } else {
          handleNavClick('room-acoustics');
        }
      } else if (action.type === 'reset-view') {
        startTransition(() => {
          setStageMode('sanctuary');
          setLightingMood('sanctuary');
        });
      } else if (action.type === 'toggle-lang') {
        setLocale((prev) => (prev === 'en' ? 'vi' : 'en'));
      } else if (action.type === 'toggle-shortcuts') {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (action.type === 'close-shortcuts') {
        setShortcutsOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNavClick, shortcutsOpen]);

  const handleAddToBag = useCallback((item: Omit<CartItem, 'quantity'>) => {
    dispatchCart({ type: 'ADD_ITEM', item });
    setBagPulseKey((k) => k + 1);
  }, []);

  const handleAddBespoke = useCallback(
    (item: Omit<CartItem, 'quantity'>) => {
      handleAddToBag(item);
      startTransition(() => {
        setWorkbenchMounted(true);
        setBagOpen(true);
      });
    },
    [handleAddToBag]
  );

  const handleReserveVietQr = useCallback(
    (item: Omit<CartItem, 'quantity'>) => {
      handleAddToBag(item);
      startTransition(() => {
        setWorkbenchMounted(true);
        setCheckoutOpen(true);
      });
    },
    [handleAddToBag]
  );

  const handleApplyRoomAutoEq = useCallback((filters: AutoEqFilter[]) => {
    setEqBands((prev) => {
      const next = mapAutoEqToFiveBandStudioEq(filters, prev);
      getSharedAudioEngine().setEqBands(next);
      return next;
    });
  }, []);

  const handleExportSpecSheet = useCallback(
    (cert?: OrderCertificate | null) => {
      const metrics = computeRoomCalibrationMetrics(listenerPos, roomMaterial);
      const sheet = buildCollectorSpecSheet({
        finishId,
        standId,
        engraving,
        lightingMood: lightingMood === 'daylight' ? 'daylight' : 'obsidian',
        currency,
        acousticCalibration: {
          dspProfile,
          stemId,
          roomMaterialId: roomMaterial,
          listenerPosition: listenerPos,
          metrics,
          parametricEq: eqBands
        },
        certificate: cert ?? null
      });
      const filename = cert
        ? `aether-certificate-${cert.serialNumber.toLowerCase()}.json`
        : `aether-one-${finishId}-spec-sheet-v7.json`;
      downloadJsonFile(filename, sheet);
    },
    [
      finishId,
      standId,
      engraving,
      lightingMood,
      currency,
      dspProfile,
      stemId,
      roomMaterial,
      listenerPos,
      eqBands
    ]
  );

  const handleExportHeroSpec = useCallback(() => {
    handleExportSpecSheet(null);
  }, [handleExportSpecSheet]);

  const handleInspectCutaway3D = useCallback(() => {
    startTransition(() => {
      setStageMode('cutaway');
      setLightingMood('sanctuary');
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleExploreCollection = useCallback(() => {
    handleNavClick('collection');
  }, [handleNavClick]);

  return (
    <div className="studio-grain surface-primary min-h-screen text-[var(--text-primary)]">
      <Header
        copy={copy.nav}
        locale={locale}
        onLocaleChange={handleLocaleChange}
        currency={currency}
        onCurrencyChange={handleCurrencyChange}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        soundEnabled={soundEnabled}
        onSoundToggle={handleSoundToggle}
        compareCount={compareIds.length}
        onOpenCompare={handleOpenCompare}
        bagCount={cartSummary.itemCount}
        bagPulseKey={bagPulseKey}
        onOpenBag={handleOpenBag}
        onNavClick={handleNavClick}
        shortcutsOpen={shortcutsOpen}
        onToggleShortcuts={handleToggleShortcuts}
      />

      <main>
        <HeroConfigurator
          copy={copy.hero}
          locale={locale}
          currency={currency}
          finishId={finishId}
          onFinishChange={setFinishId}
          standId={standId}
          onStandChange={setStandId}
          engraving={engraving}
          onEngravingChange={setEngraving}
          stageMode={stageMode}
          onStageModeChange={setStageMode}
          lightingMood={lightingMood}
          onLightingMoodChange={handleLightingMoodChange}
          onAddBespoke={handleAddBespoke}
          onReserveVietQr={handleReserveVietQr}
          onExportSpecSheet={handleExportHeroSpec}
          onDetentClick={handleDetentClick}
        />

        <CraftMarquee items={copy.marquee} />

        <div className="min-h-[1480px]">
          {workbenchMounted ? (
            <Suspense
              fallback={
                <div className="min-h-[1480px] border-b border-hairline py-20 text-center font-mono-tech text-xs tracking-widest text-[var(--text-muted)] uppercase">
                  {locale === 'vi'
                    ? 'Đang mở Tổ Hợp Đo Kiểm Âm Học...'
                    : 'Loading Acoustic Engineering Workbench...'}
                </div>
              }
            >
              <WorkbenchDeep
                activeTab={activeWorkbenchTab}
                onSelectTab={setActiveWorkbenchTab}
                copy={copy}
                locale={locale}
                currency={currency}
                theme={theme}
                finishId={finishId}
                dspProfile={dspProfile}
                onDspProfileChange={setDspProfile}
                stemId={stemId}
                onStemChange={setStemId}
                eqBands={eqBands}
                onEqBandsChange={setEqBands}
                roomMaterial={roomMaterial}
                onRoomMaterialChange={setRoomMaterial}
                listenerPos={listenerPos}
                onListenerPosChange={setListenerPos}
                speakerToeInDeg={speakerToeInDeg}
                onSpeakerToeInChange={setSpeakerToeInDeg}
                speakerSeparationM={speakerSeparationM}
                onSpeakerSeparationChange={setSpeakerSeparationM}
                hrtfEnabled={hrtfEnabled}
                onHrtfToggle={() => setHrtfEnabled((v) => !v)}
                roomDimensions={roomDimensions}
                onRoomDimensionsChange={setRoomDimensions}
                surfaceMaterialId={surfaceMaterialId}
                onSurfaceMaterialChange={setSurfaceMaterialId}
                ampWatts={ampWatts}
                onAmpWattsChange={setAmpWatts}
                onApplyRoomAutoEq={handleApplyRoomAutoEq}
                onInspectCutaway3D={handleInspectCutaway3D}
                compareIds={compareIds}
                onCompareIdsChange={setCompareIds}
                compareOpen={compareOpen}
                onCompareOpenChange={setCompareOpen}
                quickViewState={quickViewState}
                onQuickViewChange={setQuickViewState}
                bagOpen={bagOpen}
                onBagOpenChange={setBagOpen}
                checkoutOpen={checkoutOpen}
                onCheckoutOpenChange={setCheckoutOpen}
                cartItems={cartState.items}
                cartSummary={cartSummary}
                onAddToBag={handleAddToBag}
                onCartIncrement={(lineId) => dispatchCart({ type: 'INCREMENT', lineId })}
                onCartDecrement={(lineId) => dispatchCart({ type: 'DECREMENT', lineId })}
                onCartRemove={(lineId) => dispatchCart({ type: 'REMOVE_ITEM', lineId })}
                onApplyVoucher={(code) => dispatchCart({ type: 'APPLY_VOUCHER', code })}
                onRemoveVoucher={() => dispatchCart({ type: 'REMOVE_VOUCHER' })}
                onClearCart={() => dispatchCart({ type: 'CLEAR_CART' })}
                onExportSpecSheet={handleExportSpecSheet}
                onExploreCollection={handleExploreCollection}
                onDetentClick={handleDetentClick}
              />
            </Suspense>
          ) : (
            <div aria-hidden="true" className="min-h-[1440px]">
              <div className="h-[320px]" />
              <div className="min-h-[1120px]" />
            </div>
          )}
        </div>
      </main>

      <Footer copy={copy.footer} />

      {shortcutsOpen && (
        <div
          role="dialog"
          aria-label={locale === 'vi' ? 'Phím tắt Studio' : 'Studio Keyboard Shortcuts'}
          data-testid="studio-shortcut-legend"
          className="fixed right-4 bottom-4 z-50 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-hairline-strong bg-[var(--bg-elevated)] p-4 text-[var(--text-primary)] shadow-2xl"
        >
          <div className="mb-2.5 flex items-center justify-between border-b border-hairline pb-1.5">
            <span className="font-mono-tech text-[10px] font-bold tracking-[0.18em] text-[var(--accent-vermilion)] uppercase">
              {locale === 'vi' ? 'PHÍM TẮT STUDIO' : 'STUDIO SHORTCUTS'}
            </span>
            <button
              type="button"
              onClick={() => setShortcutsOpen(false)}
              className="rounded-full px-1.5 py-0.5 font-mono-tech text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              ESC
            </button>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono-tech text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--text-muted)]">{locale === 'vi' ? 'Chế độ 3D' : '3D Modes'}</dt>
              <dd className="rounded-md border border-hairline-strong bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[10px] font-semibold">
                1-5
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--text-muted)]">{locale === 'vi' ? 'Phòng Lab' : 'Room Lab'}</dt>
              <dd className="rounded-md border border-hairline-strong bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[10px] font-semibold">
                6
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--text-muted)]">{locale === 'vi' ? 'Đặt lại cam' : 'Reset Cam'}</dt>
              <dd className="rounded-md border border-hairline-strong bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[10px] font-semibold">
                R
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--text-muted)]">{locale === 'vi' ? 'Ngôn ngữ' : 'Language'}</dt>
              <dd className="rounded-md border border-hairline-strong bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[10px] font-semibold">
                L
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}

export default App;
