import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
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
  buildCollectorSpecSheet,
  downloadJsonFile,
  toggleCompareSku,
  type CurrencyCode
} from './engines/commerce';
import type { OrderCertificate } from './engines/checkout';
import type { StudioLightingMoodId } from './components/AetherStage3D';
import { Header } from './components/Header';
import { MagneticCursor } from './components/MagneticCursor';
import { HeroConfigurator } from './components/HeroConfigurator';
import { CraftMarquee } from './components/CraftMarquee';
import { AcousticAnatomy } from './components/AcousticAnatomy';
import { SpatialAuditionLab } from './components/SpatialAuditionLab';
import { CollectionGallery } from './components/CollectionGallery';
import { ProductQuickView } from './components/ProductQuickView';
import { HardwareCompareDrawer } from './components/HardwareCompareDrawer';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { Footer } from './components/Footer';

gsap.registerPlugin(ScrollTrigger);

type ThemeMode = 'obsidian' | 'alabaster';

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

  // Acoustic, HRTF Radar & Room Calibration Lab state (v3.0 Audiophile Pro)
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

  // Sync Lenis smooth inertial scrolling with GSAP ScrollTrigger
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.12,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4
    });
    lenisRef.current = lenis;

    lenis.on('scroll', () => {
      ScrollTrigger.update();
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    });

    const rafCb = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(rafCb);
    gsap.ticker.lagSmoothing(0);

    const onNativeScroll = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };
    window.addEventListener('scroll', onNativeScroll, { passive: true });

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

      if (
        typeof document.startViewTransition === 'function' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        document.startViewTransition(() => {
          flushSync(() => {
            setTheme(nextTheme);
          });
          document.documentElement.setAttribute('data-theme', nextTheme);
        });
      } else {
        setTheme(nextTheme);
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
        target.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [handleDetentClick]
  );

  const handleAddToBag = useCallback((item: Omit<CartItem, 'quantity'>) => {
    dispatchCart({ type: 'ADD_ITEM', item });
    setBagPulseKey((k) => k + 1);
  }, []);

  const handleToggleCompare = useCallback((productId: string) => {
    setCompareIds((prev) => toggleCompareSku(prev, productId).ids);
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
        : `aether-one-${finishId}-spec-sheet-v3.json`;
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
      <MagneticCursor copy={copy.cursor} />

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
        />

        <CraftMarquee items={copy.marquee} />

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
      </main>

      <Footer copy={copy.footer} />

      {/* Product Detail Quick-View Drawer */}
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

      {/* Side-by-Side Hardware Comparison Drawer (up to 3 SKUs) */}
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
        onLoadPresetTrio={() => setCompareIds(['aether-one', 'aether-arc', 'aether-dac-01'])}
        onAddToBag={handleAddToBag}
        onDetentClick={handleDetentClick}
      />

      {/* Slide-Over Shopping Bag Drawer */}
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

      {/* 3-Step Express Checkout & Digital Authenticity Certificate */}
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
    </div>
  );
}

export default App;
