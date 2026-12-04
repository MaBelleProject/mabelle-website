"use client";

import { productKey, useCart } from "@/context/cart-context";
import { useCustomer } from "@/context/customer-context";
import { useFavorites } from "@/context/favorites-context";
import { useOffers } from "@/context/offers-context";
import { useProductRatings } from "@/context/product-ratings-context";
import { useShowStockLeft } from "@/context/settings-context";
import type { Product } from "@/lib/api";
import { fileUrl } from "@/lib/api";
import { listedOriginalPrice } from "@/lib/format";
import { offerBadge, offersForProduct } from "@/lib/offers";
import { AlertTriangle, Heart, Minus, Plus, ShoppingCart, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import CountryFlag from "./country-flag";

interface ProductCardProps { product: Product; compact?: boolean; }

function computeDisplay(product: Product): { price: number; originalPrice: number | null } {
  const price = parseFloat(product.sellingPrice);
  const listed = listedOriginalPrice(product);
  if (listed !== null) return { price, originalPrice: listed };
  const discPct = parseFloat(product.discountPercentage ?? "0");
  if (discPct > 0) {
    const originalPrice = price / (1 - discPct / 100);
    return { price, originalPrice };
  }
  return { price, originalPrice: null };
}

export default function ProductCard({ product, compact = false }: ProductCardProps) {
  const { items, add, update, maxQtyFor, stockLeft } = useCart();
  const { customer } = useCustomer();
  const { isFavorite, toggle } = useFavorites();
  // Highest-priority offer aimed at this product (store-wide offers are shown in the offers panel instead).
  const offer = offersForProduct(useOffers(), product.id, true)[0];
  const rating = useProductRatings().get(product.id);
  const imgUrl = fileUrl(product.imageUrl);
  const { price, originalPrice } = computeDisplay(product);
  const outOfStock = product.quantity <= 0;
  // "Only X left" is switched on/off for the whole website in the dashboard settings.
  const showLeft = useShowStockLeft() && !outOfStock;
  const isFav = isFavorite(product.id);

  const cartItem = items.find(i => i.key === productKey(product.id));
  const qty = cartItem?.quantity ?? 0;
  // Bundles / gifts in the cart may already take some of this product's stock.
  const noneLeft = stockLeft(product.id, product.quantity) <= 0;

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (outOfStock || noneLeft) return;
    add({ productId: product.id, productCode: product.code, productName: product.name, unitPrice: price, imageUrl: product.imageUrl, maxQty: product.quantity });
  };

  const handleDecrease = (e: React.MouseEvent) => {
    e.preventDefault();
    update(productKey(product.id), qty - 1);
  };

  const handleIncrease = (e: React.MouseEvent) => {
    e.preventDefault();
    update(productKey(product.id), qty + 1);
  };

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!customer) return;
    toggle(product.id);
  };

  return (
    <Link
      href={`/product/${product.id}`}
      className="group flex flex-col bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition border border-[var(--sage-light)]"
    >
      {/* Image */}
      <div className="relative aspect-square bg-[var(--cream)] overflow-hidden">
        {imgUrl ? (
          <Image
            src={imgUrl}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-stone-300 text-5xl">🍬</div>
        )}
        {outOfStock && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <span className="bg-white/90 text-stone-700 text-xs font-semibold px-3 py-1 rounded-full">Out of Stock</span>
          </div>
        )}
        {!outOfStock && (originalPrice || offer) && (
          <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
            {originalPrice && <span className="bg-[var(--brand)] text-white text-[11px] font-bold px-2 py-0.5 rounded-full">SALE</span>}
            {offer && (
              <span title={offer.name} className="bg-[var(--sage-light)] text-[var(--sage)] text-[11px] font-bold px-2 py-0.5 rounded-full uppercase">
                {offerBadge(offer)}
              </span>
            )}
          </div>
        )}
        {qty > 0 && (
          <span className="absolute top-2 right-2 bg-[var(--brand)] text-white text-[11px] font-bold px-2 py-0.5 rounded-full">{qty}</span>
        )}
        {customer && (
          <button
            onClick={handleFavorite}
            className="absolute bottom-2 right-2 z-10 w-7 h-7 rounded-full bg-white/90 flex items-center justify-center shadow-sm hover:scale-110 transition-transform"
            aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
          >
            <Heart className={`w-3.5 h-3.5 transition-colors ${isFav ? "fill-[var(--brand)] text-[var(--brand)]" : "text-stone-400"}`} />
          </button>
        )}
      </div>

      {/* Info */}
      <div className={`${compact ? "p-2 gap-1" : "p-2.5 gap-1"} flex flex-col flex-1`}>
        <div className="flex items-start gap-1.5 min-h-[2rem]">
          <h3 className="flex-1 min-w-0 text-sm font-semibold text-stone-800 line-clamp-2 leading-snug min-h-[2rem]">{product.name}</h3>
          <CountryFlag country={product.madeIn} className="mt-[3px] w-4 h-3" />
        </div>
        {/* Always reserve space for the offer line so all cards share the same height */}
        <p className={`text-xs font-medium line-clamp-1 ${offer ? "text-[var(--sage)]" : "invisible select-none"}`} aria-hidden={!offer || undefined}>
          🎁 {offer ? offer.name : "offer placeholder"}
        </p>

        {/* Always reserve space for stock warning so card heights stay uniform */}
        <div className={`flex items-center gap-1 text-xs font-medium ${showLeft ? "text-[var(--brand)]" : "invisible select-none"}`} aria-hidden={!showLeft || undefined}>
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Only {product.quantity} left</span>
        </div>

        <div className="flex items-center justify-between gap-2 mt-auto">
          <div className="flex items-baseline gap-2">
            {originalPrice ? (
              <>
                <span className="text-[var(--brand)] font-bold text-base">${price.toFixed(2)}</span>
                <span className="text-stone-400 text-sm line-through">${originalPrice.toFixed(2)}</span>
              </>
            ) : (
              <span className="text-stone-800 font-bold text-base">${price.toFixed(2)}</span>
            )}
          </div>
          {rating && rating.totalRatings > 0 && (
            <div className="flex items-center gap-0.5 shrink-0">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span className="text-xs font-medium text-stone-600">{Number(rating.averageRating).toFixed(1)}</span>
            </div>
          )}
        </div>

        {/* Cart control */}
        {qty > 0 ? (
          <div className="flex items-center justify-between mt-1">
            <div className="flex items-center gap-1 bg-[var(--sage-light)] rounded-full p-0.5">
              <button onClick={handleDecrease} className="w-7 h-7 rounded-full bg-white shadow flex items-center justify-center hover:bg-[var(--brand-light)] transition" aria-label="Decrease">
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-6 text-center text-sm font-semibold">{qty}</span>
              <button
                onClick={handleIncrease}
                disabled={qty >= maxQtyFor(productKey(product.id))}
                className="w-7 h-7 rounded-full bg-[var(--brand)] text-white shadow flex items-center justify-center hover:bg-[var(--brand-dark)] transition disabled:opacity-40"
                aria-label="Increase"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
            <span className="text-xs text-stone-500 font-medium">${(price * qty).toFixed(2)}</span>
          </div>
        ) : (
          <button
            onClick={handleAdd}
            disabled={outOfStock || noneLeft}
            className="flex items-center justify-center gap-2 w-full py-1.5 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-dark)] text-white text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed mt-1"
          >
            <ShoppingCart className="w-4 h-4" />
            {outOfStock ? "Unavailable" : "Add to Cart"}
          </button>
        )}
      </div>
    </Link>
  );
}
