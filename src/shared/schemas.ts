import { z } from 'zod';
import {
  ADMIN_ROLES,
  AVAILABILITY_STATUSES,
  BANNER_PLACEMENTS,
  BRAND_TYPES,
  ENQUIRY_STATUSES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PRODUCT_CONDITIONS,
} from './constants';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ============================================================
// AUTH SCHEMAS
// ============================================================

export const adminLoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
});

export const adminUserCreateSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  name: z.string().trim().min(2).max(100),
  role: z.enum(ADMIN_ROLES).default('staff'),
  password: z.string().min(10).max(128),
  is_active: z.boolean().default(true),
});

export const adminUserUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(ADMIN_ROLES).optional(),
  password: z.string().min(10).max(128).optional(),
  is_active: z.boolean().optional(),
});

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(9).max(20),
  password: z.string().min(8).max(128),
  turnstile_token: z.string().optional(),
});

export const customerLoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
});

export const customerProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(9).max(20),
  default_address: z.string().trim().max(400).default(''),
  default_district: z.string().trim().max(80).default('Colombo'),
});

// ============================================================
// CATALOG SCHEMAS
// ============================================================

export const categorySchema = z.object({
  parent_id: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(2).max(120),
  name_si: z.string().trim().max(120).default(''),
  name_ta: z.string().trim().max(120).default(''),
  slug: z.string().trim().regex(slugRegex, 'Slug must be lowercase alphanumeric with hyphens'),
  description: z.string().trim().max(1000).default(''),
  image_key: z.string().trim().max(255).default(''),
  image_alt: z.string().trim().max(200).default(''),
  sort_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
  seo_title: z.string().trim().max(160).default(''),
  seo_description: z.string().trim().max(320).default(''),
});

export const brandSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().regex(slugRegex, 'Invalid slug'),
  brand_type: z.enum(BRAND_TYPES).default('both'),
  logo_key: z.string().trim().max(255).default(''),
  logo_alt: z.string().trim().max(200).default(''),
  is_featured: z.boolean().default(false),
  sort_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
});

export const phoneModelSchema = z.object({
  brand_id: z.number().int().positive(),
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().regex(slugRegex, 'Invalid slug'),
  release_year: z.number().int().min(2010).max(2035).nullable().optional(),
  sort_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2).max(140),
  contact_person: z.string().trim().max(120).default(''),
  phone: z.string().trim().max(30).default(''),
  email: z.string().trim().email().or(z.literal('')).default(''),
  address: z.string().trim().max(300).default(''),
  notes: z.string().trim().max(1000).default(''),
  is_active: z.boolean().default(true),
});

export const productColorSchema = z.object({
  name: z.string().trim().min(1).max(60),
  hex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid HEX color'),
});

export const productImageInputSchema = z.object({
  image_key: z.string().trim().min(1).max(255),
  thumb_key: z.string().trim().max(255).default(''),
  alt_text: z.string().trim().max(200).default(''),
  sort_order: z.number().int().min(0).default(0),
  is_primary: z.boolean().default(false),
});

export const productSchema = z.object({
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(200),
  name_si: z.string().trim().max(200).default(''),
  name_ta: z.string().trim().max(200).default(''),
  slug: z.string().trim().regex(slugRegex, 'Invalid slug'),
  category_id: z.number().int().positive(),
  subcategory_id: z.number().int().positive().nullable().optional(),
  brand_id: z.number().int().positive().nullable().optional(),
  supplier_id: z.number().int().positive().nullable().optional(),
  short_description: z.string().trim().max(500).default(''),
  description: z.string().trim().max(10000).default(''),
  regular_price_lkr: z.number().int().min(0),
  discount_price_lkr: z.number().int().min(0).nullable().optional(),
  supplier_cost_lkr: z.number().int().min(0).default(0),
  stock_qty: z.number().int().min(0).default(0),
  low_stock_threshold: z.number().int().min(0).default(5),
  colors: z.array(productColorSchema).default([]),
  specs: z.record(z.string(), z.string()).default({}),
  warranty_period: z.string().trim().max(100).default(''),
  condition: z.enum(PRODUCT_CONDITIONS).default('new'),
  is_featured: z.boolean().default(false),
  is_best_seller: z.boolean().default(false),
  is_new_arrival: z.boolean().default(false),
  is_flash_deal: z.boolean().default(false),
  flash_deal_ends_at: z.string().nullable().optional(),
  is_combo_pack: z.boolean().default(false),
  is_published: z.boolean().default(true),
  availability_status: z.enum(AVAILABILITY_STATUSES).default('in_stock'),
  seo_title: z.string().trim().max(160).default(''),
  seo_description: z.string().trim().max(320).default(''),
  images: z.array(productImageInputSchema).default([]),
  phone_model_ids: z.array(z.number().int().positive()).default([]),
});

// ============================================================
// ORDERS, DELIVERY, COUPONS, EXPENSES
// ============================================================

export const checkoutItemSchema = z.object({
  product_id: z.number().int().positive(),
  quantity: z.number().int().min(1).max(50),
  color: z.string().trim().max(60).default(''),
});

