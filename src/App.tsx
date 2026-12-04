import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState
} from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
import {
  DEFAULT_ROOM_DIMENSIONS,
  type RoomDimensionsM,
  type SurfaceMaterialId
} from './engines/spatialAcoustics';
import {
  mapAutoEqToFiveBandStudioEq,
  type AutoEqFilter
} from './engines/roomAcousticsEngine';
import {
  buildCollectorSpecSheet,
  downloadJsonFile,
  toggleCompareSku,
  type CurrencyCode
} from './engines/commerce';
import type { OrderCertificate } from './engines/checkout';
import type { HeroStageModeId, StudioLightingMoodId } from './types/studio';
import { getPrefersReducedMotion, resolveStudioShortcutAction } from './utils/studioMotion';
import { Header } from './components/Header';
import { HeroConfigurator } from './components/HeroConfigurator';
import { CraftMarquee } from './components/CraftMarquee';
import { Footer } from './components/Footer';

// Code-split below-the-fold sections & modal/drawer overlays to keep initial entry lean
const AcousticAnatomy = lazy(() =>
  import('./components/AcousticAnatomy').then((m) => ({ default: m.AcousticAnatomy }))
);
const RoomAcousticsLab = lazy(() => import('./components/RoomAcousticsLab'));
const SpeakerPlacementLab = lazy(() => import('./components/SpeakerPlacementLab'));
const SpatialAuditionLab = lazy(() =>
  import('./components/SpatialAuditionLab').then((m) => ({ default: m.SpatialAuditionLab }))
);
const CollectionGallery = lazy(() =>
  import('./components/CollectionGallery').then((m) => ({ default: m.CollectionGallery }))
);
const ProductQuickView = lazy(() =>
  import('./components/ProductQuickView').then((m) => ({ default: m.ProductQuickView }))
);
const HardwareCompareDrawer = lazy(() =>
  import('./components/HardwareCompareDrawer').then((m) => ({
    default: m.HardwareCompareDrawer
  }))
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const CheckoutModal = lazy(() =>
  import('./components/CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);

gsap.registerPlugin(ScrollTrigger);

type ThemeMode = 'obsidian' | 'alabaster';

const SectionSkeleton: React.FC<{ label: string }> = ({ label }) => (
  <div className="border-b border-hairline py-20">
    <div className="mx-auto flex max-w-[1440px] items-center justify-center px-4 sm:px-8">
      <div className="surface-card flex items-center gap-3 rounded-full border border-hairline px-5 py-2.5">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent-vermilion)]" />
        <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--text-muted)] uppercase">
          {label}
        </span>
      </div>
    </div>
  </div>
);

