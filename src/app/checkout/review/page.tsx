import { cachedStorefrontApi } from "@/lib/cached-storefront";
import ReviewPage from "./review-page";

// Settings are fetched server-side (cached) so the client component does not need to make
// a browser request to /api/storefront/settings on every checkout review page mount.
export default async function Page() {
  const settings = await cachedStorefrontApi.settings().catch(() => null);
  const defaultDeliveryCharge = settings?.deliveryCharge ? parseFloat(settings.deliveryCharge) : 0;
  return <ReviewPage defaultDeliveryCharge={defaultDeliveryCharge} />;
}
