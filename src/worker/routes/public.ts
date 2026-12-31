import { Hono } from 'hono';
import type { AppEnv } from '../types';
import {
  checkoutSchema,
  enquiryCreateSchema,
  newsletterSchema,
  paginationSchema,
  reviewCreateSchema,
  stockNotifySchema,
} from '../../shared/schemas';
import { getClientIp, verifyTurnstile } from '../lib/security';
import { optionalCustomer, requireCustomer } from '../middleware/auth';

export const publicRoutes = new Hono<AppEnv>();

// Helper: short-TTL Cache API wrapper for public GET routes
async function cachedJson<T>(
  request: Request,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<Response> {
  const cache = await caches.open('rgadgets-public');
  const cacheKey = new Request(request.url, { method: 'GET' });
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  const data = await loader();
  const res = new Response(JSON.stringify(data), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${ttlSeconds}`,
    },
  });
  await cache.put(cacheKey, res.clone());
  return res;
}

const PUBLIC_PRODUCT_SELECT = `
  p.id, p.sku, p.name, p.name_si, p.name_ta, p.slug,
  p.category_id, c.name AS category_name, c.slug AS category_slug,
  p.subcategory_id, p.brand_id, b.name AS brand_name, b.slug AS brand_slug,
  p.short_description, p.regular_price_lkr, p.discount_price_lkr,
  p.stock_qty, p.low_stock_threshold, p.colors_json, p.warranty_period, p.condition,
  p.is_featured, p.is_best_seller, p.is_new_arrival, p.is_flash_deal, p.flash_deal_ends_at,
  p.is_combo_pack, p.availability_status, p.rating_avg, p.rating_count,
  (SELECT image_key FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS primary_image_key,
  (SELECT thumb_key FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS primary_thumb_key,
  (SELECT alt_text FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS primary_image_alt
`;

// 1. Batched site bootstrap (1 round-trip to D1 via batch)
publicRoutes.get('/public/bootstrap', async (c) => {
  return cachedJson(c.req.raw, 60, async () => {
    const [settingsRes, categoriesRes, phoneBrandsRes, bannersRes] = await c.env.DB.batch([
      c.env.DB.prepare(`SELECT key, value FROM site_settings`),
      c.env.DB.prepare(
        `SELECT id, parent_id, name, name_si, name_ta, slug, image_key, image_alt, sort_order
         FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, name ASC`
      ),
      c.env.DB.prepare(
        `SELECT id, name, slug, brand_type, logo_key, logo_alt, is_featured
         FROM brands WHERE is_active = 1 AND brand_type IN ('phone', 'both') ORDER BY sort_order ASC, name ASC`
      ),
      c.env.DB.prepare(
        `SELECT id, title, subtitle, badge_text, cta_text, cta_url, image_key, thumb_key, image_alt, placement, sort_order
         FROM banners WHERE is_active = 1 ORDER BY sort_order ASC`
      ),
    ]);

    const settings: Record<string, string> = {};
    for (const row of settingsRes.results as Array<{ key: string; value: string }>) {
      settings[row.key] = row.value;
    }

    return {
      settings,
      categories: categoriesRes.results,
      phoneBrands: phoneBrandsRes.results,
      banners: bannersRes.results,
      turnstileSiteKey: c.env.TURNSTILE_SITE_KEY || '',
    };
  });
});

// 2. Homepage sections (batched for minimal D1 reads)
publicRoutes.get('/public/home', async (c) => {
  return cachedJson(c.req.raw, 60, async () => {
    const baseFrom = `
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN brands b ON b.id = p.brand_id
    `;
    const [featured, bestSellers, newArrivals, flashDeals, comboPacks, reviews, faqs] =
      await c.env.DB.batch([
        c.env.DB.prepare(`SELECT ${PUBLIC_PRODUCT_SELECT} ${baseFrom} WHERE p.is_published = 1 AND p.is_featured = 1 ORDER BY p.updated_at DESC LIMIT 8`),
        c.env.DB.prepare(`SELECT ${PUBLIC_PRODUCT_SELECT} ${baseFrom} WHERE p.is_published = 1 AND p.is_best_seller = 1 ORDER BY p.updated_at DESC LIMIT 8`),
        c.env.DB.prepare(`SELECT ${PUBLIC_PRODUCT_SELECT} ${baseFrom} WHERE p.is_published = 1 AND p.is_new_arrival = 1 ORDER BY p.created_at DESC LIMIT 8`),
        c.env.DB.prepare(`SELECT ${PUBLIC_PRODUCT_SELECT} ${baseFrom} WHERE p.is_published = 1 AND p.is_flash_deal = 1 ORDER BY p.updated_at DESC LIMIT 6`),
        c.env.DB.prepare(`SELECT ${PUBLIC_PRODUCT_SELECT} ${baseFrom} WHERE p.is_published = 1 AND p.is_combo_pack = 1 ORDER BY p.updated_at DESC LIMIT 6`),
        c.env.DB.prepare(
          `SELECT r.id, r.author_name, r.rating, r.title, r.comment, r.is_verified_purchase, r.created_at, p.name AS product_name, p.slug AS product_slug
           FROM product_reviews r INNER JOIN products p ON p.id = r.product_id
           WHERE r.is_approved = 1 AND r.is_verified_purchase = 1
           ORDER BY r.created_at DESC LIMIT 6`
        ),
        c.env.DB.prepare(
          `SELECT id, category, question, answer FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC LIMIT 6`
        ),
      ]);

    return {
      featured: featured.results,
      bestSellers: bestSellers.results,
      newArrivals: newArrivals.results,
      flashDeals: flashDeals.results,
      comboPacks: comboPacks.results,
      reviews: reviews.results,
      faqs: faqs.results,
    };
  });
});

// 3. Paginated product catalog with filters (category, brand, phone_model, search, flags, price, sort)
publicRoutes.get('/public/products', async (c) => {
  const { page, limit } = paginationSchema.parse({
    page: c.req.query('page'),
    limit: c.req.query('limit'),
  });
  const offset = (page - 1) * limit;

  const where: string[] = ['p.is_published = 1'];
  const params: unknown[] = [];

  const category = c.req.query('category');
  if (category) {
    where.push(`(c.slug = ? OR p.subcategory_id = (SELECT id FROM categories WHERE slug = ? LIMIT 1))`);
    params.push(category, category);
  }

  const brand = c.req.query('brand');
  if (brand) {
    where.push(
      `(b.slug = ? OR EXISTS (
        SELECT 1 FROM product_phone_models ppm
        INNER JOIN phone_models pm ON pm.id = ppm.phone_model_id
        INNER JOIN brands pb ON pb.id = pm.brand_id
        WHERE ppm.product_id = p.id AND pb.slug = ?
      ))`
    );
    params.push(brand, brand);
  }

  const phoneModel = c.req.query('phone_model');
  if (phoneModel) {
    where.push(
      `EXISTS (
        SELECT 1 FROM product_phone_models ppm
        INNER JOIN phone_models pm ON pm.id = ppm.phone_model_id
        WHERE ppm.product_id = p.id AND pm.slug = ?
      )`
    );
    params.push(phoneModel);
  }

  const search = c.req.query('search')?.trim();
  if (search) {
    const like = `%${search}%`;
    where.push(
      `(p.name LIKE ? OR p.sku LIKE ? OR p.short_description LIKE ? OR EXISTS (
        SELECT 1 FROM product_phone_models ppm
        INNER JOIN phone_models pm ON pm.id = ppm.phone_model_id
        WHERE ppm.product_id = p.id AND pm.name LIKE ?
      ))`
    );
    params.push(like, like, like, like);
  }

  if (c.req.query('featured') === '1') where.push('p.is_featured = 1');
  if (c.req.query('best_seller') === '1') where.push('p.is_best_seller = 1');
  if (c.req.query('new_arrival') === '1') where.push('p.is_new_arrival = 1');
  if (c.req.query('flash_deal') === '1') where.push('p.is_flash_deal = 1');
  if (c.req.query('combo') === '1') where.push('p.is_combo_pack = 1');
  if (c.req.query('on_sale') === '1') where.push('p.discount_price_lkr IS NOT NULL AND p.discount_price_lkr < p.regular_price_lkr');

  const minPrice = Number(c.req.query('min_price'));
  if (Number.isFinite(minPrice) && minPrice > 0) {
    where.push('COALESCE(p.discount_price_lkr, p.regular_price_lkr) >= ?');
    params.push(minPrice);
  }

  const maxPrice = Number(c.req.query('max_price'));
  if (Number.isFinite(maxPrice) && maxPrice > 0) {
    where.push('COALESCE(p.discount_price_lkr, p.regular_price_lkr) <= ?');
    params.push(maxPrice);
  }

  const sort = c.req.query('sort') ?? 'newest';
  const orderBy =
    sort === 'price_asc'
      ? 'COALESCE(p.discount_price_lkr, p.regular_price_lkr) ASC'
      : sort === 'price_desc'
      ? 'COALESCE(p.discount_price_lkr, p.regular_price_lkr) DESC'
      : sort === 'rating'
      ? 'p.rating_avg DESC, p.rating_count DESC'
      : 'p.created_at DESC';

  const whereSql = where.join(' AND ');
  const fromSql = `
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE ${whereSql}
  `;

  const [countRow, rows] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT COUNT(*) AS total ${fromSql}`).bind(...params),
    c.env.DB.prepare(`SELECT ${PUBLIC_PRODUCT_SELECT} ${fromSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`).bind(
      ...params,
      limit,
      offset
    ),
  ]);

  const total = Number((countRow.results[0] as { total?: number } | undefined)?.total ?? 0);

  return c.json({
    items: rows.results,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

// 4. Single product detail
publicRoutes.get('/public/products/:slug', async (c) => {
  const slug = c.req.param('slug');
  const product = await c.env.DB.prepare(
    `SELECT p.id, p.sku, p.name, p.name_si, p.name_ta, p.slug,
            p.category_id, c.name AS category_name, c.slug AS category_slug,
            p.subcategory_id, p.brand_id, b.name AS brand_name, b.slug AS brand_slug,
            p.short_description, p.description, p.regular_price_lkr, p.discount_price_lkr,
            p.stock_qty, p.low_stock_threshold, p.colors_json, p.specs_json,
            p.warranty_period, p.condition, p.is_featured, p.is_best_seller,
            p.is_new_arrival, p.is_flash_deal, p.flash_deal_ends_at, p.is_combo_pack,
            p.availability_status, p.rating_avg, p.rating_count, p.seo_title, p.seo_description
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN brands b ON b.id = p.brand_id
     WHERE p.slug = ? AND p.is_published = 1
     LIMIT 1`
  )
    .bind(slug)
    .first<{ id: number; category_id: number }>();

  if (!product) {
    return c.json({ error: 'Product not found' }, 404);
  }

  const [imagesRes, modelsRes, reviewsRes, relatedRes] = await c.env.DB.batch([
    c.env.DB.prepare(
      `SELECT id, image_key, thumb_key, alt_text, sort_order, is_primary
       FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC`
    ).bind(product.id),
    c.env.DB.prepare(
      `SELECT pm.id, pm.name, pm.slug, b.name AS brand_name, b.slug AS brand_slug
       FROM product_phone_models ppm
       INNER JOIN phone_models pm ON pm.id = ppm.phone_model_id
       INNER JOIN brands b ON b.id = pm.brand_id
       WHERE ppm.product_id = ? AND pm.is_active = 1
       ORDER BY b.sort_order ASC, pm.sort_order ASC`
    ).bind(product.id),
    c.env.DB.prepare(
      `SELECT id, author_name, rating, title, comment, is_verified_purchase, created_at
       FROM product_reviews WHERE product_id = ? AND is_approved = 1
       ORDER BY created_at DESC LIMIT 30`
    ).bind(product.id),
    c.env.DB.prepare(
      `SELECT ${PUBLIC_PRODUCT_SELECT}
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN brands b ON b.id = p.brand_id
       WHERE p.is_published = 1 AND p.category_id = ? AND p.id != ?
       ORDER BY p.is_best_seller DESC, p.created_at DESC LIMIT 4`
    ).bind(product.category_id, product.id),
  ]);

  return c.json({
    product,
    images: imagesRes.results,
    compatibleModels: modelsRes.results,
    reviews: reviewsRes.results,
    related: relatedRes.results,
  });
});

// 5. Phone models list (optionally filtered by brand slug)
publicRoutes.get('/public/phone-models', async (c) => {
  const brandSlug = c.req.query('brand');
  if (brandSlug) {
    const res = await c.env.DB.prepare(
      `SELECT pm.id, pm.name, pm.slug, pm.release_year, b.name AS brand_name, b.slug AS brand_slug
       FROM phone_models pm
       INNER JOIN brands b ON b.id = pm.brand_id
       WHERE pm.is_active = 1 AND b.slug = ?
       ORDER BY pm.sort_order ASC, pm.name ASC`
    )
      .bind(brandSlug)
      .all();
    return c.json({ items: res.results });
  }

  const res = await c.env.DB.prepare(
    `SELECT pm.id, pm.name, pm.slug, pm.release_year, b.id AS brand_id, b.name AS brand_name, b.slug AS brand_slug
     FROM phone_models pm
     INNER JOIN brands b ON b.id = pm.brand_id
     WHERE pm.is_active = 1 AND b.is_active = 1
     ORDER BY b.sort_order ASC, pm.sort_order ASC, pm.name ASC`
  ).all();
  return c.json({ items: res.results });
});

// 6. Delivery zones
publicRoutes.get('/public/delivery-zones', async (c) => {
  return cachedJson(c.req.raw, 300, async () => {
    const res = await c.env.DB.prepare(
      `SELECT id, district, delivery_fee_lkr, estimated_days FROM delivery_zones WHERE is_active = 1 ORDER BY sort_order ASC, district ASC`
    ).all();
    return { items: res.results };
  });
});

// 7. Coupon validation
publicRoutes.post('/public/coupons/validate', async (c) => {
  const body = (await c.req.json().catch(() => null)) as { code?: string; subtotal_lkr?: number } | null;
  const code = body?.code?.trim().toUpperCase();
  const subtotal = Number(body?.subtotal_lkr ?? 0);
  if (!code) return c.json({ error: 'Enter a coupon code' }, 400);

  const coupon = await c.env.DB.prepare(
    `SELECT * FROM coupons WHERE code = ? AND is_active = 1 LIMIT 1`
  )
    .bind(code)
    .first<{
      code: string;
      description: string;
      discount_type: 'percentage' | 'fixed';
      discount_value: number;
      min_order_lkr: number;
      max_discount_lkr: number | null;
      usage_limit: number | null;
      used_count: number;
      starts_at: string | null;
      expires_at: string | null;
    }>();

  if (!coupon) return c.json({ error: 'Invalid or inactive coupon code' }, 404);
  const now = Date.now();
  if (coupon.starts_at && Date.parse(coupon.starts_at) > now) {
    return c.json({ error: 'Coupon is not active yet' }, 400);
  }
  if (coupon.expires_at && Date.parse(coupon.expires_at) < now) {
    return c.json({ error: 'Coupon has expired' }, 400);
  }
  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
    return c.json({ error: 'Coupon usage limit reached' }, 400);
  }
  if (subtotal < coupon.min_order_lkr) {
    return c.json({ error: `Minimum order of Rs. ${coupon.min_order_lkr.toLocaleString()} required` }, 400);
  }

  let discount =
    coupon.discount_type === 'percentage'
      ? Math.round((subtotal * coupon.discount_value) / 100)
      : coupon.discount_value;
  if (coupon.max_discount_lkr !== null) {
    discount = Math.min(discount, coupon.max_discount_lkr);
  }
  discount = Math.min(discount, subtotal);

  return c.json({
    valid: true,
    code: coupon.code,
    description: coupon.description,
    discount_lkr: discount,
  });
});

// 8. Place order (checkout)
publicRoutes.post('/public/orders', optionalCustomer, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Please check your checkout details', issues: parsed.error.issues }, 400);
  }

  const ip = getClientIp(c);
  if (!(await verifyTurnstile(c.env, parsed.data.turnstile_token, ip))) {
    return c.json({ error: 'Security verification failed' }, 400);
  }

  const data = parsed.data;
  const productIds = [...new Set(data.items.map((i) => i.product_id))];
  const placeholders = productIds.map(() => '?').join(',');

  const productsRes = await c.env.DB.prepare(
    `SELECT id, sku, name, regular_price_lkr, discount_price_lkr, supplier_cost_lkr, stock_qty, availability_status
     FROM products WHERE id IN (${placeholders}) AND is_published = 1`
  )
    .bind(...productIds)
    .all<{
      id: number;
      sku: string;
      name: string;
      regular_price_lkr: number;
      discount_price_lkr: number | null;
      supplier_cost_lkr: number;
      stock_qty: number;
      availability_status: string;
    }>();

  const productMap = new Map(productsRes.results.map((p) => [p.id, p]));

  let subtotal = 0;
  let totalCost = 0;
  const resolvedItems: Array<{
    product_id: number;
    product_name: string;
    product_sku: string;
    color: string;
    quantity: number;
    unit_price_lkr: number;
    unit_cost_lkr: number;
    line_total_lkr: number;
  }> = [];

  for (const item of data.items) {
    const prod = productMap.get(item.product_id);
    if (!prod) {
      return c.json({ error: 'One or more products are no longer available' }, 400);
    }
    if (prod.availability_status === 'out_of_stock' || prod.stock_qty < item.quantity) {
      return c.json({ error: `Insufficient stock for ${prod.name}` }, 400);
    }
    const unitPrice = prod.discount_price_lkr ?? prod.regular_price_lkr;
    const lineTotal = unitPrice * item.quantity;
    subtotal += lineTotal;
    totalCost += prod.supplier_cost_lkr * item.quantity;
    resolvedItems.push({
      product_id: prod.id,
      product_name: prod.name,
      product_sku: prod.sku,
      color: item.color,
      quantity: item.quantity,
      unit_price_lkr: unitPrice,
      unit_cost_lkr: prod.supplier_cost_lkr,
      line_total_lkr: lineTotal,
    });
  }

  // Delivery fee & free delivery threshold
  const [zone, thresholdRow] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT delivery_fee_lkr, estimated_days FROM delivery_zones WHERE district = ? AND is_active = 1 LIMIT 1`).bind(data.district),
    c.env.DB.prepare(`SELECT value FROM site_settings WHERE key = 'free_delivery_threshold_lkr' LIMIT 1`),
  ]);

  const zoneRow = zone.results[0] as { delivery_fee_lkr?: number; estimated_days?: string } | undefined;
  const freeThreshold = Number((thresholdRow.results[0] as { value?: string } | undefined)?.value ?? 15000);
  const deliveryFee = subtotal >= freeThreshold ? 0 : (zoneRow?.delivery_fee_lkr ?? 450);

  // Coupon calculation
  let discountLkr = 0;
  let appliedCoupon = '';
  if (data.coupon_code) {
    const code = data.coupon_code.toUpperCase();
    const coupon = await c.env.DB.prepare(`SELECT * FROM coupons WHERE code = ? AND is_active = 1 LIMIT 1`)
      .bind(code)
      .first<{
        discount_type: 'percentage' | 'fixed';
        discount_value: number;
        min_order_lkr: number;
        max_discount_lkr: number | null;
        usage_limit: number | null;
        used_count: number;
      }>();
    if (coupon && subtotal >= coupon.min_order_lkr && (coupon.usage_limit === null || coupon.used_count < coupon.usage_limit)) {
      discountLkr =
        coupon.discount_type === 'percentage'
          ? Math.round((subtotal * coupon.discount_value) / 100)
          : coupon.discount_value;
      if (coupon.max_discount_lkr !== null) discountLkr = Math.min(discountLkr, coupon.max_discount_lkr);
      discountLkr = Math.min(discountLkr, subtotal);
      appliedCoupon = code;
    }
  }

  const totalLkr = Math.max(0, subtotal - discountLkr + deliveryFee);
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomUUID().slice(0, 4).toUpperCase();
  const orderNumber = `RG-${datePart}-${randomPart}`;
  const customer = c.get('customerUser');

  const insertOrder = await c.env.DB.prepare(
    `INSERT INTO orders (
      order_number, customer_id, customer_name, customer_phone, customer_email,
      shipping_address, district, city, postal_code, notes,
      payment_method, payment_status, payment_reference, order_status,
      subtotal_lkr, discount_lkr, delivery_fee_lkr, total_lkr, total_cost_lkr,
      coupon_code, estimated_delivery_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 'pending', ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      orderNumber,
      customer?.id ?? null,
      data.customer_name,
      data.customer_phone,
      data.customer_email,
      data.shipping_address,
      data.district,
      data.city,
      data.postal_code,
      data.notes,
      data.payment_method,
      data.payment_reference,
      subtotal,
      discountLkr,
      deliveryFee,
      totalLkr,
      totalCost,
      appliedCoupon,
      zoneRow?.estimated_days ?? '2-3 business days'
    )
    .run();

  const orderId = Number(insertOrder.meta.last_row_id);

  const batchStmts: D1PreparedStatement[] = [];
  for (const item of resolvedItems) {
    batchStmts.push(
      c.env.DB.prepare(
        `INSERT INTO order_items (order_id, product_id, product_name, product_sku, color, quantity, unit_price_lkr, unit_cost_lkr, line_total_lkr)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        orderId,
        item.product_id,
        item.product_name,
        item.product_sku,
        item.color,
        item.quantity,
        item.unit_price_lkr,
        item.unit_cost_lkr,
        item.line_total_lkr
      )
    );
    batchStmts.push(
      c.env.DB.prepare(
        `UPDATE products
         SET stock_qty = MAX(0, stock_qty - ?),
             availability_status = CASE WHEN stock_qty - ? <= 0 THEN 'out_of_stock' ELSE availability_status END,
             updated_at = datetime('now')
         WHERE id = ?`
      ).bind(item.quantity, item.quantity, item.product_id)
    );
  }
  batchStmts.push(
    c.env.DB.prepare(
      `INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, 'pending', 'Order placed online', 'customer')`
    ).bind(orderId)
  );
  if (appliedCoupon) {
    batchStmts.push(
      c.env.DB.prepare(`UPDATE coupons SET used_count = used_count + 1 WHERE code = ?`).bind(appliedCoupon)
    );
  }

  await c.env.DB.batch(batchStmts);

  return c.json(
    {
      order: {
        id: orderId,
        order_number: orderNumber,
        subtotal_lkr: subtotal,
        discount_lkr: discountLkr,
        delivery_fee_lkr: deliveryFee,
        total_lkr: totalLkr,
        payment_method: data.payment_method,
        order_status: 'pending',
        estimated_delivery_date: zoneRow?.estimated_days ?? '2-3 business days',
      },
    },
    201
  );
});

// 9. Public order tracking
publicRoutes.get('/public/orders/track', async (c) => {
  const orderNumber = c.req.query('order_number')?.trim().toUpperCase();
  const phone = c.req.query('phone')?.trim();
  if (!orderNumber || !phone) {
    return c.json({ error: 'Order number and phone number are required' }, 400);
  }

  const normalizedPhone = phone.replace(/\D/g, '').slice(-9);
  const order = await c.env.DB.prepare(
    `SELECT id, order_number, customer_name, district, city, payment_method, payment_status,
            order_status, subtotal_lkr, discount_lkr, delivery_fee_lkr, total_lkr,
            courier_name, tracking_number, estimated_delivery_date, created_at, updated_at, customer_phone
     FROM orders WHERE order_number = ? LIMIT 1`
  )
    .bind(orderNumber)
    .first<{ id: number; customer_phone: string }>();

  if (!order || order.customer_phone.replace(/\D/g, '').slice(-9) !== normalizedPhone) {
    return c.json({ error: 'Order not found. Check your order number and phone number.' }, 404);
  }

  const [itemsRes, historyRes] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT product_name, product_sku, color, quantity, unit_price_lkr, line_total_lkr FROM order_items WHERE order_id = ?`).bind(order.id),
    c.env.DB.prepare(`SELECT status, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC`).bind(order.id),
  ]);

  const { customer_phone: _hidden, ...safeOrder } = order;
  return c.json({
    order: safeOrder,
    items: itemsRes.results,
    history: historyRes.results,
  });
});

// 10. CMS pages, Blog, FAQs
publicRoutes.get('/public/pages/:slug', async (c) => {
  const slug = c.req.param('slug');
  const page = await c.env.DB.prepare(
    `SELECT slug, title, content, seo_title, seo_description, updated_at
     FROM cms_pages WHERE slug = ? AND is_published = 1 LIMIT 1`
  )
    .bind(slug)
    .first();
  if (!page) return c.json({ error: 'Page not found' }, 404);
  return c.json({ page });
});

publicRoutes.get('/public/faqs', async (c) => {
  return cachedJson(c.req.raw, 300, async () => {
    const res = await c.env.DB.prepare(
      `SELECT id, category, question, answer FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC, id ASC`
    ).all();
    return { items: res.results };
  });
});

publicRoutes.get('/public/blog', async (c) => {
  const { page, limit } = paginationSchema.parse({
    page: c.req.query('page'),
    limit: c.req.query('limit'),
  });
  const offset = (page - 1) * limit;
  const [countRes, postsRes] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT COUNT(*) AS total FROM blog_posts WHERE is_published = 1`),
    c.env.DB.prepare(
      `SELECT id, title, slug, excerpt, cover_image_key, cover_thumb_key, cover_alt, author_name, tags_json, published_at
       FROM blog_posts WHERE is_published = 1 ORDER BY published_at DESC LIMIT ? OFFSET ?`
    ).bind(limit, offset),
  ]);
  const total = Number((countRes.results[0] as { total?: number } | undefined)?.total ?? 0);
  return c.json({
    items: postsRes.results,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

publicRoutes.get('/public/blog/:slug', async (c) => {
  const slug = c.req.param('slug');
  const post = await c.env.DB.prepare(
    `SELECT id, title, slug, excerpt, content, cover_image_key, cover_thumb_key, cover_alt,
            author_name, tags_json, published_at, seo_title, seo_description
     FROM blog_posts WHERE slug = ? AND is_published = 1 LIMIT 1`
  )
    .bind(slug)
    .first();
  if (!post) return c.json({ error: 'Post not found' }, 404);
  return c.json({ post });
});

// 11. Public forms (Turnstile protected): enquiries, reviews, stock notifications, newsletter
publicRoutes.post('/public/enquiries', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = enquiryCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Please complete all required fields', issues: parsed.error.issues }, 400);
  }
  if (!(await verifyTurnstile(c.env, parsed.data.turnstile_token, getClientIp(c)))) {
    return c.json({ error: 'Security verification failed' }, 400);
  }
  await c.env.DB.prepare(
    `INSERT INTO enquiries (product_id, name, phone, email, subject, message) VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      parsed.data.product_id ?? null,
      parsed.data.name,
      parsed.data.phone,
      parsed.data.email,
      parsed.data.subject,
      parsed.data.message
    )
    .run();
  return c.json({ ok: true, message: 'Enquiry submitted. We will reply shortly.' }, 201);
});