export const checkoutSchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  customer_phone: z.string().trim().min(9).max(20),
  customer_email: z.string().trim().email().or(z.literal('')).default(''),
  shipping_address: z.string().trim().min(5).max(400),
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().max(80).default(''),
  postal_code: z.string().trim().max(20).default(''),
  notes: z.string().trim().max(500).default(''),
  payment_method: z.enum(PAYMENT_METHODS).default('cod'),
  payment_reference: z.string().trim().max(120).default(''),
  coupon_code: z.string().trim().max(40).default(''),
  items: z.array(checkoutItemSchema).min(1).max(50),
  turnstile_token: z.string().optional(),
});

export const orderAdminUpdateSchema = z.object({
  order_status: z.enum(ORDER_STATUSES).optional(),
  payment_status: z.enum(PAYMENT_STATUSES).optional(),
  payment_reference: z.string().trim().max(120).optional(),
  courier_name: z.string().trim().max(100).optional(),
  tracking_number: z.string().trim().max(120).optional(),
  estimated_delivery_date: z.string().trim().max(40).optional(),
  status_note: z.string().trim().max(300).optional(),
});

export const deliveryZoneSchema = z.object({
  district: z.string().trim().min(2).max(80),
  delivery_fee_lkr: z.number().int().min(0),
  estimated_days: z.string().trim().min(1).max(60),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().min(0).default(0),
});

export const couponSchema = z.object({
  code: z.string().trim().min(2).max(40).transform((s) => s.toUpperCase()),
  description: z.string().trim().max(300).default(''),
  discount_type: z.enum(['percentage', 'fixed']),
  discount_value: z.number().int().positive(),
  min_order_lkr: z.number().int().min(0).default(0),
  max_discount_lkr: z.number().int().positive().nullable().optional(),
  usage_limit: z.number().int().positive().nullable().optional(),
  starts_at: z.string().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
});

export const expenseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80).default('operations'),
  amount_lkr: z.number().int().min(0),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  notes: z.string().trim().max(500).default(''),
});

// ============================================================
// CONTENT, MARKETING, ENQUIRIES & SETTINGS
// ============================================================

export const bannerSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(400).default(''),
  badge_text: z.string().trim().max(60).default(''),
  cta_text: z.string().trim().max(60).default('Shop Now'),
  cta_url: z.string().trim().max(300).default('/shop'),
  image_key: z.string().trim().max(255).default(''),
  thumb_key: z.string().trim().max(255).default(''),
  image_alt: z.string().trim().max(200).default(''),
  placement: z.enum(BANNER_PLACEMENTS).default('hero'),
  sort_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
});

export const blogPostSchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z.string().trim().regex(slugRegex, 'Invalid slug'),
  excerpt: z.string().trim().max(500).default(''),
  content: z.string().trim().min(10).max(50000),
  cover_image_key: z.string().trim().max(255).default(''),
  cover_thumb_key: z.string().trim().max(255).default(''),
  cover_alt: z.string().trim().max(200).default(''),
  author_name: z.string().trim().max(100).default('RGadgets Team'),
  tags: z.array(z.string().trim().max(40)).default([]),
  is_published: z.boolean().default(false),
  seo_title: z.string().trim().max(160).default(''),
  seo_description: z.string().trim().max(320).default(''),
});

export const cmsPageSchema = z.object({
  slug: z.string().trim().regex(slugRegex, 'Invalid slug'),
  title: z.string().trim().min(2).max(160),
  content: z.string().trim().max(50000).default(''),
  seo_title: z.string().trim().max(160).default(''),
  seo_description: z.string().trim().max(320).default(''),
  is_published: z.boolean().default(true),
});

export const faqSchema = z.object({
  category: z.string().trim().min(2).max(80).default('General'),
  question: z.string().trim().min(5).max(300),
  answer: z.string().trim().min(5).max(3000),
  sort_order: z.number().int().min(0).default(0),
  is_published: z.boolean().default(true),
});

export const reviewCreateSchema = z.object({
  product_id: z.number().int().positive(),
  author_name: z.string().trim().min(2).max(100),
  author_email: z.string().trim().email().or(z.literal('')).default(''),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(140).default(''),
  comment: z.string().trim().min(5).max(2000),
  turnstile_token: z.string().optional(),
});

export const enquiryCreateSchema = z.object({
  product_id: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).default(''),
  email: z.string().trim().email().or(z.literal('')).default(''),
  subject: z.string().trim().max(160).default(''),
  message: z.string().trim().min(5).max(3000),
  turnstile_token: z.string().optional(),
});

export const enquiryStatusUpdateSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES),
});

export const stockNotifySchema = z.object({
  product_id: z.number().int().positive(),
  email: z.string().trim().email().or(z.literal('')).default(''),
  phone: z.string().trim().max(25).default(''),
  turnstile_token: z.string().optional(),
}).refine((d) => d.email.length > 0 || d.phone.length >= 9, {
  message: 'Provide either an email address or a phone number',
});

export const newsletterSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  turnstile_token: z.string().optional(),
});

export const siteSettingsUpdateSchema = z.record(z.string().min(1).max(80), z.string().max(5000));
