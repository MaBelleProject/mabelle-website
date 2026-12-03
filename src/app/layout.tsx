import CookieConsent from "@/components/analytics/cookie-consent";
import GoogleAnalytics from "@/components/analytics/google-analytics";
import FeedbackPopup from "@/components/feedback-popup";
import WebsitePopupDisplay from "@/components/website-popup";
import Footer from "@/components/footer";
import Header from "@/components/header";
import MenuSidebar from "@/components/menu-sidebar";
import ScrollToTop from "@/components/scroll-to-top";
import WhatsAppButton from "@/components/whatsapp-button";
import { CartProvider } from "@/context/cart-context";
import { CustomerProvider } from "@/context/customer-context";
import { FavoritesProvider } from "@/context/favorites-context";
import { MenuProvider } from "@/context/menu-context";
import { OffersProvider } from "@/context/offers-context";
import { ProductOriginsProvider } from "@/context/product-origins-context";
import { ProductRatingsProvider } from "@/context/product-ratings-context";
import { ShowStockLeftProvider } from "@/context/settings-context";
import { GA_MEASUREMENT_ID, gtagBootstrapScript } from "@/lib/analytics";
import { cachedStorefrontApi } from "@/lib/cached-storefront";
import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

// The layout uses dynamic client hooks (usePathname in MenuSidebar) — opt out of
// App Shell prerendering validation while retaining 'use cache' stale-based browser caching.
export const instant = false;

// Prevent static prerendering at build time: the layout makes real API calls via
// cachedStorefrontApi, and the backend is not reachable from Vercel's build workers.
// Pages are rendered on first request; 'use cache' in the data-fetch functions still
// caches API responses, so there is no runtime performance regression.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Mabelle Bites",
  description: "Delicious treats and bites, crafted with love.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [brands, settings, sections, offers, products, productRatings, popup] = await Promise.all([
    cachedStorefrontApi.brands().catch(() => []),
    cachedStorefrontApi.settings().catch(() => null),
    cachedStorefrontApi.sections().catch(() => []),
    cachedStorefrontApi.offers().catch(() => []),
    cachedStorefrontApi.products().catch(() => []),
    cachedStorefrontApi.allProductRatings().catch(() => []),
    cachedStorefrontApi.popup().catch(() => null),
  ]);
  const origins = Object.fromEntries(products.filter(p => p.madeIn).map(p => [p.id, p.madeIn]));

  return (
    <html lang="en" className={geist.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){if("scrollRestoration"in history)history.scrollRestoration="manual";function r(){window.scrollTo(0,0);document.documentElement.scrollTop=0;document.body.scrollTop=0;}function guard(){var stopped=false;function stop(){stopped=true;}["touchstart","wheel","mousedown","keydown"].forEach(function(e){window.addEventListener(e,stop,{once:true,passive:true});});var end=Date.now()+3000;(function w(){if(stopped||Date.now()>end)return;if(window.scrollY>0)r();requestAnimationFrame(w);})();[50,100,200,400,800,1600].forEach(function(d){setTimeout(function(){if(!stopped&&window.scrollY>0)r();},d);});}document.addEventListener("DOMContentLoaded",r);window.addEventListener("load",function(){r();guard();});window.addEventListener("beforeunload",r);window.addEventListener("pageshow",function(){r();guard();});})();` }} />
        {/* iOS only: block the pull-to-refresh gesture (a downward pull while the page is already at the top).
            Normal scrolling, scrollable panels, horizontal swipes, pinch-zoom and the reload button are untouched. */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){var ua=navigator.userAgent;if(!(/iP(hone|ad|od)/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)))return;var sX=0,sY=0,lY=0;function scrolledAncestor(el){for(;el&&el!==document.body&&el!==document.documentElement;el=el.parentElement){if(el.scrollTop>0){var o=getComputedStyle(el).overflowY;if(o==="auto"||o==="scroll")return true;}}return false;}document.addEventListener("touchstart",function(e){if(e.touches.length!==1)return;sX=e.touches[0].clientX;sY=lY=e.touches[0].clientY;},{passive:true});document.addEventListener("touchmove",function(e){if(e.touches.length!==1||!e.cancelable)return;var t=e.touches[0],step=t.clientY-lY;lY=t.clientY;if(step<=0)return;if(Math.abs(t.clientX-sX)>Math.abs(t.clientY-sY))return;if(window.scrollY>0)return;var vv=window.visualViewport;if(vv&&vv.offsetTop>0)return;if(scrolledAncestor(e.target))return;e.preventDefault();},{passive:false});})();` }} />
        {GA_MEASUREMENT_ID && <script id="ga4-consent-defaults" dangerouslySetInnerHTML={{ __html: gtagBootstrapScript() }} />}
      </head>
      <body>
        <CartProvider>
          <CustomerProvider>
            <FavoritesProvider>
              <OffersProvider offers={offers}>
                <ProductOriginsProvider origins={origins}>
                  <ProductRatingsProvider ratings={productRatings}>
                    <ShowStockLeftProvider value={settings?.showStockLeft ?? false}>
                      <MenuProvider>
                        <div className="flex min-h-screen">
                          <Suspense fallback={null}><ScrollToTop /></Suspense>
                          <MenuSidebar sections={sections} />
                          <div className="flex-1 min-w-0 flex flex-col" style={{ paddingTop: "max(80px, var(--header-h, 80px))" }}>
                            <Header brands={brands} settings={settings} />
                            <main className="flex-1">{children}</main>
                            <Footer settings={settings} />
                            <WhatsAppButton phoneNumber={settings?.phoneNumber} />
                            <FeedbackPopup />
                            {popup && <WebsitePopupDisplay popup={popup} />}
                            <CookieConsent />
                          </div>
                        </div>
                      </MenuProvider>
                    </ShowStockLeftProvider>
                  </ProductRatingsProvider>
                </ProductOriginsProvider>
              </OffersProvider>
            </FavoritesProvider>
          </CustomerProvider>
        </CartProvider>
        <GoogleAnalytics />
      </body>
    </html>
  );
}