publicRoutes.post('/public/reviews', optionalCustomer, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = reviewCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid review input', issues: parsed.error.issues }, 400);
  }
  if (!(await verifyTurnstile(c.env, parsed.data.turnstile_token, getClientIp(c)))) {
    return c.json({ error: 'Security verification failed' }, 400);
  }
  const customer = c.get('customerUser');
  let isVerified = 0;
  if (customer) {
    const bought = await c.env.DB.prepare(
      `SELECT 1 FROM orders o INNER JOIN order_items oi ON oi.order_id = o.id
       WHERE o.customer_id = ? AND oi.product_id = ? AND o.order_status = 'delivered' LIMIT 1`
    )
      .bind(customer.id, parsed.data.product_id)
      .first();
    if (bought) isVerified = 1;
  }

  await c.env.DB.prepare(
    `INSERT INTO product_reviews (product_id, customer_id, author_name, author_email, rating, title, comment, is_verified_purchase, is_approved)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
  )
    .bind(
      parsed.data.product_id,
      customer?.id ?? null,
      parsed.data.author_name,
      parsed.data.author_email,
      parsed.data.rating,
      parsed.data.title,
      parsed.data.comment,
      isVerified
    )
    .run();

  return c.json({ ok: true, message: 'Thank you! Your review has been submitted for verification.' }, 201);
});

publicRoutes.post('/public/stock-notifications', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = stockNotifySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Provide a valid email or phone number', issues: parsed.error.issues }, 400);
  }
  if (!(await verifyTurnstile(c.env, parsed.data.turnstile_token, getClientIp(c)))) {
    return c.json({ error: 'Security verification failed' }, 400);
  }
  await c.env.DB.prepare(
    `INSERT INTO stock_notifications (product_id, email, phone) VALUES (?, ?, ?)`
  )
    .bind(parsed.data.product_id, parsed.data.email, parsed.data.phone)
    .run();
  return c.json({ ok: true, message: 'We will notify you when this item is back in stock.' }, 201);
});

publicRoutes.post('/public/newsletter', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = newsletterSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Enter a valid email address' }, 400);
  }
  if (!(await verifyTurnstile(c.env, parsed.data.turnstile_token, getClientIp(c)))) {
    return c.json({ error: 'Security verification failed' }, 400);
  }
  await c.env.DB.prepare(`INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)`)
    .bind(parsed.data.email)
    .run();
  return c.json({ ok: true, message: 'Subscribed to RGadgets deals & new arrivals!' }, 201);
});

// 12. Authenticated customer routes (wishlist + order history)
publicRoutes.get('/customer/orders', requireCustomer, async (c) => {
  const customer = c.get('customerUser')!;
  const res = await c.env.DB.prepare(
    `SELECT id, order_number, order_status, payment_method, payment_status,
            subtotal_lkr, discount_lkr, delivery_fee_lkr, total_lkr,
            courier_name, tracking_number, estimated_delivery_date, created_at
     FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 50`
  )
    .bind(customer.id)
    .all();
  return c.json({ items: res.results });
});

publicRoutes.get('/customer/wishlist', requireCustomer, async (c) => {
  const customer = c.get('customerUser')!;
  const res = await c.env.DB.prepare(
    `SELECT ${PUBLIC_PRODUCT_SELECT}
     FROM wishlists w
     INNER JOIN products p ON p.id = w.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN brands b ON b.id = p.brand_id
     WHERE w.customer_id = ? AND p.is_published = 1
     ORDER BY w.created_at DESC`
  )
    .bind(customer.id)
    .all();
  return c.json({ items: res.results });
});

publicRoutes.post('/customer/wishlist/:productId', requireCustomer, async (c) => {
  const customer = c.get('customerUser')!;
  const productId = Number(c.req.param('productId'));
  if (!Number.isInteger(productId) || productId <= 0) return c.json({ error: 'Invalid product ID' }, 400);
  await c.env.DB.prepare(`INSERT OR IGNORE INTO wishlists (customer_id, product_id) VALUES (?, ?)`)
    .bind(customer.id, productId)
    .run();
  return c.json({ ok: true });
});

publicRoutes.delete('/customer/wishlist/:productId', requireCustomer, async (c) => {
  const customer = c.get('customerUser')!;
  const productId = Number(c.req.param('productId'));
  await c.env.DB.prepare(`DELETE FROM wishlists WHERE customer_id = ? AND product_id = ?`)
    .bind(customer.id, productId)
    .run();
  return c.json({ ok: true });
});
