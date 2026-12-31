export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
  'refunded',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ['cod', 'bank_transfer', 'whatsapp', 'card'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PRODUCT_CONDITIONS = ['new', 'open_box', 'refurbished'] as const;
export type ProductCondition = (typeof PRODUCT_CONDITIONS)[number];

export const AVAILABILITY_STATUSES = ['in_stock', 'out_of_stock', 'pre_order'] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const BRAND_TYPES = ['accessory', 'phone', 'both'] as const;
export type BrandType = (typeof BRAND_TYPES)[number];

export const BANNER_PLACEMENTS = ['hero', 'promo', 'announcement'] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

export const ENQUIRY_STATUSES = ['new', 'read', 'replied'] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ADMIN_ROLES = ['owner', 'staff'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/webp',
  'image/jpeg',
  'image/png',
  'image/avif',
] as const;

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB max per compressed image

export function formatLkr(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-LK')}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}
