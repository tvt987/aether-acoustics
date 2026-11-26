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
import { playAluminumDetentClick } from './engines/audioEngine';
import { Header } from './components/Header';
import { MagneticCursor } from './components/MagneticCursor';
import { HeroConfigurator } from './components/HeroConfigurator';
import { CraftMarquee } from './components/CraftMarquee';
import { AcousticAnatomy } from './components/AcousticAnatomy';
import { SpatialAuditionLab } from './components/SpatialAuditionLab';
import { CollectionGallery } from './components/CollectionGallery';
import { ProductQuickView } from './components/ProductQuickView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { Footer } from './components/Footer';

gsap.registerPlugin(ScrollTrigger);

type ThemeMode = 'obsidian' | 'alabaster';

export function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [theme, setTheme] = useState<ThemeMode>('obsidian');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [finishId, setFinishId] = useState<FinishId>('obsidian');
  const [standId, setStandId] = useState<StandId>('isolator');

  const [cartState, dispatchCart] = useReducer(cartReducer, undefined, () =>
    loadCartFromStorage()
  );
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
    const modalActive = bagOpen || checkoutOpen || quickViewState.product !== null;
    if (modalActive) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
  }, [bagOpen, checkoutOpen, quickViewState.product]);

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
        theme={theme}
        onThemeToggle={handleThemeToggle}
        soundEnabled={soundEnabled}
        onSoundToggle={() => {
          const next = !soundEnabled;
          setSoundEnabled(next);
          if (next) playAluminumDetentClick(true, 1.15);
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
          finishId={finishId}
          onFinishChange={setFinishId}
          standId={standId}
          onStandChange={setStandId}
          onAddBespoke={(item) => {
            handleAddToBag(item);
            setBagOpen(true);
          }}
          onDetentClick={handleDetentClick}
        />

        <CraftMarquee items={copy.marquee} />

        <AcousticAnatomy
          copy={copy.anatomy}
          locale={locale}
          theme={theme}
          finishId={finishId}
          standId={standId}
          onDetentClick={handleDetentClick}
        />

        <SpatialAuditionLab
          copy={copy.audition}
          theme={theme}
          onDetentClick={handleDetentClick}
        />

        <CollectionGallery
          copy={copy.collection}
          locale={locale}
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
        onClose={() => setQuickViewState((s) => ({ ...s, product: null }))}
        onAddToBag={(item) => {
          handleAddToBag(item);
          setQuickViewState((s) => ({ ...s, product: null }));
          setBagOpen(true);
        }}
        onDetentClick={handleDetentClick}
      />

      {/* Slide-Over Shopping Bag Drawer */}
      <CartDrawer
        open={bagOpen}
        items={cartState.items}
        summary={cartSummary}
        copy={copy.cart}
        locale={locale}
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
        onClose={() => setCheckoutOpen(false)}
        onOrderConfirmed={() => dispatchCart({ type: 'CLEAR_CART' })}
        onDetentClick={handleDetentClick}
      />
    </div>
  );
}

export default App;
