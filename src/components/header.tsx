"use client";

import { useCart } from "@/context/cart-context";
import { useCustomer } from "@/context/customer-context";
import { useFavorites } from "@/context/favorites-context";
import { useMenu } from "@/context/menu-context";
import type { Brand, Settings } from "@/lib/api";
import { fileUrl } from "@/lib/api";
import Image from "next/image";
import { Heart, Menu, Search, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

interface HeaderProps {
  brands: Brand[];
  settings: Settings | null;
}

export default function Header({ brands: _brands, settings }: HeaderProps) {
  const { count } = useCart();
  const { toggle, open } = useMenu();
  const { customer } = useCustomer();
  const { count: favCount } = useFavorites();
  const headerRef = useRef<HTMLElement>(null);
  // The header is fixed, so the page below it is pushed down by its real height (--header-h, see the layout).
  // iOS can make it taller than the usual 80px (text size, toolbars), which used to hide the top of the page.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    // Rounded up and only written when it really changes, so the page never shifts by a fraction of a pixel mid-scroll
    let last = "";
    const set = () => {
      const h = `${Math.ceil(el.offsetHeight)}px`;
      if (h !== last) { last = h; document.documentElement.style.setProperty("--header-h", h); }
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    window.addEventListener("pageshow", set);
    window.addEventListener("orientationchange", set);
    return () => { ro.disconnect(); window.removeEventListener("pageshow", set); window.removeEventListener("orientationchange", set); };
  }, []);
  const logoUrl = settings?.companyLogo ? fileUrl(settings.companyLogo) : undefined;

  // Solid white instead of white/95 + backdrop-blur (looks the same): on iOS a fixed element with
  // backdrop-filter (plus the old translateZ hack) is repainted late while the page scrolls, so the
  // content just under the header was clipped / covered during the scroll.
  return (
    <header ref={headerRef} className="fixed top-0 left-0 right-0 w-full z-40 bg-white border-b border-[var(--sage-light)] shadow-sm">
      <div className="max-w-7xl mx-auto px-2 sm:px-4">
        <div className="relative flex items-center justify-between py-4">
          {/* Left: menu + search icons — hidden while sidebar is open (X inside sidebar handles close) */}
          <div className={`flex items-center gap-1 transition-opacity duration-200 ${open ? "opacity-0 pointer-events-none" : ""}`}>
            <button
              className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-[var(--sage-light)] transition"
              onClick={toggle}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              href="/products"
              className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-[var(--sage-light)] transition"
              aria-label="Search products"
            >
              <Search className="w-5 h-5" />
            </Link>
          </div>

          {/* Logo — absolutely centered */}
          <Link href="/" className="absolute left-1/2 -translate-x-1/2">
            {logoUrl ? (
              // CSS sets the height (80px) and lets the width follow the logo's own aspect ratio. width/height are
              // the logo's ratio at 2× (retina) size, so both rendered sides scale together (no Next.js
              // "width or height modified, but not the other" warning) and the box keeps its shape while loading.
              <Image src={logoUrl} alt={settings?.companyName ?? "Mabelle Bites"} width={184} height={160} className="h-20 w-auto object-contain" priority />
            ) : (
              <span className="text-2xl font-bold text-[var(--brand-dark)]">
                {settings?.companyName ?? "Mabelle Bites"}
              </span>
            )}
          </Link>

          {/* Right: greeting + favorites + cart */}
          <div className="flex items-center gap-2">
            {customer && (
              <span className="hidden sm:block text-sm text-stone-500">
                Hello, <span className="font-semibold text-stone-800">{customer.name.split(" ")[0]}</span>
              </span>
            )}
            {customer && (
              <Link href="/favorites" className="relative flex items-center justify-center w-10 h-10 rounded-full hover:bg-[var(--sage-light)] transition" aria-label="My favorites">
                <Heart className={`w-5 h-5 transition-colors ${favCount > 0 ? "fill-[var(--brand)] text-[var(--brand)]" : "text-stone-700"}`} />
                {favCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center bg-[var(--brand)] text-white text-[10px] font-bold rounded-full px-1">
                    {favCount > 99 ? "99+" : favCount}
                  </span>
                )}
              </Link>
            )}
            <Link href="/cart" className="relative flex items-center justify-center w-10 h-10 rounded-full hover:bg-[var(--sage-light)] transition">
              <ShoppingCart className="w-5 h-5 text-stone-700" />
              {count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center bg-[var(--brand)] text-white text-[10px] font-bold rounded-full px-1">
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
