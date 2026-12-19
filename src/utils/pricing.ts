import type { Product, ProductSizeOption } from '../types/market';

/**
 * Returns the standalone final price of a size option.
 * Compatible with legacy Firestore records that stored `priceDelta`.
 */
export function getSizePrice(size?: ProductSizeOption | null): number {
  if (!size) return 0;
  if (typeof size.price === 'number' && Number.isFinite(size.price) && size.price >= 0) {
    return size.price;
  }
  if (
    typeof size.priceDelta === 'number' &&
    Number.isFinite(size.priceDelta) &&
    size.priceDelta >= 0
  ) {
    return size.priceDelta;
  }
  return 0;
}

export function hasProductSizes(product?: Pick<Product, 'sizes'> | null): boolean {
  return Boolean(product?.sizes && product.sizes.length > 0);
}

export function getMinSizePrice(sizes?: ProductSizeOption[] | null): number {
  if (!sizes || sizes.length === 0) return 0;
  let min = Infinity;
  for (const sz of sizes) {
    const val = getSizePrice(sz);
    if (val < min) min = val;
  }
  return Number.isFinite(min) ? Math.max(0, min) : 0;
}

export function getProductDisplayPrice(
  product: Pick<Product, 'price' | 'sizes'>
): { price: number; isStartingFrom: boolean } {
  if (hasProductSizes(product)) {
    return {
      price: getMinSizePrice(product.sizes),
      isStartingFrom: true,
    };
  }
  return {
    price: Math.max(0, Number(product.price) || 0),
    isStartingFrom: false,
  };
}

/**
 * Computes unit price for a product selection.
 * - Sized products use the selected size's standalone price + extras (never adding product.price).
 * - Non-sized products use product.price + extras.
 */
export function computeUnitPrice(
  product: Pick<Product, 'price' | 'sizes'>,
  selectedSize?: ProductSizeOption | null,
  extrasTotal = 0
): number {
  const safeExtras = Math.max(0, Number(extrasTotal) || 0);
  if (hasProductSizes(product)) {
    if (!selectedSize) return safeExtras;
    return Math.max(0, getSizePrice(selectedSize) + safeExtras);
  }
  return Math.max(0, (Number(product.price) || 0) + safeExtras);
}

export function normalizeSizeOption(size: ProductSizeOption): ProductSizeOption {
  const finalPrice = Math.min(100000, Math.max(0, getSizePrice(size)));
  return {
    id: size.id,
    label: size.label.trim().slice(0, 60),
    price: finalPrice,
    priceDelta: finalPrice,
  };
}
