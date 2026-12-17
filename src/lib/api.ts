// Server components call the backend directly; browser code goes through /api/storefront/*.
const SERVER_BASE = process.env.API_URL;
const CLIENT_BASE = "/api/storefront";

export const fileUrl = (path?: string | null): string | undefined =>
  !path ? undefined : /^https?:/.test(path) ? path : `${process.env.NEXT_PUBLIC_API_URL}${path}`;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function readError(res: Response): Promise<string> {
  const text = await res.text();
  try {
    const body = JSON.parse(text);
    const m = body.message;
    return Array.isArray(m) ? m.join(", ") : (m ?? text);
  } catch { return text || res.statusText; }
}

// ─── Customer auth token ──────────────────────────────────────────────────────
// Loaded from localStorage on browser startup; updated on login/logout.

let _customerToken: string | null = null;

if (typeof window !== "undefined") {
  try {
    const raw = localStorage.getItem("mabelle_customer");
    if (raw) { const p = JSON.parse(raw); if (p?.customerToken) _customerToken = p.customerToken; }
  } catch {}
}

export function setCustomerToken(token: string | null) { _customerToken = token; }

/** Browser-only: the shared delivery-city request (see storefrontApi.deliveryCities). */
let _deliveryCities: Promise<StorefrontDeliveryCity[]> | null = null;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const isServer = typeof window === "undefined";

  const headers: Record<string, string> = { ...(init?.headers as Record<string, string>) };
  if (!(init?.body instanceof FormData)) headers["Content-Type"] = "application/json";
  if (!isServer && _customerToken) {
    headers["Authorization"] = `Bearer ${_customerToken}`;
  }

  const base = isServer ? `${SERVER_BASE}/storefront` : CLIENT_BASE;
  const res = await fetch(`${base}${path}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    // Token expired or invalid — clear the session so the user is sent back to login.
    if (!isServer && res.status === 401 && _customerToken && path.startsWith("/customers/")) {
      _customerToken = null;
      try { localStorage.removeItem("mabelle_customer"); } catch {}
      window.dispatchEvent(new Event("customer-session-expired"));
    }
    throw new ApiError(res.status, await readError(res));
  }
  const text = await res.text();
  if (!text.trim()) return null as T;
  return JSON.parse(text) as T;
}

// ─── Types ────────────────────────────────────────────────────────────────────

/** A "Made In" country; isoCode gives the flag, flagImageUrl is an uploaded one for countries without a code. */
export interface OriginCountry { id: number; name: string; isoCode: string | null; flagImageUrl: string | null; }

export interface CarouselSlide {
  id: number; position: number; isActive: boolean;
  imageUrl: string; title?: string | null; description?: string | null; buttonText?: string | null;
  destinationType?: string | null; destinationId?: number | null;
  createdAt: string; updatedAt: string;
}

export interface WebsitePopup {
  id: number; title: string | null; position: number; isActive: boolean; imageUrl: string;
  displayFrequency: string; audienceType: string | null;
  startDate: string | null; endDate: string | null;
  destinationType: string | null; destinationId: number | null;
  customUrl: string | null; updatedAt: string;
}

export interface Subsection { id: number; sectionId: number; code: string; name: string; imageUrl?: string | null; }
export interface Section { id: number; categoryId: number; code: string; name: string; imageUrl?: string | null; displayOrder: number; subsections: Subsection[]; }
export interface Brand { id: number; code: string; name: string; imageUrl?: string | null; displayOrder: number; sections: Section[]; }

/** A website section: every brand's section with the same code, shown together. */
export interface SectionGroup {
  code: string; name: string; imageUrl?: string | null;
  displayOrder: number;
  sectionIds: number[];
  brands: { id: number; name: string }[];
  subsections: Subsection[];
}

export interface Product {
  id: number; code: string; name: string; description?: string | null; remarkToCustomer?: string | null;
  status: string; categoryId?: number | null; sectionId?: number | null; subsectionId?: number | null;
  color: string; weightGrams?: string | null; productLenght?: string | null; height?: string | null; width?: string | null;
  sellingPrice: string; originalPrice?: string | null; imageUrl?: string | null; shelfLife?: string | null; shelfLifeUnit?: string | null;
  suitableAgeValue?: number | null; suitableAgeUnit?: string | null;
  material?: string | null; addOn?: string | null; madeIn: string;
  discountPercentage: string;
  quantity: number; createdAt: string; updatedAt: string;
}

export interface ProductDetail extends Product {
  categoryName?: string | null; sectionName?: string | null; subsectionName?: string | null;
  sectionCode?: string | null;
  ingredients: { id: number; name: string; percentage: string; displayPercentage: boolean }[];
  specifications: {
    id: number; name: string; specType: 'boolean' | 'numeric' | 'text';
    unit?: string | null; valueBoolean?: boolean | null; valueNumeric?: string | null; valueText?: string | null;
  }[];
}

export interface StorefrontDeliveryCity { name: string; deliveryFee: string | null; zoneName: string | null; }

export interface SavedAddress {
  id: number;
  customerId: number;
  name: string | null;
  phone: string | null;
  address: string;
  city: string;
  floor: string | null;
  notes: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  id: number | null; projectId: number;
  companyName: string | null; slogan: string | null; companyLogo: string | null;
  companyDescription: string | null; phoneNumber: string | null;
  instagramQrCode: string | null; whatsappQrCode: string | null; instagramPage: string | null; deliveryCharge: string | null; updatedAt: string | null;
  /** Show "Only X left" on product cards and pages (set in the dashboard). */
  showStockLeft?: boolean;
  /** Loyalty points worth $1 off an order (set in the dashboard). */
  pointsPerDollarDiscount?: number;
}

/** A gift card image uploaded in the dashboard; the customer's message is written on it. */
export interface GiftCard { id: number; name: string; imageUrl?: string | null; }

export interface PromoCode {
  id: number; code: string; isActive: boolean; welcomePromo: boolean;
  promoDiscountPercentage: string; promoDiscountAmount: string;
  condition?: string | null; categoryId?: number | null; sectionId?: number | null; subsectionId?: number | null;
}

export interface BundleReplacementProduct {
  productId: number; code: string; name: string; sellingPrice: string; imageUrl?: string | null; status: string; stock: number;
}

export interface BundleItem {
  id: number; productId: number; quantity: number;
  productCode: string; productName: string; sellingPrice: string; imageUrl?: string | null; stock: number;
  /** Products the customer may substitute for this item. */
  replacements: BundleReplacementProduct[];
}

/** A fixed set of products sold together at one price; customers can swap items with allowed replacements. */
export interface Bundle {
  id: number; code: string; name: string; description?: string | null; imageUrl?: string | null;
  price: string; items: BundleItem[];
  /** The contents at their own prices (to show the saving). */
  itemsValue: string;
  /** How many can be ordered with the current stock. */
  available: number;
}

export interface GiftProduct {
  id: number; code: string; name: string; sellingPrice: string; imageUrl?: string | null; status: string; stock: number;
}

export interface GiftSlot {
  id: number; productId: number; quantity: number;
  product: GiftProduct;
}

/** A predefined gift idea; customers use it as a starting point and freely add/remove/swap products. */
export interface GiftPackage {
  id: number; code: string; name: string; description?: string | null; imageUrl?: string | null;
  items: GiftSlot[];
  /** Price of the default contents (packaging not included). */
  defaultPrice: string;
}

export interface GiftPackaging {
  id: number; name: string; imageUrl?: string | null; price: string;
  /** What non-profit customers pay; null = same as price. */
  cost?: string | null;
  /** Boxes in stock; may be ≤ 0 (out of stock) but customers can still select and order them. */
  stock: number;
}

export interface Offer {
  id: number; name: string; description?: string | null;
  offerType: 'buy_x_get_y' | 'free_delivery' | 'fixed_discount' | 'percentage_discount';
  appliesToAll: boolean; productIds: number[];
  products: { id: number; code: string; name: string }[];
  minOrderAmount: string; minQuantity: number;
  buyQuantity: number | null; getQuantity: number | null;
  discountAmount: string; discountPercentage: string;
  startDate: string | null; endDate: string | null;
  /** Can be combined with promo codes. */
  combinable: boolean;
  combinableWithOffers: boolean;
  combinableWithBundles: boolean;
  /** 1 = highest priority (0 = not set, ranks last); only the highest-priority applicable offer is applied. API returns offers in this order. */
  priority: number;
}

export interface CustomerOrderItem {
  id: number;
  itemType: 'product' | 'bundle' | 'gift';
  productId: number | null;
  bundleId: number | null;
  giftPackageId: number | null;
  productCode: string;
  productName: string;
  unitPrice: string;
  quantity: number;
  totalPrice: string;
  imageUrl?: string | null;
}

export interface CustomerOrderFreeGift {
  id: number;
  productId: number | null;
  productName: string;
  quantity: number;
  imageUrl?: string | null;
}

export interface CustomerOrder {
  id: number;
  orderNumber: string;
  orderDate: string;
  status: string;
  paymentMethod: string;
  address: string | null;
  phoneNumber: string | null;
  subtotal: string;
  promoCodeAmount: string;
  deliveryCharge: string;
  deliveryDiscountAmount: string;
  deliveryDue: string;
  netTotal: string;
  totalDue: string;
  offerDiscountAmount: string;
  loyaltyPointsUsed: number;
  loyaltyDiscountAmount: string;
  loyaltyPointsEarned: number;
  clientDiscountAmount: string;
  orderDiscountAmount: string;
  feedbackSubmitted: boolean;
  items: CustomerOrderItem[];
  /** Products the shop added for free (no price). */
  freeGifts?: CustomerOrderFreeGift[];
  offers: { offerName: string; discountAmount: string }[];
  createdAt: string;
}

/** A customer's order with the details the printable voucher needs. */
export interface CustomerOrderDetail extends Omit<CustomerOrder, "items" | "offers" | "feedbackSubmitted"> {
  customerName: string | null; customerCode: string | null; customerEmail: string | null; promoCode: string | null;
  deliveryCompany: string | null; remark: string | null;
  deductionAmount: string; additionalCharge: string;
  items: (CustomerOrderItem & {
    productDiscountper: string; productDiscountamount: string; remark: string | null;
    packagingName: string | null; packagingPrice: string; giftMessage: string | null;
    components: { productName: string; quantity: number; unitPrice: string }[];
  })[];
  offers: { offerName: string; offerType: Offer['offerType']; discountAmount: string }[];
}

export interface FeedbackProduct {
  productId: number;
  productName: string;
  productImageUrl: string | null;
}

export interface ProductFeedbackRating {
  productId: number;
  productName: string;
  productImageUrl?: string | null;
  rating: number;
  comment?: string | null;
}

export interface OrderFeedback {
  id: number;
  orderId: number;
  overallRating: number;
  writtenFeedback: string | null;
  submittedAt: string;
  productRatings: (ProductFeedbackRating & { id: number; feedbackId: number })[];
}

export interface PublicReview {
  id: number;
  overallRating: number;
  writtenFeedback: string | null;
  submittedAt: string;
  displayName: string;
}

export interface GeneralReview {
  id: number;
  rating: number;
  reviewText: string | null;
  submittedAt: string;
  displayName: string;
}

export interface MyGeneralReview {
  id: number;
  rating: number;
  reviewText: string | null;
  status: string;
  submittedAt: string;
}

export interface ProductRatingInfo {
  averageRating: number | null;
  totalRatings: number;
  reviews: { id: number; rating: number; comment: string | null; submittedAt: string; displayName: string }[];
}

/** One cart line as the order API expects it. */
export type OrderLine =
  | { itemType?: 'product'; productId: number; productCode: string; productName: string; unitPrice: number; quantity: number }
  | { itemType: 'bundle'; bundleId: number; quantity: number; bundleSelections?: { bundleItemId: number; productId: number }[] }
  | {
    itemType: 'gift';
    /** The gift idea this was based on (null / omitted for "Create Your Own"). */
    giftPackageId?: number | null;
    quantity: number;
    /** The products the customer chose — any product at any quantity. */
    giftSelections: { productId: number; quantity: number }[];
    packagingId: number | null; giftMessage?: string;
  };

/** Server pricing of a cart: offers applied, bundle / gift prices as they will be charged. */
export interface OrderQuote {
  /** The customer never pays delivery (deliveryCharge is 0). */
  freeDelivery?: boolean;
  items: { itemType: string; productName: string; unitPrice: number; quantity: number; totalPrice: number }[];
  subtotal: number; promoCodeAmount: number;
  /** The signed-in customer's predefined Customer Discount (% of the subtotal) and its amount; 0 when they have none. */
  clientDiscountPercentage?: number; clientDiscountAmount?: number;
  /** Code of the promo the server applied (also the family promo added automatically) and whether it is the family one. */
  promoCode?: string | null; promoIsFamily?: boolean;
  /** false when the applied offer rules the promo code out; promoNote says why it was limited or not used. */
  promoApplied: boolean; promoNote: string | null;
  offerDiscountAmount: number; deliveryDiscountAmount: number;
  /** Points actually redeemed (limited to the balance and the order total) and their discount. */
  loyaltyPointsUsed: number; loyaltyDiscountAmount: number;
  /** The most points this order can redeem now, the customer's balance, and points per $1. */
  maxRedeemablePoints: number; availablePoints: number; pointsPerDollar: number;
  totalCharges: number; netTotal: number;
  /** Delivery is outside netTotal; totalDue = netTotal + deliveryDue is what the customer pays. */
  deliveryCharge: number; deliveryDue: number; totalDue: number;
  /** The offer applied (at most one: offers never stack, nor combine with a promo code). */
  offers: { offerId: number; offerName: string; offerType: Offer['offerType']; discountAmount: number }[];
  /**
   * Every offer the cart qualifies for, default main offer (highest priority) first; the customer may pick the main
   * one. `recommended` marks the biggest actual saving.
   */
  availableOffers: { offerId: number; offerName: string; offerType: Offer['offerType']; priority: number; discountAmount: number; recommended: boolean }[];
  /** Which single discount is applied: one offer, the promo code, or none. */
  selectedDiscount: 'offer' | 'promo' | 'none';
  /** The promo code as a discount option next to the offers (null when no code is in use). */
  promoOption: { code: string; isFamily: boolean; discountAmount: number; recommended: boolean; selected: boolean } | null;
}

export interface LoyaltySummary {
  availablePoints: number;
  pointsPerDollar: number;
  /** Dollar value of the available points. */
  availableValue: number;
  totalEarned: number;
  totalRedeemed: number;
  history: {
    id: number; type: 'earned' | 'redeemed'; points: number; amount: string;
    /** No longer counts (the order was cancelled, edited or is no longer delivered). */
    isReversed: boolean; createdAt: string; orderId: number; orderNumber: string;
  }[];
}

// ─── API calls ────────────────────────────────────────────────────────────────

export const storefrontApi = {
  carousel: () => request<CarouselSlide[]>('/carousel'),
  popup: () => request<WebsitePopup | null>('/popup'),
  brands: () => request<Brand[]>('/brands'),
  sections: () => request<SectionGroup[]>('/sections'),
  bestSellers: () => request<Product[]>('/products/best-sellers'),
  products: (params?: { search?: string; categoryId?: number; sectionId?: number; subsectionId?: number; sectionCode?: string; countryId?: number }) => {
    const qs = new URLSearchParams(
      Object.entries(params ?? {})
        .filter(([, v]) => v !== undefined && v !== '')
        .map(([k, v]) => [k, String(v)]),
    ).toString();
    return request<Product[]>(`/products${qs ? `?${qs}` : ''}`);
  },
  product: (id: number) => request<ProductDetail>(`/products/${id}`),
  country: (id: number) => request<OriginCountry>(`/countries/${id}`),
  bundles: () => request<Bundle[]>('/bundles'),
  bundle: (id: number) => request<Bundle>(`/bundles/${id}`),
  gifts: () => request<GiftPackage[]>('/gifts'),
  gift: (id: number) => request<GiftPackage>(`/gifts/${id}`),
  giftPackaging: () => request<GiftPackaging[]>('/gifts/packaging'),
  giftCards: () => request<GiftCard[]>('/gifts/cards'),
  offers: () => request<Offer[]>('/offers'),
  quote: (data: { customerId?: number; procodeId?: number; selectedOfferId?: number; selectedDiscount?: 'offer' | 'promo'; loyaltyPointsUsed?: number; city?: string; items: OrderLine[] }) =>
    request<OrderQuote>('/orders/quote', { method: 'POST', body: JSON.stringify(data) }),
  settings: () => request<Settings | null>('/settings'),
  deliveryCities: () => {
    // The city list rarely changes: the browser asks once per page session and shares that request with every
    // dropdown (cart, checkout, signup, addresses). A failed request is forgotten so the next call retries.
    if (typeof window === 'undefined') return request<StorefrontDeliveryCity[]>('/delivery-cities');
    if (!_deliveryCities) {
      _deliveryCities = request<StorefrontDeliveryCity[]>('/delivery-cities');
      _deliveryCities.catch(() => { _deliveryCities = null; });
    }
    return _deliveryCities;
  },
  validatePromo: (code: string, phone?: string) =>
    request<{ valid: boolean; promo: PromoCode | null; message?: string }>(
      `/promo-codes/validate?code=${encodeURIComponent(code)}${phone ? `&phone=${encodeURIComponent(phone)}` : ''}`
    ),
  createOrder: (data: {
    customerId?: number;
    newCustomer?: { name: string; phone: string; email?: string; address?: string; city?: string; password?: string };
    phoneNumber?: string; address?: string; city?: string; paymentMethod: string; remark?: string;
    procodeId?: number; selectedOfferId?: number; selectedDiscount?: 'offer' | 'promo'; loyaltyPointsUsed?: number; items: OrderLine[];
    orderType?: string;
  }) => request<{ id: number; orderNumber: string; netTotal: string; totalDue: string }>('/orders', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  customerOrders: (customerId: number) => request<CustomerOrder[]>(`/customers/${customerId}/orders`),
  /** One of the signed-in customer's own orders, with everything its voucher shows (the server checks ownership). */
  customerOrder: (customerId: number, orderId: number) => request<CustomerOrderDetail>(`/customers/${customerId}/orders/${orderId}`),
  loyalty: (customerId: number) => request<LoyaltySummary>(`/customers/${customerId}/loyalty`),
  customerOrderAgain: (customerId: number) => request<Product[]>(`/customers/${customerId}/order-again`),
  getFavorites: (customerId: number) => request<number[]>(`/customers/${customerId}/favorites`),
  addFavorite: (customerId: number, productId: number) =>
    request<{ success: boolean }>(`/customers/${customerId}/favorites/${productId}`, { method: 'POST' }),
  removeFavorite: (customerId: number, productId: number) =>
    request<{ success: boolean }>(`/customers/${customerId}/favorites/${productId}`, { method: 'DELETE' }),
  forgotPassword: (phone: string) =>
    request<{ sent: boolean }>('/forgot-password', { method: 'POST', body: JSON.stringify({ phone }) }),
  resetPassword: (token: string, newPassword: string) =>
    request<{ success: boolean }>('/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword }) }),
  sendChangePasswordCode: (phone: string, currentPassword: string) =>
    request<{ sent: boolean }>('/send-change-password-code', { method: 'POST', body: JSON.stringify({ phone, currentPassword }) }),
  changePassword: (phone: string, currentPassword: string, newPassword: string, code: string) =>
    request<{ success: boolean }>('/change-password', { method: 'POST', body: JSON.stringify({ phone, currentPassword, newPassword, code }) }),
  // For accounts without an email address: no verification code needed.
  changePasswordDirect: (phone: string, currentPassword: string, newPassword: string, confirmPassword: string) =>
    request<{ success: boolean }>('/change-password', { method: 'POST', body: JSON.stringify({ phone, currentPassword, newPassword, confirmPassword }) }),

  // ─── Feedback ─────────────────────────────────────────────────────────────
  feedbackPopupStatus: (customerId: number) =>
    request<{ show: boolean; orderId?: number; orderNumber?: string }>(`/customers/${customerId}/feedback-popup`),
  dismissFeedbackPopup: (customerId: number, orderId: number) =>
    request<{ success: boolean }>(`/customers/${customerId}/orders/${orderId}/dismiss-feedback`, { method: 'POST' }),
  getOrderFeedback: (customerId: number, orderId: number) =>
    request<OrderFeedback | null>(`/customers/${customerId}/orders/${orderId}/feedback`),
  getOrderFeedbackProducts: (customerId: number, orderId: number) =>
    request<FeedbackProduct[]>(`/customers/${customerId}/orders/${orderId}/feedback-products`),
  submitOrderFeedback: (customerId: number, orderId: number, data: { overallRating: number; writtenFeedback?: string; productRatings: ProductFeedbackRating[] }) =>
    request<OrderFeedback>(`/customers/${customerId}/orders/${orderId}/feedback`, { method: 'POST', body: JSON.stringify(data) }),
  updateOrderFeedback: (customerId: number, orderId: number, data: { overallRating: number; writtenFeedback?: string; productRatings: ProductFeedbackRating[] }) =>
    request<OrderFeedback>(`/customers/${customerId}/orders/${orderId}/feedback`, { method: 'PATCH', body: JSON.stringify(data) }),
  publicReviews: () => request<PublicReview[]>('/reviews'),
  productReviews: (productId: number) => request<ProductRatingInfo>(`/products/${productId}/reviews`),
  allProductRatings: () => request<{ productId: number; averageRating: number; totalRatings: number }[]>('/products/ratings'),
  generalReviews: () => request<GeneralReview[]>('/general-reviews'),
  submitGeneralReview: (data: { customerId?: number; guestEmail?: string; guestPhone?: string; rating: number; reviewText?: string }) =>
    request<{ id: number; status: string }>('/general-reviews', { method: 'POST', body: JSON.stringify(data) }),
  updateGeneralReview: (id: number, customerId: number, data: { rating: number; reviewText?: string }) =>
    request<{ id: number; status: string }>(`/general-reviews/${id}?customerId=${customerId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  getCustomerGeneralReviews: (customerId: number) =>
    request<MyGeneralReview[]>(`/customers/${customerId}/general-reviews`),

  // ─── Saved addresses ───────────────────────────────────────────────────────
  getAddresses: (customerId: number) =>
    request<SavedAddress[]>(`/customers/${customerId}/addresses`),
  createAddress: (customerId: number, data: { name?: string; phone?: string; address: string; city: string; floor?: string; notes?: string; isDefault?: boolean }) =>
    request<SavedAddress>(`/customers/${customerId}/addresses`, { method: 'POST', body: JSON.stringify(data) }),
  updateAddress: (customerId: number, addressId: number, data: { name?: string; phone?: string; address?: string; city?: string; floor?: string; notes?: string; isDefault?: boolean }) =>
    request<SavedAddress>(`/customers/${customerId}/addresses/${addressId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteAddress: (customerId: number, addressId: number) =>
    request<{ success: boolean }>(`/customers/${customerId}/addresses/${addressId}`, { method: 'DELETE' }),
  setDefaultAddress: (customerId: number, addressId: number) =>
    request<SavedAddress>(`/customers/${customerId}/addresses/${addressId}/set-default`, { method: 'POST' }),
};
