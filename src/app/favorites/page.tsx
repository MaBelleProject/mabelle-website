import { cachedStorefrontApi } from "@/lib/cached-storefront";
import FavoritesContent from "./favorites-content";

// Products are loaded server-side (cached) and passed as props, avoiding a
// client-side /api/storefront/products browser request on every page mount.
export default async function FavoritesPage() {
  const products = await cachedStorefrontApi.products().catch(() => []);
  return <FavoritesContent products={products} />;
}
