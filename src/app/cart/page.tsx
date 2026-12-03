"use client";

import OfferPicker, { RecommendedBadge } from "@/components/offer-picker";
import { cartItemHref, useCart } from "@/context/cart-context";
import { hasFreeDelivery, useCustomer } from "@/context/customer-context";
import { fileUrl, storefrontApi, type StorefrontDeliveryCity } from "@/lib/api";
import { useCartQuote } from "@/lib/use-cart-quote";
import { Minus, Plus, ShoppingBag, Star, Tag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { trackViewCart } from "@/lib/analytics";
import BackButton from "@/components/back-button";

export default function CartPage() {
  const { items, update, maxQtyFor, remove, subtotal, selectedOfferId, selectOffer, promoPicked, selectPromo, cartReady } = useCart();
  const { customer, customerReady } = useCustomer();
  const [deliveryCities, setDeliveryCities] = useState<StorefrontDeliveryCity[]>([]);

  useEffect(() => {
    storefrontApi.deliveryCities().then(setDeliveryCities).catch(() => {});
  }, []);

  // Look up the delivery fee for the customer's saved city (if logged in with a saved city).
  const customerCity = customer?.city ?? null;
  const cityRecord = customerCity
    ? deliveryCities.find(c => c.name.toLowerCase() === customerCity.toLowerCase())
    : null;
  const knownDeliveryFee = cityRecord?.deliveryFee ? parseFloat(cityRecord.deliveryFee) : null;

  const { quote } = useCartQuote(items, {
    customerId: customer?.id,
    selectedOfferId,
    promoPicked,
    skip: !customerReady,
    city: customerCity ?? undefined,
  });

  // GA4 view_cart, once per visit to the cart page (after the saved cart has loaded).
  const viewCartSent = useRef(false);
  useEffect(() => {
    if (!cartReady || viewCartSent.current || items.length === 0) return;
    viewCartSent.current = true;
    trackViewCart(items);
  }, [cartReady, items]);

  if (items.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="mb-8">
          <BackButton />
        </div>
        <div className="text-center py-16">
          <ShoppingBag className="w-16 h-16 text-stone-200 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-stone-700 mb-2">Your cart is empty</h2>
          <p className="text-stone-400 text-sm mb-6">Add some delicious treats to get started!</p>
          <Link href="/" className="inline-block px-6 py-2.5 bg-[var(--brand)] text-white font-semibold rounded-full hover:bg-[var(--brand-dark)] transition">
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  const isNonProfit = customer?.isNonProfit === true;
  // Free-delivery customers (every non-profit one too) pay no delivery; the server quote has the final say.
  const freeDelivery = quote?.freeDelivery ?? hasFreeDelivery(customer);
  const shownSubtotal = quote?.subtotal ?? subtotal;
  // Delivery is kept outside the order's net total; the total to pay is netTotal + delivery left after offers.
  const delivery = quote && !freeDelivery ? quote.deliveryCharge : (knownDeliveryFee ?? 0);
  const deliveryDue = freeDelivery ? 0 : (quote ? quote.deliveryDue : (knownDeliveryFee ?? 0));
  // City is "known" only when there's an actual location to price delivery for.
  // !!quote alone is not enough — a guest quote is fetched without a city and falls back to the settings charge.
  const cityKnown = freeDelivery || knownDeliveryFee !== null || (!!quote && customerCity !== null);
  const total = !cityKnown
    ? shownSubtotal
    : quote
      ? freeDelivery ? quote.totalDue - quote.deliveryDue : quote.totalDue
      : subtotal + (freeDelivery ? 0 : (knownDeliveryFee ?? 0));
  const itemOffers = quote?.offers.filter(o => o.offerType !== "free_delivery") ?? [];
  const deliveryOffer = quote?.offers.find(o => o.offerType === "free_delivery");
  const recommendedId = quote?.availableOffers.find(o => o.recommended)?.offerId;
  const availablePoints = quote?.availablePoints ?? 0;
  const pointsValue = Math.floor(availablePoints / (quote?.pointsPerDollar ?? 20) * 100) / 100;
  const showPoints = !!customer && !isNonProfit && availablePoints > 0;

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <BackButton />
        <h1 className="text-2xl font-bold text-stone-800">Your Cart</h1>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Items */}
        <div className="md:col-span-2 flex flex-col gap-3">
          {items.map((item, idx) => {
            const imgUrl = fileUrl(item.imageUrl);
            const unitPrice = quote?.items[idx]?.unitPrice ?? item.unitPrice;
            // Stock is shared by every line that uses a product (products, bundles, gifts)
            const maxQty = maxQtyFor(item.key);
            return (
              <div key={item.key} className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 bg-white rounded-2xl p-4 border border-[var(--sage-light)] shadow-sm">
                {/* Image + Info row */}
                <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[var(--cream)] shrink-0">
                    {imgUrl ? (
                      <img src={imgUrl} alt={item.productName} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-2xl">{item.itemType === "gift" ? "🎁" : "🍬"}</div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    {item.itemType !== "product" && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--brand)]">{item.itemType}</span>
                    )}
                    <div className="flex items-start gap-1.5">
                      <Link href={cartItemHref(item)} className="min-w-0 text-sm font-semibold text-stone-800 hover:text-[var(--brand)] transition break-words">
                        {item.productName}
                      </Link>
                    </div>
                    {/* Bundle / gift contents, box and message are shown in full, however long */}
                    {item.contents?.length ? <p className="text-xs text-stone-500 mt-0.5 whitespace-normal break-words">{item.contents.join(" · ")}</p> : null}
                    {item.packagingName && <p className="text-xs text-stone-500 break-words">Packaging: {item.packagingName}</p>}
                    {item.giftMessage && <p className="text-xs text-stone-400 italic whitespace-pre-line break-words">"{item.giftMessage}"</p>}
                    <p className="text-xs text-stone-400 mt-0.5">${unitPrice.toFixed(2)} each</p>
                    {item.quantity > maxQty && (
                      <p className="text-xs text-red-500 mt-0.5">
                        {maxQty > 0 ? `Only ${maxQty} available with the rest of your cart` : "Not enough stock left with the rest of your cart"}
                      </p>
                    )}
                  </div>
                </div>

                {/* Qty + Total + Remove row */}
                <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4 sm:shrink-0">
                  {/* Qty controls */}
                  <div className="flex items-center gap-1 bg-[var(--sage-light)] rounded-full p-1">
                    <button onClick={() => update(item.key, item.quantity - 1)} className="w-7 h-7 rounded-full bg-white flex items-center justify-center shadow hover:bg-[var(--cream)] transition" aria-label="Decrease">
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold">{item.quantity}</span>
                    <button
                      onClick={() => update(item.key, item.quantity + 1)}
                      disabled={item.quantity >= maxQty}
                      className="w-7 h-7 rounded-full bg-[var(--brand)] text-white flex items-center justify-center shadow hover:bg-[var(--brand-dark)] transition disabled:opacity-40"
                      aria-label="Increase"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Total */}
                  <span className="text-sm font-bold text-stone-800 w-16 text-right shrink-0">
                    ${(quote?.items[idx]?.totalPrice ?? unitPrice * item.quantity).toFixed(2)}
                  </span>

                  {/* Remove */}
                  <button onClick={() => remove(item.key)} className="text-stone-300 hover:text-red-400 transition" aria-label="Remove">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <div className="bg-white rounded-2xl border border-[var(--sage-light)] shadow-sm p-6 h-fit sticky top-24">
          <h2 className="font-bold text-stone-800 mb-4">Order Summary</h2>
          <div className="flex justify-between text-sm text-stone-600 mb-3">
            <span>Subtotal</span>
            <span>${shownSubtotal.toFixed(2)}</span>
          </div>
          {!!quote?.clientDiscountAmount && (
            <div className="flex justify-between text-sm text-green-600 mb-3">
              <span className="flex items-center gap-1"><Tag className="w-3.5 h-3.5" /> Customer Discount ({quote.clientDiscountPercentage}%)</span>
              <span>-${quote.clientDiscountAmount.toFixed(2)}</span>
            </div>
          )}
          <OfferPicker quote={quote} onSelectOffer={selectOffer} onSelectPromo={selectPromo} />
          {quote && quote.promoCode && quote.promoApplied && quote.promoCodeAmount > 0 && (
            <div className="mb-3">
              <div className="flex justify-between text-sm text-green-600">
                <span className="flex items-center gap-1"><Tag className="w-3.5 h-3.5" /> {quote.promoIsFamily ? "Family discount" : "Promo"} ({quote.promoCode})</span>
                <span>-${quote.promoCodeAmount.toFixed(2)}</span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">Promo code is not applicable to bundles.</p>
            </div>
          )}
          {itemOffers.map(o => (
            <div key={o.offerId} className="mb-3">
              <div className="flex justify-between text-sm text-green-600">
                <span className="flex items-center gap-1 min-w-0"><Tag className="w-3.5 h-3.5 shrink-0" /> {o.offerName}{recommendedId === o.offerId && <RecommendedBadge />}</span>
                <span>-${o.discountAmount.toFixed(2)}</span>
              </div>
              {quote?.promoCode && !quote.promoApplied && (
                <p className="text-xs text-stone-400 mt-0.5">Promo code {quote.promoCode} isn&apos;t applied — only one discount per order.</p>
              )}
            </div>
          ))}
          <div className={`flex ${cityKnown ? "justify-between" : "flex-col gap-0.5"} text-sm text-stone-400 mb-6`}>
            <span>
              Delivery
              {freeDelivery && <span className="text-green-600"> · {isNonProfit ? "Non-profit" : "Free delivery"}</span>}
              {!freeDelivery && deliveryOffer && <span className="text-green-600"> · {deliveryOffer.offerName}{recommendedId === deliveryOffer.offerId && <RecommendedBadge />}</span>}
            </span>
            {cityKnown ? (
              <span>
                {freeDelivery
                  ? delivery > 0
                    ? <><span className="line-through mr-1">${delivery.toFixed(2)}</span><span className="text-green-600">Free</span></>
                    : <span className="text-green-600">Free</span>
                  : deliveryDue < delivery
                    ? <><span className="line-through mr-1">${delivery.toFixed(2)}</span><span className="text-green-600">{deliveryDue > 0 ? `$${deliveryDue.toFixed(2)}` : "Free"}</span></>
                    : delivery > 0 ? `$${delivery.toFixed(2)}` : "Free"}
              </span>
            ) : (
              <span className="text-xs">Delivery fee will be calculated based on your location.</span>
            )}
          </div>
          {showPoints && (
            <div className="mb-6 text-sm">
              <p className="flex items-center gap-1.5 font-medium text-amber-700">
                <Star className="w-3.5 h-3.5" /> {availablePoints} pts available (${pointsValue.toFixed(2)})
              </p>
              <p className="text-xs text-stone-400 mt-1">Points and promo codes are applied when placing your order.</p>
            </div>
          )}
          <div className="flex justify-between font-bold text-stone-800 text-base border-t border-[var(--sage-light)] pt-4 mb-6">
            <span>{cityKnown ? "Total" : "Subtotal"}</span>
            <span>${total.toFixed(2)}</span>
          </div>
          <Link
            href="/checkout"
            className="block text-center w-full py-3 bg-[var(--brand)] hover:bg-[var(--brand-dark)] text-white font-semibold rounded-full transition"
          >
            Continue to Order →
          </Link>
          <Link href="/" className="block text-center text-sm text-stone-400 hover:text-[var(--brand)] mt-3 transition">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
