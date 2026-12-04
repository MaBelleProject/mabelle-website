/**
 * Server-only cached wrappers around storefrontApi using Next.js 16 'use cache' directive.
 *
 * 'use cache' + cacheLife() controls BOTH server-side caching AND the browser Router Cache
 * stale window. During the stale period the browser serves navigations from its own cache
 * with zero server round-trips — this is the fix for repeated GET requests on back-navigation.
 *
 * Errors are caught INSIDE each cache function so they are handled at the 'use cache' boundary.
 * Catching outside (at the call site) does not reliably intercept errors that escape the cache
 * boundary in Next.js 16 with cacheComponents enabled.
 *
 * DO NOT import this file from "use client" components — use storefrontApi from api.ts instead.
 */
import { cacheLife } from 'next/cache';
import { storefrontApi } from './api';

// hours profile: stale=5 min, revalidate=1 hr, expire=1 day
// Use for structural/display data (brands, sections, carousel, settings, gifts, packaging).
async function fetchCarousel() {
  'use cache';
  cacheLife('hours');
  try { return await storefrontApi.carousel(); } catch { return []; }
}

async function fetchPopup() {
  'use cache';
  // No stale window — popup changes should appear within ~30 s of admin save.
  cacheLife({ stale: 0, revalidate: 30, expire: 3600 });
  try { return await storefrontApi.popup(); } catch { return null; }
}

async function fetchBrands() {
  'use cache';
  cacheLife('hours');
  try { return await storefrontApi.brands(); } catch { return []; }
}

async function fetchSections() {
  'use cache';
  cacheLife('hours');
  try { return await storefrontApi.sections(); } catch { return []; }
}

async function fetchSettings() {
  'use cache';
  cacheLife('hours');
  try { return await storefrontApi.settings(); } catch { return null; }
}

async function fetchGifts() {
  'use cache';
  cacheLife('hours');
  try { return await storefrontApi.gifts(); } catch { return []; }
}

async function fetchGift(id: number) {
  'use cache';
  cacheLife('hours');
  return storefrontApi.gift(id);
}

async function fetchGiftCards() {
  'use cache';
  cacheLife('minutes');
  try { return await storefrontApi.giftCards(); } catch { return []; }
}

async function fetchGiftPackaging() {
  'use cache';
  cacheLife('hours');
  try { return await storefrontApi.giftPackaging(); } catch { return []; }
}

// minutes profile: stale=5 min, revalidate=1 min, expire=1 hr
// Reviews change when admin approves/hides — use minutes so changes appear quickly.
async function fetchPublicReviews() {
  'use cache';
  cacheLife('minutes');
  try { return await storefrontApi.publicReviews(); } catch { return []; }
}

async function fetchProductReviews(id: number) {
  'use cache';
  cacheLife('minutes');
  return storefrontApi.productReviews(id);
}

async function fetchGeneralReviews() {
  'use cache';
  cacheLife('minutes');
  try { return await storefrontApi.generalReviews(); } catch { return []; }
}

async function fetchAllProductRatings() {
  'use cache';
  cacheLife('minutes');
  try { return await storefrontApi.allProductRatings(); } catch { return []; }
}

async function fetchCountry(id: number) {
  'use cache';
  cacheLife('hours');
  return storefrontApi.country(id);
}

// profile while keeping stock and pricing acceptably fresh. The cart quote (POST /orders/quote) is
// always live, so customers never check out with stale prices.
// stale=5 min → browser serves navigations from its own cache for 5 min
// revalidate=5 min → Next.js re-fetches from the backend every 5 min
// expire=1 hr → entries are evicted after 1 hr of no traffic
const FIVE_MIN = { stale: 300, revalidate: 300, expire: 3600 } as const;

async function fetchOffers() {
  'use cache';
  cacheLife(FIVE_MIN);
  try { return await storefrontApi.offers(); } catch { return []; }
}

async function fetchBestSellers() {
  'use cache';
  cacheLife(FIVE_MIN);
  try { return await storefrontApi.bestSellers(); } catch { return []; }
}

async function fetchBundles() {
  'use cache';
  cacheLife(FIVE_MIN);
  try { return await storefrontApi.bundles(); } catch { return []; }
}

async function fetchBundle(id: number) {
  'use cache';
  cacheLife(FIVE_MIN);
  return storefrontApi.bundle(id);
}

async function fetchProducts(params?: Parameters<typeof storefrontApi.products>[0]) {
  'use cache';
  cacheLife(FIVE_MIN);
  try { return await storefrontApi.products(params); } catch { return []; }
}

async function fetchProduct(id: number) {
  'use cache';
  cacheLife(FIVE_MIN);
  return storefrontApi.product(id);
}

export const cachedStorefrontApi = {
  carousel: fetchCarousel,
  popup: fetchPopup,
  brands: fetchBrands,
  sections: fetchSections,
  settings: fetchSettings,
  offers: fetchOffers,
  bestSellers: fetchBestSellers,
  bundles: fetchBundles,
  bundle: fetchBundle,
  gifts: fetchGifts,
  gift: fetchGift,
  giftPackaging: fetchGiftPackaging,
  giftCards: fetchGiftCards,
  products: fetchProducts,
  product: fetchProduct,
  country: fetchCountry,
  publicReviews: fetchPublicReviews,
  productReviews: fetchProductReviews,
  generalReviews: fetchGeneralReviews,
  allProductRatings: fetchAllProductRatings,
};