export function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [theme, setTheme] = useState<ThemeMode>('obsidian');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  // Bespoke 3D Configurator state
  const [finishId, setFinishId] = useState<FinishId>('obsidian');
  const [standId, setStandId] = useState<StandId>('isolator');
  const [engraving, setEngraving] = useState<string>('');
  const [lightingMood, setLightingMood] = useState<StudioLightingMoodId>('obsidian');

  // Acoustic, HRTF Radar & Room Calibration Lab state (v4.0 Full-Stack DSP)
  const [dspProfile, setDspProfile] = useState<DspProfileId>('flat');
  const [stemId, setStemId] = useState<AudioStemId>('chamber-rhodes');
  const [eqBands, setEqBands] = useState<EqBandConfig[]>(() => createEqBandsForProfile('flat'));
  const [roomMaterial, setRoomMaterial] = useState<RoomMaterialId>('cedar');
  const [listenerPos, setListenerPos] = useState<ListenerPosition>({ ...SWEET_SPOT_POSITION });
  const [speakerToeInDeg, setSpeakerToeInDeg] = useState<number>(14);
  const [speakerSeparationM, setSpeakerSeparationM] = useState<number>(2.6);
  const [hrtfEnabled, setHrtfEnabled] = useState<boolean>(true);
  const [roomDimensions, setRoomDimensions] = useState<RoomDimensionsM>({
    ...DEFAULT_ROOM_DIMENSIONS
  });
  const [surfaceMaterialId, setSurfaceMaterialId] = useState<SurfaceMaterialId>('walnut-slats');
  const [ampWatts, setAmpWatts] = useState<number>(50);

  // Commerce, Compare Drawer & Bag state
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

  const [scrollProgress, setScrollProgress] = useState(0);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [animationPaused, setAnimationPaused] = useState(false);
  const [resetCameraSeq, setResetCameraSeq] = useState(0);
  const [stageModeCommand, setStageModeCommand] = useState<{ seq: number; mode: HeroStageModeId }>({
    seq: 0,
    mode: 'chamber'
  });
  const lenisRef = useRef<Lenis | null>(null);

  const copy = COPY[locale];
  const cartSummary = useMemo(() => computeCartSummary(cartState), [cartState]);

  // Persist shopping bag to localStorage whenever state mutates
  useEffect(() => {
    saveCartToStorage(cartState);
  }, [cartState]);

  // Sync HTML theme attribute & browser chrome color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'obsidian' ? '#0B0B0D' : '#F4F1EA');
    }
  }, [theme]);

  // Sync Lenis smooth inertial scrolling with GSAP ScrollTrigger (respects prefers-reduced-motion)
  useEffect(() => {
    const onNativeScroll = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };
    window.addEventListener('scroll', onNativeScroll, { passive: true });

    if (getPrefersReducedMotion()) {
      return () => {
        window.removeEventListener('scroll', onNativeScroll);
      };
    }

    const lenis = new Lenis({
      duration: 1.12,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4
    });
    lenisRef.current = lenis;

    lenis.on('scroll', () => {
      ScrollTrigger.update();
      onNativeScroll();
    });

    const rafCb = (time: number) => {
      if (document.hidden) return;
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(rafCb);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(rafCb);
      window.removeEventListener('scroll', onNativeScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Pause background Lenis when overlays are open
  useEffect(() => {
    const modalActive =
      bagOpen || checkoutOpen || compareOpen || quickViewState.product !== null;
    if (modalActive) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
  }, [bagOpen, checkoutOpen, compareOpen, quickViewState.product]);

  const handleDetentClick = useCallback(
    (pitch = 1) => {
      playAluminumDetentClick(soundEnabled, pitch);
    },
    [soundEnabled]
  );

  // View Transitions API circular radial wipe between Atelier Obsidian & Gallery Alabaster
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

      const syncThemeAndLighting = () => {
        setTheme(nextTheme);
        setLightingMood((prev) => {
          if (nextTheme === 'alabaster' && prev === 'obsidian') return 'daylight';
          if (nextTheme === 'obsidian' && prev === 'daylight') return 'obsidian';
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
      const target = document.getElementById(sectionId);
      if (!target) return;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(target, { offset: -64 });
      } else {
        target.scrollIntoView({ behavior: getPrefersReducedMotion() ? 'auto' : 'smooth' });
      }
    },
    [handleDetentClick]
  );

  // VIP Pro Studio Keyboard Shortcuts (1-3 3D stage views, 4-6 acoustics labs, Space play/pause, R reset cam, L EN/VI, ? legend)
  useEffect(() => {
    const heroModes: HeroStageModeId[] = ['chamber', 'sculpture', 'exploded'];
    const labSections = ['room-acoustics', 'audition', 'collection'];

    const onKeyDown = (event: KeyboardEvent) => {
      const action = resolveStudioShortcutAction(event, {
        viewCount: 6,
        shortcutsOpen
      });
      if (!action) return;

      if (action.type === 'select-view') {
        if (action.index < heroModes.length) {
          setStageModeCommand((prev) => ({ seq: prev.seq + 1, mode: heroModes[action.index] }));
          handleNavClick('studio');
        } else {
          const sec = labSections[action.index - heroModes.length];
          if (sec) handleNavClick(sec);
        }
      } else if (action.type === 'toggle-play') {
        event.preventDefault();
        setAnimationPaused((prev) => !prev);
      } else if (action.type === 'reset-view') {
        setResetCameraSeq((prev) => prev + 1);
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

  const handleToggleCompare = useCallback((productId: string) => {
    setCompareIds((prev) => toggleCompareSku(prev, productId).ids);
  }, []);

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
        lightingMood,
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
        : `aether-one-${finishId}-spec-sheet-v6.json`;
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

  return (
    <div className="studio-grain surface-primary min-h-screen text-[var(--text-primary)]">
      <Header
        copy={copy.nav}
        locale={locale}
        onLocaleChange={(loc) => {
          handleDetentClick(1.05);
          setLocale(loc);
        }}
        currency={currency}
        onCurrencyChange={(cur) => {
          handleDetentClick(1.08);
          setCurrency(cur);
        }}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        soundEnabled={soundEnabled}
        onSoundToggle={() => {
          const next = !soundEnabled;
          setSoundEnabled(next);
          if (next) playAluminumDetentClick(true, 1.15);
        }}
        compareCount={compareIds.length}
        onOpenCompare={() => {
          handleDetentClick(1.08);
          setCompareOpen(true);
        }}
        bagCount={cartSummary.itemCount}
        bagPulseKey={bagPulseKey}
        onOpenBag={() => {
          handleDetentClick(1.05);
          setBagOpen(true);
        }}
        scrollProgress={scrollProgress}
        onNavClick={handleNavClick}
        shortcutsOpen={shortcutsOpen}
        onToggleShortcuts={() => setShortcutsOpen((prev) => !prev)}
      />

      <main>
        <HeroConfigurator
          copy={copy.hero}
          locale={locale}
          theme={theme}
          currency={currency}
          finishId={finishId}
          onFinishChange={setFinishId}
          standId={standId}
          onStandChange={setStandId}
          engraving={engraving}
          onEngravingChange={setEngraving}
          lightingMood={lightingMood}
          onLightingMoodChange={setLightingMood}
          onAddBespoke={(item) => {
            handleAddToBag(item);
            setBagOpen(true);
          }}
          onReserveVietQr={(item) => {
            handleAddToBag(item);
            setCheckoutOpen(true);
          }}
          onExportSpecSheet={() => handleExportSpecSheet(null)}
          onDetentClick={handleDetentClick}
          stageModeCommand={stageModeCommand}
          animationPaused={animationPaused}
          resetSignal={resetCameraSeq}
        />

        <CraftMarquee items={copy.marquee} />

        <div className="cv-auto">
        <Suspense fallback={<SectionSkeleton label="LOADING ACOUSTIC ANATOMY" />}>
          <AcousticAnatomy
            copy={copy.anatomy}
            locale={locale}
            theme={theme}
            finishId={finishId}
            standId={standId}
            engraving={engraving}
            lightingMood={lightingMood}
            onDetentClick={handleDetentClick}
          />
        </Suspense>

        <Suspense fallback={<SectionSkeleton label="LOADING ROOM STANDING-WAVE PHYSICS LAB" />}>
          <RoomAcousticsLab
            locale={locale}
            theme={theme}
            onApplyAutoEq={handleApplyRoomAutoEq}
            onDetentClick={handleDetentClick}
          />
        </Suspense>

        <Suspense fallback={<SectionSkeleton label="LOADING SPEAKER PLACEMENT & SBIR CAD STUDIO" />}>
          <SpeakerPlacementLab
            locale={locale}
            theme={theme}
            onDetentClick={handleDetentClick}
          />
        </Suspense>

        <Suspense fallback={<SectionSkeleton label="LOADING SPATIAL DSP AUDITION LAB" />}>
          <SpatialAuditionLab
            copy={copy.audition}
            locale={locale}
            currency={currency}
            theme={theme}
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
            onDetentClick={handleDetentClick}
          />
        </Suspense>

        <Suspense fallback={<SectionSkeleton label="LOADING REFERENCE HARDWARE COLLECTION" />}>
          <CollectionGallery
            copy={copy.collection}
            locale={locale}
            currency={currency}
            compareIds={compareIds}
            onToggleCompare={handleToggleCompare}
            onOpenCompare={() => setCompareOpen(true)}
            onQuickView={(product, fin) => setQuickViewState({ product, finish: fin })}
            onAddToBag={handleAddToBag}
            onDetentClick={handleDetentClick}
          />
        </Suspense>
        </div>
      </main>

      <Footer copy={copy.footer} />

      {/* VIP Pro Acoustic Studio Keyboard Shortcut Legend Pill */}
      {shortcutsOpen && (
        <div
          role="dialog"
          aria-label={locale === 'vi' ? 'Phím tắt Studio' : 'Studio Keyboard Shortcuts'}
          data-testid="studio-shortcut-legend"
          className="fixed right-4 bottom-4 z-50 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-hairline-strong bg-[var(--bg-elevated)]/95 p-4 text-[var(--text-primary)] shadow-2xl backdrop-blur-xl"
        >
          <div className="mb-2.5 flex items-center justify-between border-b border-hairline pb-1.5">
            <span className="font-mono-tech text-[10px] font-bold tracking-[0.18em] text-[var(--accent-vermilion)] uppercase">
              {locale === 'vi' ? 'PHÍM TẮT STUDIO' : 'STUDIO SHORTCUTS'}
            </span>
            <button
              type="button"
              onClick={() => setShortcutsOpen(false)}
              className="rounded-full px-1.5 py-0.5 font-mono-tech text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              ESC
            </button>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono-tech text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--text-muted)]">{locale === 'vi' ? 'Góc nhìn / Lab' : 'Views / Labs'}</dt>
              <dd className="rounded-md border border-hairline-strong bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[10px] font-semibold">
                1-6
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--text-muted)]">{locale === 'vi' ? 'Chạy/Dừng' : 'Play/Pause'}</dt>
              <dd className="rounded-md border border-hairline-strong bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[10px] font-semibold">
                Space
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
            <div className="col-span-2 flex items-center justify-between gap-2 border-t border-hairline pt-1.5">
              <dt className="text-[var(--text-muted)]">{locale === 'vi' ? 'Ẩn/Hiện bảng phím tắt' : 'Toggle shortcuts'}</dt>
              <dd className="rounded-md border border-hairline-strong bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[10px] font-semibold">
                ?
              </dd>
            </div>
          </dl>
        </div>
      )}

      {/* Lazy-Mounted Product Detail Quick-View Drawer */}
      {quickViewState.product !== null && (
        <Suspense fallback={null}>
          <ProductQuickView
            product={quickViewState.product}
            initialFinish={quickViewState.finish}
            copy={copy.quickView}
            locale={locale}
            currency={currency}
            onClose={() => setQuickViewState((s) => ({ ...s, product: null }))}
            onAddToBag={(item) => {
              handleAddToBag(item);
              setQuickViewState((s) => ({ ...s, product: null }));
              setBagOpen(true);
            }}
            onDetentClick={handleDetentClick}
          />
        </Suspense>
      )}

      {/* Lazy-Mounted Hardware Comparison Drawer (up to 3 SKUs) */}
      {compareOpen && (
        <Suspense fallback={null}>
          <HardwareCompareDrawer
            open={compareOpen}
            compareIds={compareIds}
            copy={copy.compare}
            locale={locale}
            currency={currency}
            onClose={() => setCompareOpen(false)}
            onAddSku={(pid) => setCompareIds((prev) => toggleCompareSku(prev, pid).ids)}
            onRemoveSku={(pid) => setCompareIds((prev) => prev.filter((id) => id !== pid))}
            onClearAll={() => setCompareIds([])}
            onLoadPresetTrio={() =>
              setCompareIds(['aether-one', 'aether-arc', 'aether-dac-01'])
            }
            onAddToBag={handleAddToBag}
            onDetentClick={handleDetentClick}
          />
        </Suspense>
      )}

      {/* Lazy-Mounted Shopping Bag Drawer */}
      {bagOpen && (
        <Suspense fallback={null}>
          <CartDrawer
            open={bagOpen}
            items={cartState.items}
            summary={cartSummary}
            copy={copy.cart}
            locale={locale}
            currency={currency}
            onClose={() => setBagOpen(false)}
            onIncrement={(lineId) => dispatchCart({ type: 'INCREMENT', lineId })}
            onDecrement={(lineId) => dispatchCart({ type: 'DECREMENT', lineId })}
            onRemove={(lineId) => dispatchCart({ type: 'REMOVE_ITEM', lineId })}
            onApplyVoucher={(code) => dispatchCart({ type: 'APPLY_VOUCHER', code })}
            onRemoveVoucher={() => dispatchCart({ type: 'REMOVE_VOUCHER' })}
            onProceedCheckout={() => {
              setBagOpen(false);
              setCheckoutOpen(true);
            }}
            onExplore={() => handleNavClick('collection')}
            onDetentClick={handleDetentClick}
          />
        </Suspense>
      )}

      {/* Lazy-Mounted 3-Step Express Checkout & Digital Authenticity Certificate */}
      {checkoutOpen && (
        <Suspense fallback={null}>
          <CheckoutModal
            open={checkoutOpen}
            items={cartState.items}
            summary={cartSummary}
            copy={copy.checkout}
            locale={locale}
            currency={currency}
            onClose={() => setCheckoutOpen(false)}
            onOrderConfirmed={() => dispatchCart({ type: 'CLEAR_CART' })}
            onExportCertificateJson={(cert) => handleExportSpecSheet(cert)}
            onDetentClick={handleDetentClick}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
