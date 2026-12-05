import React from 'react';
import type { CatalogProduct, FinishId } from '../data/catalog';
import type { AudioStemId, EqBandConfig, ListenerPosition, RoomMaterialId } from '../engines/acoustics';
import type { DspProfileId } from '../engines/audioEngine';
import type { CartItem, CartSummary } from '../engines/cart';
import type { OrderCertificate } from '../engines/checkout';
import { toggleCompareSku, type CurrencyCode } from '../engines/commerce';
import type { AutoEqFilter } from '../engines/roomAcousticsEngine';
import type { RoomDimensionsM, SurfaceMaterialId } from '../engines/spatialAcoustics';
import type { CopyBundle, Locale } from '../i18n/copy';
import { AcousticAnatomy } from './AcousticAnatomy';
import { CartDrawer } from './CartDrawer';
import { CheckoutModal } from './CheckoutModal';
import { CollectionGallery } from './CollectionGallery';
import { HardwareCompareDrawer } from './HardwareCompareDrawer';
import { ProductQuickView } from './ProductQuickView';
import RoomAcousticsLab from './RoomAcousticsLab';
import { SpatialAuditionLab } from './SpatialAuditionLab';
import SpeakerPlacementLab from './SpeakerPlacementLab';

export interface WorkbenchDeepProps {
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

export const WorkbenchDeep: React.FC<WorkbenchDeepProps> = ({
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
}) => {
  return (
    <>
      <div className="cv-auto">
        <AcousticAnatomy
          copy={copy.anatomy}
          locale={locale}
          finishId={finishId}
          onInspectCutaway3D={onInspectCutaway3D}
          onDetentClick={onDetentClick}
        />

        <RoomAcousticsLab
          locale={locale}
          theme={theme}
          onApplyAutoEq={onApplyRoomAutoEq}
          onDetentClick={onDetentClick}
        />

        <SpeakerPlacementLab
          locale={locale}
          theme={theme}
          onDetentClick={onDetentClick}
        />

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

        <CollectionGallery
          copy={copy.collection}
          locale={locale}
          currency={currency}
          compareIds={compareIds}
          onToggleCompare={(pid) => onCompareIdsChange((prev) => toggleCompareSku(prev, pid).ids)}
          onOpenCompare={() => onCompareOpenChange(true)}
          onQuickView={(product, fin) => onQuickViewChange({ product, finish: fin })}
          onAddToBag={onAddToBag}
          onDetentClick={onDetentClick}
        />
      </div>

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
    </>
  );
};

export default WorkbenchDeep;
