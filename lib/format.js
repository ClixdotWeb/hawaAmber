// Shared constants & formatters — safe to import from server and client components.

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const formatINR = (n) => inr.format(Math.round(Number(n) || 0));

export const formatDate = (d, opts = {}) =>
  new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata', ...opts });
export const formatDateTime = (d) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });

export const PRODUCT_TYPES = {
  PERFUME: 'Perfume',
  BODY_LOTION: 'Body Lotion',
  BAKHOOR: 'Bakhoor',
  BAKHOOR_BURNER: 'Bakhoor Burner',
  GIFT: 'Gift',
  COMBO: 'Combo',
  OTHER: 'Other',
};

export const VARIANT_TYPES = {
  SPRAY: 'Perfume Spray',
  ATTAR: 'Attar',
  CAR_PERFUME: 'Car Perfume',
  LOTION: 'Body Lotion',
  STANDARD: 'Standard',
};

export const GENDERS = { him: 'For Him', her: 'For Her', unisex: 'Unisex' };

export const ORDER_STATUS = {
  PENDING_PAYMENT: 'Awaiting payment',
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  PAYMENT_REVIEW: 'Needs review',
};

export const PAYMENT_STATUS = {
  PENDING: 'Pending',
  PAID: 'Paid',
  FAILED: 'Failed',
  REFUND_PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
};

export const PAYMENT_METHOD = { RAZORPAY: 'Online (Razorpay)', COD: 'Cash on Delivery' };

// Allowed manual transitions in the admin. PENDING_PAYMENT → CONFIRMED only happens via a verified payment.
export const ORDER_TRANSITIONS = {
  PENDING_PAYMENT: ['CANCELLED'],
  PENDING: ['CONFIRMED', 'CANCELLED'],
  PAYMENT_REVIEW: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const PAYMENT_TRANSITIONS = {
  PENDING: ['PAID', 'FAILED'],
  FAILED: ['PAID'],
  PAID: ['REFUND_PENDING', 'REFUNDED'],
  REFUND_PENDING: ['REFUNDED'],
  REFUNDED: [],
};

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

// Soft tile tints per fragrance family / product type (adds colour behind product images)
export const TINTS = {
  fresh: "#e2f0f2", floral: "#f7e6ec", fruity: "#f9e9df", spicy: "#f5e2da", woody: "#eee6dc",
  PERFUME: "#efece6", BODY_LOTION: "#efe9f2", BAKHOOR: "#f1e7d8", BAKHOOR_BURNER: "#eee5d9", GIFT: "#efe8dc", COMBO: "#ece7df", OTHER: "#f0efec",
};
export const tintFor = (familySlug, productType) => TINTS[familySlug] || TINTS[productType] || "#f3f3f2";
