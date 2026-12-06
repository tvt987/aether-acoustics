import React, { Suspense, lazy, memo, startTransition, useState } from 'react';
import type { CatalogProduct, FinishId } from '../data/catalog';
import type {
  AudioStemId,
  EqBandConfig,
  ListenerPosition,
  RoomMaterialId
} from '../engines/acoustics';
import type { DspProfileId } from '../engines/audioEngine';
import type { CartItem, CartSummary } from '../engines/cart';
import type { OrderCertificate } from '../engines/checkout';
import { toggleCompareSku, type CurrencyCode } from '../engines/commerce';
import type { AutoEqFilter } from '../engines/roomAcousticsEngine';
import type { RoomDimensionsM, SurfaceMaterialId } from '../engines/spatialAcoustics';
import type { CopyBundle, Locale } from '../i18n/copy';
import { AcousticAnatomy } from './AcousticAnatomy';

const RoomAcousticsLab = lazy(() => import('./RoomAcousticsLab'));
const SpeakerPlacementLab = lazy(() => import('./SpeakerPlacementLab'));
const SpatialAuditionLab = lazy(() =>
  import('./SpatialAuditionLab').then((m) => ({ default: m.SpatialAuditionLab }))
);
const CollectionGallery = lazy(() =>
  import('./CollectionGallery').then((m) => ({ default: m.CollectionGallery }))
);
const ProductQuickView = lazy(() =>
  import('./ProductQuickView').then((m) => ({ default: m.ProductQuickView }))
);
const HardwareCompareDrawer = lazy(() =>
  import('./HardwareCompareDrawer').then((m) => ({ default: m.HardwareCompareDrawer }))
);
const CartDrawer = lazy(() =>
  import('./CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const CheckoutModal = lazy(() =>
  import('./CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);

export type WorkbenchSectionTabId =
  | 'anatomy'
  | 'room-acoustics'
  | 'speaker-placement'
  | 'audition'
  | 'collection';

export interface WorkbenchDeepProps {
  activeTab?: WorkbenchSectionTabId;
  onSelectTab?: (tab: WorkbenchSectionTabId) => void;
  copy: CopyBundle;
  locale: Locale;
  currency: CurrencyCode;
  theme: 'obsidian' | 'alabaster';
  finishId: FinishId;
  dspProfile: DspProfileId;
  onDspProfileChange: (p: DspProfileId) => void;
  stemId: AudioStemId;
  onStemChange: (s: AudioStemId) => void;
  eqBands: EqBandConfig[];
  onEqBandsChange: (bands: EqBandConfig[]) => void;
  roomMaterial: RoomMaterialId;
  onRoomMaterialChange: (m: RoomMaterialId) => void;
  listenerPos: ListenerPosition;
  onListenerPosChange: (pos: ListenerPosition) => void;
  speakerToeInDeg: number;
  onSpeakerToeInChange: (deg: number) => void;
  speakerSeparationM: number;
  onSpeakerSeparationChange: (sepM: number) => void;
  hrtfEnabled: boolean;
  onHrtfToggle: () => void;
  roomDimensions: RoomDimensionsM;
  onRoomDimensionsChange: (dim: RoomDimensionsM) => void;
  surfaceMaterialId: SurfaceMaterialId;
  onSurfaceMaterialChange: (id: SurfaceMaterialId) => void;
  ampWatts: number;
  onAmpWattsChange: (watts: number) => void;
  onApplyRoomAutoEq: (filters: AutoEqFilter[]) => void;
  onInspectCutaway3D: () => void;
  compareIds: string[];
  onCompareIdsChange: React.Dispatch<React.SetStateAction<string[]>>;
  compareOpen: boolean;
  onCompareOpenChange: (open: boolean) => void;
  quickViewState: { product: CatalogProduct | null; finish: FinishId };
  onQuickViewChange: React.Dispatch<
    React.SetStateAction<{ product: CatalogProduct | null; finish: FinishId }>
  >;
  bagOpen: boolean;
  onBagOpenChange: (open: boolean) => void;
  checkoutOpen: boolean;
  onCheckoutOpenChange: (open: boolean) => void;
  cartItems: CartItem[];
  cartSummary: CartSummary;
  onAddToBag: (item: Omit<CartItem, 'quantity'>) => void;
  onCartIncrement: (lineId: string) => void;
  onCartDecrement: (lineId: string) => void;
  onCartRemove: (lineId: string) => void;
  onApplyVoucher: (code: string) => void;
  onRemoveVoucher: () => void;
  onClearCart: () => void;
  onExportSpecSheet: (cert?: OrderCertificate | null) => void;
  onExploreCollection: () => void;
  onDetentClick: (pitch?: number) => void;
}

export const WorkbenchDeep: React.FC<WorkbenchDeepProps> = memo(function WorkbenchDeep({
  activeTab: controlledTab,
  onSelectTab,
  copy,
  locale,
  currency,
  theme,
  finishId,
  dspProfile,
  onDspProfileChange,
  stemId,
  onStemChange,
  eqBands,
  onEqBandsChange,
  roomMaterial,
  onRoomMaterialChange,
  listenerPos,
  onListenerPosChange,
  speakerToeInDeg,
  onSpeakerToeInChange,
  speakerSeparationM,
  onSpeakerSeparationChange,
  hrtfEnabled,
  onHrtfToggle,
  roomDimensions,
  onRoomDimensionsChange,
  surfaceMaterialId,
  onSurfaceMaterialChange,
  ampWatts,
  onAmpWattsChange,
  onApplyRoomAutoEq,
  onInspectCutaway3D,
  compareIds,
  onCompareIdsChange,
  compareOpen,
  onCompareOpenChange,
  quickViewState,
  onQuickViewChange,
  bagOpen,
  onBagOpenChange,
  checkoutOpen,
  onCheckoutOpenChange,
  cartItems,
  cartSummary,
  onAddToBag,
  onCartIncrement,
  onCartDecrement,
  onCartRemove,
  onApplyVoucher,
  onRemoveVoucher,
  onClearCart,
  onExportSpecSheet,
  onExploreCollection,
  onDetentClick
}) {
  const [internalTab, setInternalTab] = useState<WorkbenchSectionTabId>('anatomy');
  const activeTab = controlledTab ?? internalTab;

  const handleSelect = (next: WorkbenchSectionTabId) => {
    onDetentClick(1.04);
    startTransition(() => {
      if (onSelectTab) {
        onSelectTab(next);
      } else {
        setInternalTab(next);
      }
    });
  };

  const tabs: ReadonlyArray<{ id: WorkbenchSectionTabId; label: string }> = [
    { id: 'anatomy', label: copy.nav.anatomy },
    { id: 'room-acoustics', label: copy.nav.roomPhysics },
    { id: 'speaker-placement', label: copy.nav.placementCad },
    { id: 'audition', label: copy.nav.audition },
    { id: 'collection', label: copy.nav.collection }
  ];

  return (
    <>
      <div id="workbench-deep-anchor" className="min-h-[1480px]">
        <div className="border-b border-hairline bg-[var(--bg-secondary)]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-8">
            <span className="font-mono-tech text-[10px] font-semibold tracking-[0.2em] text-[var(--accent-vermilion)] uppercase">
              {locale === 'vi'
                ? 'TỔ HỢP KỸ THUẬT ÂM HỌC & BỘ SƯU TẬP'
                : 'ACOUSTIC ENGINEERING WORKBENCH & ATELIER'}
            </span>
            <div
              role="tablist"
              aria-label={locale === 'vi' ? 'Chuyên mục âm học' : 'Acoustic engineering modules'}
              className="flex flex-wrap items-center gap-1.5"
            >
              {tabs.map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`workbench-tab-${tab.id}`}
                    onClick={() => handleSelect(tab.id)}
                    className={`rounded-full border px-3.5 py-1.5 font-mono-tech text-[11px] font-semibold tracking-[0.08em] uppercase transition-colors ${
                      isSelected
                        ? 'border-[var(--surface-inverse)] bg-[var(--surface-inverse)] text-[var(--text-inverse)]'
                        : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="min-h-[1400px] border-b border-hairline py-20 text-center font-mono-tech text-xs tracking-widest text-[var(--text-muted)] uppercase">
              {locale === 'vi'
                ? 'Đang mở chuyên mục đo kiểm âm học...'
                : 'Loading Acoustic Engineering Module...'}
            </div>
          }
        >
          {activeTab === 'anatomy' && (
            <AcousticAnatomy
              copy={copy.anatomy}
              locale={locale}
              finishId={finishId}
              onInspectCutaway3D={onInspectCutaway3D}
              onDetentClick={onDetentClick}
            />
          )}

          {activeTab === 'room-acoustics' && (
            <RoomAcousticsLab
              locale={locale}
              theme={theme}
              onApplyAutoEq={onApplyRoomAutoEq}
              onDetentClick={onDetentClick}
            />
          )}

          {activeTab === 'speaker-placement' && (
            <SpeakerPlacementLab
              locale={locale}
              theme={theme}
              onDetentClick={onDetentClick}
            />
          )}

          {activeTab === 'audition' && (
            <SpatialAuditionLab
              copy={copy.audition}
              locale={locale}
              currency={currency}
              theme={theme}
              dspProfile={dspProfile}
              onDspProfileChange={onDspProfileChange}
              stemId={stemId}
              onStemChange={onStemChange}
              eqBands={eqBands}
              onEqBandsChange={onEqBandsChange}
              roomMaterial={roomMaterial}
              onRoomMaterialChange={onRoomMaterialChange}
              listenerPos={listenerPos}
              onListenerPosChange={onListenerPosChange}
              speakerToeInDeg={speakerToeInDeg}
              onSpeakerToeInChange={onSpeakerToeInChange}
              speakerSeparationM={speakerSeparationM}
              onSpeakerSeparationChange={onSpeakerSeparationChange}
              hrtfEnabled={hrtfEnabled}
              onHrtfToggle={onHrtfToggle}
              roomDimensions={roomDimensions}
              onRoomDimensionsChange={onRoomDimensionsChange}
              surfaceMaterialId={surfaceMaterialId}
              onSurfaceMaterialChange={onSurfaceMaterialChange}
              ampWatts={ampWatts}
              onAmpWattsChange={onAmpWattsChange}
              onDetentClick={onDetentClick}
            />
          )}

          {activeTab === 'collection' && (
            <CollectionGallery
              copy={copy.collection}
              locale={locale}
              currency={currency}
              compareIds={compareIds}
              onToggleCompare={(pid) =>
                onCompareIdsChange((prev) => toggleCompareSku(prev, pid).ids)
              }
              onOpenCompare={() => onCompareOpenChange(true)}
              onQuickView={(product, fin) => onQuickViewChange({ product, finish: fin })}
              onAddToBag={onAddToBag}
              onDetentClick={onDetentClick}
            />
          )}
        </Suspense>
      </div>

      <Suspense fallback={null}>
        {quickViewState.product !== null && (
          <ProductQuickView
            product={quickViewState.product}
            initialFinish={quickViewState.finish}
            copy={copy.quickView}
            locale={locale}
            currency={currency}
            onClose={() => onQuickViewChange((s) => ({ ...s, product: null }))}
            onAddToBag={(item) => {
              onAddToBag(item);
              onQuickViewChange((s) => ({ ...s, product: null }));
              onBagOpenChange(true);
            }}
            onDetentClick={onDetentClick}
          />
        )}

        {compareOpen && (
          <HardwareCompareDrawer
            open={compareOpen}
            compareIds={compareIds}
            copy={copy.compare}
            locale={locale}
            currency={currency}
            onClose={() => onCompareOpenChange(false)}
            onAddSku={(pid) => onCompareIdsChange((prev) => toggleCompareSku(prev, pid).ids)}
            onRemoveSku={(pid) => onCompareIdsChange((prev) => prev.filter((id) => id !== pid))}
            onClearAll={() => onCompareIdsChange([])}
            onLoadPresetTrio={() =>
              onCompareIdsChange(['aether-one', 'aether-arc', 'aether-dac-01'])
            }
            onAddToBag={onAddToBag}
            onDetentClick={onDetentClick}
          />
        )}

        {bagOpen && (
          <CartDrawer
            open={bagOpen}
            items={cartItems}
            summary={cartSummary}
            copy={copy.cart}
            locale={locale}
            currency={currency}
            onClose={() => onBagOpenChange(false)}
            onIncrement={onCartIncrement}
            onDecrement={onCartDecrement}
            onRemove={onCartRemove}
            onApplyVoucher={onApplyVoucher}
            onRemoveVoucher={onRemoveVoucher}
            onProceedCheckout={() => {
              onBagOpenChange(false);
              onCheckoutOpenChange(true);
            }}
            onExplore={onExploreCollection}
            onDetentClick={onDetentClick}
          />
        )}

        {checkoutOpen && (
          <CheckoutModal
            open={checkoutOpen}
            items={cartItems}
            summary={cartSummary}
            copy={copy.checkout}
            locale={locale}
            currency={currency}
            onClose={() => onCheckoutOpenChange(false)}
            onOrderConfirmed={onClearCart}
            onExportCertificateJson={onExportSpecSheet}
            onDetentClick={onDetentClick}
          />
        )}
      </Suspense>
    </>
  );
});

export default WorkbenchDeep;
