import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Eye, Plus } from 'lucide-react';
import {
  CATALOG_PRODUCTS,
  FINISH_OPTIONS,
  type CatalogProduct,
  type FinishId,
  type ProductCategory
} from '../data/catalog';
import type { CopyBundle, Locale } from '../i18n/copy';
import { formatCurrencyUsd } from '../engines/configurator';
import type { CartItem } from '../engines/cart';
import { ProductArtwork } from './ProductArtwork';

type SortOrder = 'featured' | 'price-asc' | 'price-desc';

interface CollectionGalleryProps {
  copy: CopyBundle['collection'];
  locale: Locale;
  onQuickView: (product: CatalogProduct, finishId: FinishId) => void;
  onAddToBag: (item: Omit<CartItem, 'quantity'>) => void;
  onDetentClick: (pitch?: number) => void;
}

function getEffectiveProductPrice(product: CatalogProduct, finishId: FinishId): number {
  if (product.id === 'aether-one') {
    return FINISH_OPTIONS[finishId].basePriceOne;
  }
  const finish = FINISH_OPTIONS[finishId];
  return product.basePrice + (finish.priceDelta > 0 ? Math.round(finish.priceDelta * 0.4) : 0);
}

export const CollectionGallery: React.FC<CollectionGalleryProps> = ({
  copy,
  locale,
  onQuickView,
  onAddToBag,
  onDetentClick
}) => {
  const [category, setCategory] = useState<ProductCategory>('all');
  const [sort, setSort] = useState<SortOrder>('featured');
  const [selectedFinishes, setSelectedFinishes] = useState<Record<string, FinishId>>(() =>
    Object.fromEntries(CATALOG_PRODUCTS.map((p) => [p.id, p.defaultFinish]))
  );
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  const visibleProducts = useMemo(() => {
    const filtered =
      category === 'all'
        ? [...CATALOG_PRODUCTS]
        : CATALOG_PRODUCTS.filter((p) => p.category === category);

    if (sort === 'price-asc') {
      filtered.sort(
        (a, b) =>
          getEffectiveProductPrice(a, selectedFinishes[a.id] ?? a.defaultFinish) -
          getEffectiveProductPrice(b, selectedFinishes[b.id] ?? b.defaultFinish)
      );
    } else if (sort === 'price-desc') {
      filtered.sort(
        (a, b) =>
          getEffectiveProductPrice(b, selectedFinishes[b.id] ?? b.defaultFinish) -
          getEffectiveProductPrice(a, selectedFinishes[a.id] ?? a.defaultFinish)
      );
    }
    return filtered;
  }, [category, sort, selectedFinishes]);

  const categories: { id: ProductCategory; label: string }[] = [
    { id: 'all', label: copy.categories.all },
    { id: 'speakers', label: copy.categories.speakers },
    { id: 'personal', label: copy.categories.personal },
    { id: 'studio', label: copy.categories.studio },
    { id: 'accessories', label: copy.categories.accessories }
  ];

  const handleCardAdd = (product: CatalogProduct) => {
    onDetentClick(1.2);
    const fin = selectedFinishes[product.id] ?? product.defaultFinish;
    const unitPrice = getEffectiveProductPrice(product, fin);
    onAddToBag({
      lineId: `${product.id}::${fin}`,
      productId: product.id,
      code: product.code,
      name: product.name,
      finishId: fin,
      unitPrice
    });

    setAddedIds((prev) => ({ ...prev, [product.id]: true }));
    window.setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [product.id]: false }));
    }, 1500);
  };

  return (
    <section id="collection" className="relative border-b border-hairline py-20 sm:py-28">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        {/* Section Header */}
        <div className="mb-10 grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-vermilion)]" />
              <span className="font-mono-tech text-[11px] tracking-[0.22em] text-[var(--text-muted)] uppercase">
                {copy.eyebrow}
              </span>
            </div>
            <h2 className="font-display text-3xl leading-[1.04] font-bold tracking-[-0.025em] sm:text-5xl">
              <span>{copy.title} </span>
              <span className="font-editorial font-normal italic text-[var(--accent-brass)]">
                {copy.titleItalic}
              </span>
            </h2>
          </div>

          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base lg:col-span-5">
            {copy.subtitle}
          </p>
        </div>

        {/* Filter Tabs + Sort Bar */}
        <div className="mb-10 flex flex-col gap-4 border-y border-hairline py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Product categories">
            {categories.map((cat) => {
              const active = cat.id === category;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    onDetentClick(1.0);
                    setCategory(cat.id);
                  }}
                  className={`rounded-full border px-4 py-1.5 text-xs font-medium tracking-[0.1em] uppercase transition-all ${
                    active
                      ? 'border-[var(--surface-inverse)] bg-[var(--surface-inverse)] text-[var(--text-inverse)]'
                      : 'border-hairline text-[var(--text-secondary)] hover:border-hairline-strong hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <label
              htmlFor="collection-sort-select"
              className="font-mono-tech text-[10px] tracking-[0.18em] text-[var(--text-muted)] uppercase"
            >
              {copy.sortLabel}
            </label>
            <select
              id="collection-sort-select"
              value={sort}
              onChange={(e) => {
                onDetentClick(1.05);
                setSort(e.target.value as SortOrder);
              }}
              className="rounded-full border border-hairline bg-[var(--bg-card)] px-3.5 py-1.5 font-mono-tech text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-vermilion)]"
            >
              <option value="featured">{copy.sortOptions.featured}</option>
              <option value="price-asc">{copy.sortOptions.priceAsc}</option>
              <option value="price-desc">{copy.sortOptions.priceDesc}</option>
            </select>
          </div>
        </div>

        {/* 6 Curated Hardware SKU Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {visibleProducts.map((product) => {
            const activeFinish = selectedFinishes[product.id] ?? product.defaultFinish;
            const finishObj = FINISH_OPTIONS[activeFinish];
            const effectivePrice = getEffectiveProductPrice(product, activeFinish);
            const isAdded = Boolean(addedIds[product.id]);

            return (
              <article
                key={product.id}
                data-product-card={product.id}
                className="surface-card group flex flex-col justify-between overflow-hidden rounded-2xl border border-hairline transition-all duration-300 hover:border-hairline-strong hover:shadow-[var(--shadow-ambient)]"
              >
                {/* Artwork Stage */}
                <div className="surface-stage relative overflow-hidden border-b border-hairline px-6 pt-5 pb-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[var(--text-muted)]">
                      {product.code}
                    </span>
                    {product.badgeEn && (
                      <span className="font-mono-tech rounded-full border border-hairline bg-[var(--bg-glass)] px-2.5 py-0.5 text-[9px] font-semibold tracking-[0.16em] text-[var(--accent-brass)] uppercase backdrop-blur-sm">
                        {locale === 'en' ? product.badgeEn : product.badgeVi}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onDetentClick(1.08);
                      onQuickView(product, activeFinish);
                    }}
                    data-cursor="quickview"
                    className="mt-2 block h-56 w-full transition-transform duration-500 ease-out group-hover:scale-[1.035] focus:outline-none"
                    aria-label={`${copy.quickView} ${product.name}`}
                  >
                    <ProductArtwork productId={product.id} finishId={activeFinish} />
                  </button>

                  {/* Interactive Finish Swatches */}
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {product.availableFinishes.map((fid) => {
                        const fo = FINISH_OPTIONS[fid];
                        const isSelected = fid === activeFinish;
                        return (
                          <button
                            key={fid}
                            type="button"
                            onClick={() => {
                              onDetentClick(1.02);
                              setSelectedFinishes((prev) => ({ ...prev, [product.id]: fid }));
                            }}
                            title={locale === 'en' ? fo.nameEn : fo.nameVi}
                            aria-label={`${product.name} ${fo.nameEn}`}
                            className={`h-5 w-5 rounded-full border transition-all ${
                              isSelected
                                ? 'scale-110 border-[var(--accent-vermilion)] ring-2 ring-[var(--accent-vermilion)]/35'
                                : 'border-white/25 opacity-75 hover:opacity-100'
                            }`}
                            style={{
                              background: `linear-gradient(135deg, ${fo.svg.bodyLight}, ${fo.swatchHex} 60%, ${fo.svg.bodyDark})`
                            }}
                          />
                        );
                      })}
                    </div>
                    <span className="font-mono-tech text-[10px] tracking-[0.12em] text-[var(--text-muted)]">
                      {locale === 'en' ? finishObj.nameEn : finishObj.nameVi}
                    </span>
                  </div>
                </div>

                {/* Spec Summary & Actions */}
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-xl font-bold tracking-[-0.01em]">
                        {product.name}
                      </h3>
                      <span className="font-mono-tech text-lg font-semibold">
                        {formatCurrencyUsd(effectivePrice)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[var(--accent-brass)]">
                      {locale === 'en' ? product.taglineEn : product.taglineVi}
                    </p>
                    <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {locale === 'en' ? product.descriptionEn : product.descriptionVi}
                    </p>

                    <div className="mt-4 grid grid-cols-2 gap-2 border-t border-hairline pt-3.5 font-mono-tech text-[10px]">
                      <div>
                        <span className="block text-[9px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
                          BANDWIDTH
                        </span>
                        <span className="mt-0.5 block text-[var(--text-primary)]">
                          {product.frequencyRange}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] tracking-[0.16em] text-[var(--text-muted)] uppercase">
                          DISTORTION / MASS
                        </span>
                        <span className="mt-0.5 block text-[var(--text-primary)]">
                          {product.weightKg} · {product.thd}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Buttons */}
                  <div className="mt-6 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-quick-view-btn={product.id}
                      onClick={() => {
                        onDetentClick(1.08);
                        onQuickView(product, activeFinish);
                      }}
                      data-cursor="quickview"
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-hairline px-4 py-2.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--text-primary)] uppercase transition-colors hover:border-hairline-strong"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{copy.quickView}</span>
                    </button>

                    <button
                      type="button"
                      data-add-bag-btn={product.id}
                      onClick={() => handleCardAdd(product)}
                      data-cursor="addtobag"
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface-inverse)] px-4 py-2.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--text-inverse)] uppercase transition-all hover:opacity-95 active:scale-[0.98]"
                    >
                      {isAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                          <span>{copy.added}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5 text-[var(--accent-vermilion)]" />
                          <span>{copy.addToBag}</span>
                          <ArrowUpRight className="h-3 w-3 opacity-60" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
