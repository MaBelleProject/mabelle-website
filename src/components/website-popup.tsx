"use client";

import type { WebsitePopup } from "@/lib/api";
import { fileUrl } from "@/lib/api";
import { useCustomer } from "@/context/customer-context";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

const STORAGE_KEY = "mabelle_popup_seen";
const SESSION_KEY = "mabelle_popup_session";

/** Module-level guard: set to true only after the popup has fully committed to showing.
 *  Prevents it from re-appearing on client-side navigation (layout never unmounts). */
let shownThisLoad = false;

function shouldShowPopup(frequency: string): boolean {
  if (shownThisLoad) return false;
  if (frequency === "every_visit") return true;
  if (frequency === "per_session") {
    try { return !sessionStorage.getItem(SESSION_KEY); } catch { return true; }
  }
  if (frequency === "per_visitor") {
    try { return !localStorage.getItem(STORAGE_KEY); } catch { return true; }
  }
  return false;
}

function markShown(frequency: string) {
  shownThisLoad = true;
  try {
    if (frequency === "per_session") sessionStorage.setItem(SESSION_KEY, "1");
    if (frequency === "per_visitor") localStorage.setItem(STORAGE_KEY, "1");
  } catch {}
}

function audienceAllowed(audienceType: string | null, isGuest: boolean, frequency: string): boolean {
  // every_visit always reaches guests regardless of audience targeting
  if (frequency === "every_visit") return true;
  if (audienceType === "logged_in_only" && isGuest) return false;
  if (audienceType === "guests_only" && !isGuest) return false;
  return true;
}

export default function WebsitePopupDisplay({ popup }: { popup: WebsitePopup }) {
  const router = useRouter();
  const { customer, customerReady } = useCustomer();
  const [inDom, setInDom] = useState(false);
  const [visible, setVisible] = useState(false);
  // True once the delayed timer has actually fired — survives Strict Mode cleanup.
  const committed = useRef(false);

  const frequency = popup.displayFrequency;

  useEffect(() => {
    // For non-every_visit frequencies, wait until we know the customer state.
    if (frequency !== "every_visit" && !customerReady) return;
    if (!popup.imageUrl || !shouldShowPopup(frequency)) return;
    if (!audienceAllowed(popup.audienceType, !customer, frequency)) return;

    setInDom(true);

    const t = setTimeout(() => {
      committed.current = true;
      markShown(popup.displayFrequency);
      setVisible(true);
    }, 650);

    return () => {
      clearTimeout(t);
      // If the timer hadn't fired yet (e.g. React Strict Mode double-invoke in dev),
      // roll back the DOM insertion so the second run starts clean.
      if (!committed.current) setInDom(false);
    };
  }, [popup.imageUrl, frequency, popup.audienceType, customer, customerReady]);

  const close = () => {
    setVisible(false);
    setTimeout(() => setInDom(false), 350);
  };

  const handleImageClick = () => {
    if (!popup.destinationType) return;
    switch (popup.destinationType) {
      case "bundles_page": router.push("/bundles"); break;
      case "gifts_page": router.push("/gifts"); break;
      case "products_page": router.push("/products"); break;
      case "product": if (popup.destinationId) router.push(`/product/${popup.destinationId}`); break;
      case "section": if (popup.destinationId) router.push(`/products?sectionId=${popup.destinationId}`); break;
      case "category": if (popup.destinationId) router.push(`/brand/${popup.destinationId}`); break;
      case "section_group": if (popup.customUrl) router.push(`/section/${popup.customUrl}`); break;
      case "url": if (popup.customUrl) window.open(popup.customUrl, "_blank", "noopener,noreferrer"); break;
    }
    close();
  };

  if (!inDom) return null;

  const clickable = !!popup.destinationType;
  const imgUrl = fileUrl(popup.imageUrl) ?? popup.imageUrl;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`}
      style={{ backgroundColor: "rgba(0,0,0,0.65)" }}
      onClick={close}
      aria-modal="true"
      role="dialog"
      aria-label="Promotional popup"
    >
      <div
        className={`relative w-full max-w-sm sm:max-w-md transition-all duration-300 ${visible ? "opacity-100 scale-100" : "opacity-0 scale-90"}`}
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={close}
          className="absolute -top-3 -right-3 z-10 w-9 h-9 flex items-center justify-center bg-white rounded-full shadow-lg text-slate-600 hover:text-slate-900 hover:scale-110 transition-all focus:outline-none focus:ring-2 focus:ring-indigo-400"
          aria-label="Close popup"
        >
          <X className="w-4 h-4" />
        </button>

        <div
          className={`relative w-full rounded-2xl overflow-hidden shadow-2xl ${clickable ? "cursor-pointer" : ""}`}
          style={{ aspectRatio: "1 / 1" }}
          onClick={clickable ? handleImageClick : undefined}
          role={clickable ? "button" : undefined}
          tabIndex={clickable ? 0 : undefined}
          onKeyDown={clickable ? (e) => { if (e.key === "Enter" || e.key === " ") handleImageClick(); } : undefined}
        >
          <Image
            src={imgUrl}
            alt="Promotional popup"
            fill
            sizes="(max-width: 640px) calc(100vw - 2rem), 448px"
            className="object-cover"
            priority
          />
        </div>
      </div>
    </div>
  );
}
