import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { requireAdmin, requireOwner } from '../middleware/auth';
import {
  adminUserCreateSchema,
  adminUserUpdateSchema,
  bannerSchema,
  blogPostSchema,
  brandSchema,
  categorySchema,
  cmsPageSchema,
  couponSchema,
  deliveryZoneSchema,
  enquiryStatusUpdateSchema,
  expenseSchema,
  faqSchema,
  orderAdminUpdateSchema,
  paginationSchema,
  phoneModelSchema,
  productSchema,
  siteSettingsUpdateSchema,
  supplierSchema,
} from '../../shared/schemas';
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_UPLOAD_BYTES } from '../../shared/constants';
import { hashPassword } from '../lib/crypto';
import { purgePublicCache } from '../lib/security';

export const adminRoutes = new Hono<AppEnv>();

// Enforce server-side auth on EVERY /api/admin/* route
adminRoutes.use('*', requireAdmin);

const PUBLIC_CACHE_PATHS = [
  '/api/public/bootstrap',
  '/api/public/home',
  '/api/public/delivery-zones',
  '/api/public/faqs',
];

function invalidatePublic(origin: string, ctx: { waitUntil(promise: Promise<unknown>): void }) {
  ctx.waitUntil(purgePublicCache(origin, PUBLIC_CACHE_PATHS));
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(headers: string[], rows: Record<string, unknown>[]): string {
  // UTF-8 BOM for clean Excel compatibility
  const lines = [headers.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => csvCell(row[h])).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

// ============================================================
// 1. DASHBOARD OVERVIEW & ANALYTICS + CSV EXPORT
// ============================================================

adminRoutes.get('/analytics', async (c) => {
  const period = c.req.query('period') ?? 'month'; // day | week | month | year | all
  const dateFilter =
    period === 'day'
      ? `date(created_at) = date('now')`
      : period === 'week'
      ? `created_at >= datetime('now', '-7 days')`
      : period === 'month'
      ? `created_at >= datetime('now', '-30 days')`
      : period === 'year'
      ? `created_at >= datetime('now', '-365 days')`
      : `1 = 1`;

  const expenseDateFilter =
    period === 'day'
      ? `expense_date = date('now')`
      : period === 'week'
      ? `expense_date >= date('now', '-7 days')`
      : period === 'month'
      ? `expense_date >= date('now', '-30 days')`
      : period === 'year'
      ? `expense_date >= date('now', '-365 days')`
      : `1 = 1`;

  const [
    countsRes,
    salesRes,
    expensesRes,
    bestSellersRes,
    lowStockRes,
    productProfitRes,
    dailySalesRes,
  ] = await c.env.DB.batch([
    c.env.DB.prepare(`
      SELECT
        (SELECT COUNT(*) FROM products) AS total_products,
        (SELECT COUNT(*) FROM categories) AS total_categories,
        (SELECT COUNT(*) FROM customers) AS total_customers,
        (SELECT COUNT(*) FROM enquiries WHERE status = 'new') AS new_enquiries,
        (SELECT COUNT(*) FROM product_reviews WHERE is_approved = 0) AS pending_reviews,
        (SELECT COUNT(*) FROM products WHERE stock_qty <= low_stock_threshold AND stock_qty > 0) AS low_stock_count,
        (SELECT COUNT(*) FROM products WHERE stock_qty <= 0 OR availability_status = 'out_of_stock') AS out_of_stock_count
    `),
    c.env.DB.prepare(`
      SELECT
        COUNT(*) AS total_orders,
        SUM(CASE WHEN order_status IN ('pending','confirmed','processing','packed','shipped') THEN 1 ELSE 0 END) AS pending_orders,
        SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END) AS completed_orders,
        SUM(CASE WHEN order_status IN ('cancelled','returned','refunded') THEN 1 ELSE 0 END) AS cancelled_orders,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','returned','refunded') THEN total_lkr ELSE 0 END), 0) AS total_revenue_lkr,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','returned','refunded') THEN subtotal_lkr - discount_lkr ELSE 0 END), 0) AS product_sales_lkr,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','returned','refunded') THEN total_cost_lkr ELSE 0 END), 0) AS total_cogs_lkr
      FROM orders
      WHERE ${dateFilter}
    `),
    c.env.DB.prepare(`
      SELECT COALESCE(SUM(amount_lkr), 0) AS total_expenses_lkr
      FROM expenses
      WHERE ${expenseDateFilter}
    `),
    c.env.DB.prepare(`
      SELECT oi.product_id, oi.product_name, oi.product_sku,
             SUM(oi.quantity) AS units_sold,
             SUM(oi.line_total_lkr) AS revenue_lkr,
             SUM(oi.line_total_lkr - (oi.unit_cost_lkr * oi.quantity)) AS profit_lkr
      FROM order_items oi
      INNER JOIN orders o ON o.id = oi.order_id
      WHERE o.order_status NOT IN ('cancelled','returned','refunded') AND ${dateFilter.replace(/created_at/g, 'o.created_at')}
      GROUP BY oi.product_id, oi.product_name, oi.product_sku
      ORDER BY units_sold DESC
      LIMIT 10
    `),
    c.env.DB.prepare(`
      SELECT id, sku, name, stock_qty, low_stock_threshold, availability_status
      FROM products
      WHERE stock_qty <= low_stock_threshold
      ORDER BY stock_qty ASC
      LIMIT 20
    `),
    c.env.DB.prepare(`
      SELECT id, sku, name, regular_price_lkr, discount_price_lkr, supplier_cost_lkr, stock_qty,
             (COALESCE(discount_price_lkr, regular_price_lkr) - supplier_cost_lkr) AS unit_profit_lkr,
             CASE WHEN COALESCE(discount_price_lkr, regular_price_lkr) > 0
               THEN ROUND(((COALESCE(discount_price_lkr, regular_price_lkr) - supplier_cost_lkr) * 100.0) / COALESCE(discount_price_lkr, regular_price_lkr), 1)
               ELSE 0 END AS margin_pct
      FROM products
      ORDER BY unit_profit_lkr DESC
      LIMIT 25
    `),
    c.env.DB.prepare(`
      SELECT date(created_at) AS day,
             COUNT(*) AS orders,
             COALESCE(SUM(total_lkr), 0) AS revenue_lkr
      FROM orders
      WHERE order_status NOT IN ('cancelled','returned','refunded')
        AND created_at >= datetime('now', '-30 days')
      GROUP BY date(created_at)
      ORDER BY day ASC
    `),
  ]);

  const sales = (salesRes.results[0] ?? {}) as Record<string, number>;
  const expenses = (expensesRes.results[0] ?? { total_expenses_lkr: 0 }) as { total_expenses_lkr: number };
  const grossProfit = (sales.product_sales_lkr ?? 0) - (sales.total_cogs_lkr ?? 0);
  const netProfit = grossProfit - (expenses.total_expenses_lkr ?? 0);

  return c.json({
    period,
    counts: countsRes.results[0],
    financials: {
      ...sales,
      total_expenses_lkr: expenses.total_expenses_lkr,
      gross_profit_lkr: grossProfit,
      net_profit_lkr: netProfit,
    },
    bestSellers: bestSellersRes.results,
    lowStock: lowStockRes.results,
    productProfits: productProfitRes.results,
    dailySales: dailySalesRes.results,
  });
});

adminRoutes.get('/analytics/export', async (c) => {
  const type = c.req.query('type') ?? 'orders';
  if (type === 'products') {
    const res = await c.env.DB.prepare(
      `SELECT sku, name, regular_price_lkr, discount_price_lkr, supplier_cost_lkr,
              (COALESCE(discount_price_lkr, regular_price_lkr) - supplier_cost_lkr) AS unit_profit_lkr,
              stock_qty, low_stock_threshold, availability_status, is_published
       FROM products ORDER BY name ASC`
    ).all<Record<string, unknown>>();
    const csv = toCsv(
      ['sku', 'name', 'regular_price_lkr', 'discount_price_lkr', 'supplier_cost_lkr', 'unit_profit_lkr', 'stock_qty', 'low_stock_threshold', 'availability_status', 'is_published'],
      res.results
    );
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="rgadgets-products-profit.csv"',
      },
    });
  }

  if (type === 'expenses') {
    const res = await c.env.DB.prepare(
      `SELECT id, expense_date, title, category, amount_lkr, notes FROM expenses ORDER BY expense_date DESC`
    ).all<Record<string, unknown>>();
    const csv = toCsv(['id', 'expense_date', 'title', 'category', 'amount_lkr', 'notes'], res.results);
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="rgadgets-expenses.csv"',
      },
    });
  }

  const res = await c.env.DB.prepare(
    `SELECT order_number, created_at, customer_name, customer_phone, district,
            payment_method, payment_status, order_status, subtotal_lkr, discount_lkr,
            delivery_fee_lkr, total_lkr, total_cost_lkr, (subtotal_lkr - discount_lkr - total_cost_lkr) AS gross_profit_lkr,
            courier_name, tracking_number
     FROM orders ORDER BY created_at DESC LIMIT 2000`
  ).all<Record<string, unknown>>();
  const csv = toCsv(
    ['order_number', 'created_at', 'customer_name', 'customer_phone', 'district', 'payment_method', 'payment_status', 'order_status', 'subtotal_lkr', 'discount_lkr', 'delivery_fee_lkr', 'total_lkr', 'total_cost_lkr', 'gross_profit_lkr', 'courier_name', 'tracking_number'],
    res.results
  );
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="rgadgets-orders.csv"',
    },
  });
});

// ============================================================
// 2. IMAGE UPLOAD TO R2 (Browser-compressed WebP/JPEG/PNG)
// ============================================================

adminRoutes.post('/upload', async (c) => {
  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: 'Multipart form data required' }, 400);

  const file = formData.get('file');
  const thumb = formData.get('thumb');
  const folder = String(formData.get('folder') ?? 'products').replace(/[^a-z0-9_-]/gi, '') || 'products';

  if (!(file instanceof File)) {
    return c.json({ error: 'Image file is required' }, 400);
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return c.json({ error: 'Only WebP, JPEG, PNG, or AVIF images are allowed' }, 400);
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return c.json({ error: 'Image exceeds 5 MB limit' }, 400);
  }

  const ext = file.type === 'image/webp' ? 'webp' : file.type === 'image/png' ? 'png' : file.type === 'image/avif' ? 'avif' : 'jpg';
  const id = crypto.randomUUID();
  const imageKey = `${folder}/${id}.${ext}`;

  await c.env.IMAGES.put(imageKey, file.stream(), {
    httpMetadata: {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  let thumbKey = '';
  if (thumb instanceof File && ALLOWED_IMAGE_MIME_TYPES.includes(thumb.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]) && thumb.size <= MAX_IMAGE_UPLOAD_BYTES) {
    thumbKey = `${folder}/${id}-thumb.${ext}`;
    await c.env.IMAGES.put(thumbKey, thumb.stream(), {
      httpMetadata: {
        contentType: thumb.type,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });
  }

  return c.json(
    {
      image_key: imageKey,
      thumb_key: thumbKey || imageKey,
      url: `/img/${imageKey}`,
      thumb_url: `/img/${thumbKey || imageKey}`,
    },
    201
  );
});

adminRoutes.delete('/upload/*', async (c) => {
  const key = c.req.path.replace(/^\/api\/admin\/upload\//, '');
  if (!key || key.includes('..')) return c.json({ error: 'Invalid key' }, 400);
  await c.env.IMAGES.delete(key);
  return c.json({ ok: true });
});

// ============================================================
// 3. PRODUCTS CRUD + INVENTORY
// ============================================================

adminRoutes.get('/products', async (c) => {
  const { page, limit } = paginationSchema.parse({
    page: c.req.query('page'),
    limit: c.req.query('limit'),
  });
  const offset = (page - 1) * limit;
  const search = c.req.query('search')?.trim();
  const categoryId = Number(c.req.query('category_id'));
  const lowStock = c.req.query('low_stock') === '1';

  const where: string[] = ['1 = 1'];
  const params: unknown[] = [];
  if (search) {
    where.push('(p.name LIKE ? OR p.sku LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (Number.isInteger(categoryId) && categoryId > 0) {
    where.push('p.category_id = ?');
    params.push(categoryId);
  }
  if (lowStock) {
    where.push('p.stock_qty <= p.low_stock_threshold');
  }

  const whereSql = where.join(' AND ');
  const [countRes, rowsRes] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT COUNT(*) AS total FROM products p WHERE ${whereSql}`).bind(...params),
    c.env.DB.prepare(
      `SELECT p.*, c.name AS category_name, b.name AS brand_name,
              (COALESCE(p.discount_price_lkr, p.regular_price_lkr) - p.supplier_cost_lkr) AS unit_profit_lkr,
              (SELECT COALESCE(thumb_key, image_key) FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS thumb_key
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN brands b ON b.id = p.brand_id
       WHERE ${whereSql}
       ORDER BY p.updated_at DESC
       LIMIT ? OFFSET ?`
    ).bind(...params, limit, offset),
  ]);

  const total = Number((countRes.results[0] as { total?: number } | undefined)?.total ?? 0);
  return c.json({
    items: rowsRes.results,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

adminRoutes.get('/products/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const [prodRes, imgRes, modelRes] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT * FROM products WHERE id = ? LIMIT 1`).bind(id),
    c.env.DB.prepare(`SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order ASC`).bind(id),
    c.env.DB.prepare(`SELECT phone_model_id FROM product_phone_models WHERE product_id = ?`).bind(id),
  ]);
  if (!prodRes.results[0]) return c.json({ error: 'Product not found' }, 404);
  return c.json({
    product: prodRes.results[0],
    images: imgRes.results,
    phone_model_ids: (modelRes.results as Array<{ phone_model_id: number }>).map((r) => r.phone_model_id),
  });
});

adminRoutes.post('/products', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;

  const insert = await c.env.DB.prepare(
    `INSERT INTO products (
      sku, name, name_si, name_ta, slug, category_id, subcategory_id, brand_id, supplier_id,
      short_description, description, regular_price_lkr, discount_price_lkr, supplier_cost_lkr,
      stock_qty, low_stock_threshold, colors_json, specs_json, warranty_period, condition,
      is_featured, is_best_seller, is_new_arrival, is_flash_deal, flash_deal_ends_at,
      is_combo_pack, is_published, availability_status, seo_title, seo_description
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      d.sku, d.name, d.name_si, d.name_ta, d.slug, d.category_id, d.subcategory_id ?? null,
      d.brand_id ?? null, d.supplier_id ?? null, d.short_description, d.description,
      d.regular_price_lkr, d.discount_price_lkr ?? null, d.supplier_cost_lkr,
      d.stock_qty, d.low_stock_threshold, JSON.stringify(d.colors), JSON.stringify(d.specs),
      d.warranty_period, d.condition, d.is_featured ? 1 : 0, d.is_best_seller ? 1 : 0,
      d.is_new_arrival ? 1 : 0, d.is_flash_deal ? 1 : 0, d.flash_deal_ends_at ?? null,
      d.is_combo_pack ? 1 : 0, d.is_published ? 1 : 0, d.availability_status,
      d.seo_title, d.seo_description
    )
    .run();

  const productId = Number(insert.meta.last_row_id);
  const stmts: D1PreparedStatement[] = [];
  d.images.forEach((img, idx) => {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO product_images (product_id, image_key, thumb_key, alt_text, sort_order, is_primary)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(productId, img.image_key, img.thumb_key, img.alt_text, idx, idx === 0 || img.is_primary ? 1 : 0)
    );
  });
  for (const modelId of d.phone_model_ids) {
    stmts.push(
      c.env.DB.prepare(`INSERT OR IGNORE INTO product_phone_models (product_id, phone_model_id) VALUES (?, ?)`).bind(productId, modelId)
    );
  }
  if (stmts.length > 0) await c.env.DB.batch(stmts);

  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ id: productId }, 201);
});

adminRoutes.put('/products/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => null);
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE products SET
        sku = ?, name = ?, name_si = ?, name_ta = ?, slug = ?, category_id = ?, subcategory_id = ?,
        brand_id = ?, supplier_id = ?, short_description = ?, description = ?,
        regular_price_lkr = ?, discount_price_lkr = ?, supplier_cost_lkr = ?,
        stock_qty = ?, low_stock_threshold = ?, colors_json = ?, specs_json = ?,
        warranty_period = ?, condition = ?, is_featured = ?, is_best_seller = ?,
        is_new_arrival = ?, is_flash_deal = ?, flash_deal_ends_at = ?, is_combo_pack = ?,
        is_published = ?, availability_status = ?, seo_title = ?, seo_description = ?,
        updated_at = datetime('now')
      WHERE id = ?`
    ).bind(
      d.sku, d.name, d.name_si, d.name_ta, d.slug, d.category_id, d.subcategory_id ?? null,
      d.brand_id ?? null, d.supplier_id ?? null, d.short_description, d.description,
      d.regular_price_lkr, d.discount_price_lkr ?? null, d.supplier_cost_lkr,
      d.stock_qty, d.low_stock_threshold, JSON.stringify(d.colors), JSON.stringify(d.specs),
      d.warranty_period, d.condition, d.is_featured ? 1 : 0, d.is_best_seller ? 1 : 0,
      d.is_new_arrival ? 1 : 0, d.is_flash_deal ? 1 : 0, d.flash_deal_ends_at ?? null,
      d.is_combo_pack ? 1 : 0, d.is_published ? 1 : 0, d.availability_status,
      d.seo_title, d.seo_description, id
    ),
    c.env.DB.prepare(`DELETE FROM product_images WHERE product_id = ?`).bind(id),
    c.env.DB.prepare(`DELETE FROM product_phone_models WHERE product_id = ?`).bind(id),
  ];

  d.images.forEach((img, idx) => {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO product_images (product_id, image_key, thumb_key, alt_text, sort_order, is_primary)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(id, img.image_key, img.thumb_key, img.alt_text, idx, idx === 0 || img.is_primary ? 1 : 0)
    );
  });
  for (const modelId of d.phone_model_ids) {
    stmts.push(
      c.env.DB.prepare(`INSERT OR IGNORE INTO product_phone_models (product_id, phone_model_id) VALUES (?, ?)`).bind(id, modelId)
    );
  }

  await c.env.DB.batch(stmts);
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.patch('/products/:id/quick', async (c) => {
  const id = Number(c.req.param('id'));
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const updates: string[] = [];
  const params: unknown[] = [];

  if (typeof body.is_featured === 'boolean') {
    updates.push('is_featured = ?');
    params.push(body.is_featured ? 1 : 0);
  }
  if (typeof body.is_published === 'boolean') {
    updates.push('is_published = ?');
    params.push(body.is_published ? 1 : 0);
  }
  if (typeof body.stock_qty === 'number' && Number.isInteger(body.stock_qty) && body.stock_qty >= 0) {
    updates.push('stock_qty = ?');
    params.push(body.stock_qty);
    updates.push(`availability_status = ?`);
    params.push(body.stock_qty > 0 ? 'in_stock' : 'out_of_stock');
  }
  if (updates.length === 0) return c.json({ error: 'No valid fields provided' }, 400);

  updates.push(`updated_at = datetime('now')`);
  await c.env.DB.prepare(`UPDATE products SET ${updates.join(', ')} WHERE id = ?`)
    .bind(...params, id)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.delete('/products/:id', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare(`DELETE FROM products WHERE id = ?`).bind(id).run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

// ============================================================
// 4. CATEGORIES, BRANDS, PHONE MODELS, SUPPLIERS
// ============================================================

adminRoutes.get('/categories', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
     FROM categories c ORDER BY c.sort_order ASC, c.name ASC`
  ).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/categories', async (c) => {
  const parsed = categorySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    `INSERT INTO categories (parent_id, name, name_si, name_ta, slug, description, image_key, image_alt, sort_order, is_active, seo_title, seo_description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(d.parent_id ?? null, d.name, d.name_si, d.name_ta, d.slug, d.description, d.image_key, d.image_alt, d.sort_order, d.is_active ? 1 : 0, d.seo_title, d.seo_description)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/categories/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = categorySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE categories SET parent_id = ?, name = ?, name_si = ?, name_ta = ?, slug = ?, description = ?, image_key = ?, image_alt = ?, sort_order = ?, is_active = ?, seo_title = ?, seo_description = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(d.parent_id ?? null, d.name, d.name_si, d.name_ta, d.slug, d.description, d.image_key, d.image_alt, d.sort_order, d.is_active ? 1 : 0, d.seo_title, d.seo_description, id)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.delete('/categories/:id', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare(`DELETE FROM categories WHERE id = ?`).bind(id).run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.get('/brands', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM brands ORDER BY sort_order ASC, name ASC`).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/brands', async (c) => {
  const parsed = brandSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    `INSERT INTO brands (name, slug, brand_type, logo_key, logo_alt, is_featured, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(d.name, d.slug, d.brand_type, d.logo_key, d.logo_alt, d.is_featured ? 1 : 0, d.sort_order, d.is_active ? 1 : 0)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/brands/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = brandSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE brands SET name = ?, slug = ?, brand_type = ?, logo_key = ?, logo_alt = ?, is_featured = ?, sort_order = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(d.name, d.slug, d.brand_type, d.logo_key, d.logo_alt, d.is_featured ? 1 : 0, d.sort_order, d.is_active ? 1 : 0, id)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.delete('/brands/:id', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare(`DELETE FROM brands WHERE id = ?`).bind(id).run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.get('/phone-models', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT pm.*, b.name AS brand_name FROM phone_models pm INNER JOIN brands b ON b.id = pm.brand_id ORDER BY b.sort_order ASC, pm.sort_order ASC, pm.name ASC`
  ).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/phone-models', async (c) => {
  const parsed = phoneModelSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    `INSERT INTO phone_models (brand_id, name, slug, release_year, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(d.brand_id, d.name, d.slug, d.release_year ?? null, d.sort_order, d.is_active ? 1 : 0)
    .run();
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/phone-models/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = phoneModelSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE phone_models SET brand_id = ?, name = ?, slug = ?, release_year = ?, sort_order = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(d.brand_id, d.name, d.slug, d.release_year ?? null, d.sort_order, d.is_active ? 1 : 0, id)
    .run();
  return c.json({ ok: true });
});

adminRoutes.delete('/phone-models/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM phone_models WHERE id = ?`).bind(Number(c.req.param('id'))).run();
  return c.json({ ok: true });
});

adminRoutes.get('/suppliers', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM suppliers ORDER BY name ASC`).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/suppliers', async (c) => {
  const parsed = supplierSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    `INSERT INTO suppliers (name, contact_person, phone, email, address, notes, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(d.name, d.contact_person, d.phone, d.email, d.address, d.notes, d.is_active ? 1 : 0)
    .run();
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/suppliers/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = supplierSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE suppliers SET name = ?, contact_person = ?, phone = ?, email = ?, address = ?, notes = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(d.name, d.contact_person, d.phone, d.email, d.address, d.notes, d.is_active ? 1 : 0, id)
    .run();
  return c.json({ ok: true });
});

adminRoutes.delete('/suppliers/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM suppliers WHERE id = ?`).bind(Number(c.req.param('id'))).run();
  return c.json({ ok: true });
});

// ============================================================
// 5. ORDERS, CUSTOMERS, DELIVERY ZONES, COUPONS, EXPENSES
// ============================================================

adminRoutes.get('/orders', async (c) => {
  const { page, limit } = paginationSchema.parse({
    page: c.req.query('page'),
    limit: c.req.query('limit'),
  });
  const offset = (page - 1) * limit;
  const status = c.req.query('status');
  const search = c.req.query('search')?.trim();

  const where: string[] = ['1 = 1'];
  const params: unknown[] = [];
  if (status) {
    where.push('order_status = ?');
    params.push(status);
  }
  if (search) {
    where.push('(order_number LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  const whereSql = where.join(' AND ');

  const [countRes, rowsRes] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT COUNT(*) AS total FROM orders WHERE ${whereSql}`).bind(...params),
    c.env.DB.prepare(`SELECT * FROM orders WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`).bind(...params, limit, offset),
  ]);
  const total = Number((countRes.results[0] as { total?: number } | undefined)?.total ?? 0);
  return c.json({
    items: rowsRes.results,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

adminRoutes.get('/orders/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const [orderRes, itemsRes, historyRes] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT * FROM orders WHERE id = ? LIMIT 1`).bind(id),
    c.env.DB.prepare(`SELECT * FROM order_items WHERE order_id = ?`).bind(id),
    c.env.DB.prepare(`SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC`).bind(id),
  ]);
  if (!orderRes.results[0]) return c.json({ error: 'Order not found' }, 404);
  return c.json({
    order: orderRes.results[0],
    items: itemsRes.results,
    history: historyRes.results,
  });
});

adminRoutes.patch('/orders/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = orderAdminUpdateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const admin = c.get('adminUser')!;

  const updates: string[] = [];
  const params: unknown[] = [];
  if (d.order_status !== undefined) { updates.push('order_status = ?'); params.push(d.order_status); }
  if (d.payment_status !== undefined) { updates.push('payment_status = ?'); params.push(d.payment_status); }
  if (d.payment_reference !== undefined) { updates.push('payment_reference = ?'); params.push(d.payment_reference); }
  if (d.courier_name !== undefined) { updates.push('courier_name = ?'); params.push(d.courier_name); }
  if (d.tracking_number !== undefined) { updates.push('tracking_number = ?'); params.push(d.tracking_number); }
  if (d.estimated_delivery_date !== undefined) { updates.push('estimated_delivery_date = ?'); params.push(d.estimated_delivery_date); }

  if (updates.length === 0) return c.json({ error: 'Nothing to update' }, 400);
  updates.push(`updated_at = datetime('now')`);

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`).bind(...params, id),
  ];
  if (d.order_status) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)`
      ).bind(id, d.order_status, d.status_note ?? '', admin.email)
    );
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

adminRoutes.get('/customers', async (c) => {
  const { page, limit } = paginationSchema.parse({
    page: c.req.query('page'),
    limit: c.req.query('limit'),
  });
  const offset = (page - 1) * limit;
  const [countRes, rowsRes] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT COUNT(*) AS total FROM customers`),
    c.env.DB.prepare(
      `SELECT cu.id, cu.name, cu.email, cu.phone, cu.default_district, cu.is_active, cu.created_at,
              (SELECT COUNT(*) FROM orders o WHERE o.customer_id = cu.id) AS order_count,
              (SELECT COALESCE(SUM(o.total_lkr), 0) FROM orders o WHERE o.customer_id = cu.id AND o.order_status NOT IN ('cancelled','returned','refunded')) AS total_spent_lkr
       FROM customers cu ORDER BY cu.created_at DESC LIMIT ? OFFSET ?`
    ).bind(limit, offset),
  ]);
  const total = Number((countRes.results[0] as { total?: number } | undefined)?.total ?? 0);
  return c.json({
    items: rowsRes.results,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

adminRoutes.get('/delivery-zones', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM delivery_zones ORDER BY sort_order ASC, district ASC`).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/delivery-zones', async (c) => {
  const parsed = deliveryZoneSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    `INSERT INTO delivery_zones (district, delivery_fee_lkr, estimated_days, is_active, sort_order) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(d.district, d.delivery_fee_lkr, d.estimated_days, d.is_active ? 1 : 0, d.sort_order)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/delivery-zones/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = deliveryZoneSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE delivery_zones SET district = ?, delivery_fee_lkr = ?, estimated_days = ?, is_active = ?, sort_order = ? WHERE id = ?`
  )
    .bind(d.district, d.delivery_fee_lkr, d.estimated_days, d.is_active ? 1 : 0, d.sort_order, id)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.delete('/delivery-zones/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM delivery_zones WHERE id = ?`).bind(Number(c.req.param('id'))).run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.get('/coupons', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM coupons ORDER BY created_at DESC`).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/coupons', async (c) => {
  const parsed = couponSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_lkr, max_discount_lkr, usage_limit, starts_at, expires_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(d.code, d.description, d.discount_type, d.discount_value, d.min_order_lkr, d.max_discount_lkr ?? null, d.usage_limit ?? null, d.starts_at ?? null, d.expires_at ?? null, d.is_active ? 1 : 0)
    .run();
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/coupons/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = couponSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE coupons SET code = ?, description = ?, discount_type = ?, discount_value = ?, min_order_lkr = ?, max_discount_lkr = ?, usage_limit = ?, starts_at = ?, expires_at = ?, is_active = ? WHERE id = ?`
  )
    .bind(d.code, d.description, d.discount_type, d.discount_value, d.min_order_lkr, d.max_discount_lkr ?? null, d.usage_limit ?? null, d.starts_at ?? null, d.expires_at ?? null, d.is_active ? 1 : 0, id)
    .run();
  return c.json({ ok: true });
});

adminRoutes.delete('/coupons/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM coupons WHERE id = ?`).bind(Number(c.req.param('id'))).run();
  return c.json({ ok: true });
});

adminRoutes.get('/expenses', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM expenses ORDER BY expense_date DESC, id DESC LIMIT 200`).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/expenses', async (c) => {
  const parsed = expenseSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const admin = c.get('adminUser')!;
  const res = await c.env.DB.prepare(
    `INSERT INTO expenses (title, category, amount_lkr, expense_date, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(d.title, d.category, d.amount_lkr, d.expense_date, d.notes, admin.id)
    .run();
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.delete('/expenses/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM expenses WHERE id = ?`).bind(Number(c.req.param('id'))).run();
  return c.json({ ok: true });
});

// ============================================================
// 6. BANNERS, BLOG, CMS PAGES, FAQS, REVIEWS, ENQUIRIES, SETTINGS, USERS
// ============================================================

adminRoutes.get('/banners', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM banners ORDER BY sort_order ASC, id DESC`).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/banners', async (c) => {
  const parsed = bannerSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    `INSERT INTO banners (title, subtitle, badge_text, cta_text, cta_url, image_key, thumb_key, image_alt, placement, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(d.title, d.subtitle, d.badge_text, d.cta_text, d.cta_url, d.image_key, d.thumb_key, d.image_alt, d.placement, d.sort_order, d.is_active ? 1 : 0)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/banners/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = bannerSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE banners SET title = ?, subtitle = ?, badge_text = ?, cta_text = ?, cta_url = ?, image_key = ?, thumb_key = ?, image_alt = ?, placement = ?, sort_order = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(d.title, d.subtitle, d.badge_text, d.cta_text, d.cta_url, d.image_key, d.thumb_key, d.image_alt, d.placement, d.sort_order, d.is_active ? 1 : 0, id)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.delete('/banners/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM banners WHERE id = ?`).bind(Number(c.req.param('id'))).run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.get('/blog', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM blog_posts ORDER BY created_at DESC`).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/blog', async (c) => {
  const parsed = blogPostSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    `INSERT INTO blog_posts (title, slug, excerpt, content, cover_image_key, cover_thumb_key, cover_alt, author_name, tags_json, is_published, published_at, seo_title, seo_description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END, ?, ?)`
  )
    .bind(d.title, d.slug, d.excerpt, d.content, d.cover_image_key, d.cover_thumb_key, d.cover_alt, d.author_name, JSON.stringify(d.tags), d.is_published ? 1 : 0, d.is_published ? 1 : 0, d.seo_title, d.seo_description)
    .run();
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/blog/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = blogPostSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE blog_posts SET title = ?, slug = ?, excerpt = ?, content = ?, cover_image_key = ?, cover_thumb_key = ?, cover_alt = ?, author_name = ?, tags_json = ?, is_published = ?, published_at = CASE WHEN ? = 1 AND published_at IS NULL THEN datetime('now') ELSE published_at END, seo_title = ?, seo_description = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(d.title, d.slug, d.excerpt, d.content, d.cover_image_key, d.cover_thumb_key, d.cover_alt, d.author_name, JSON.stringify(d.tags), d.is_published ? 1 : 0, d.is_published ? 1 : 0, d.seo_title, d.seo_description, id)
    .run();
  return c.json({ ok: true });
});

adminRoutes.delete('/blog/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM blog_posts WHERE id = ?`).bind(Number(c.req.param('id'))).run();
  return c.json({ ok: true });
});

adminRoutes.get('/pages', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM cms_pages ORDER BY title ASC`).all();
  return c.json({ items: res.results });
});

adminRoutes.put('/pages/:slug', async (c) => {
  const slug = c.req.param('slug');
  const parsed = cmsPageSchema.safeParse({ ...(await c.req.json().catch(() => ({}))), slug });
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `INSERT INTO cms_pages (slug, title, content, seo_title, seo_description, is_published, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(slug) DO UPDATE SET title = excluded.title, content = excluded.content, seo_title = excluded.seo_title, seo_description = excluded.seo_description, is_published = excluded.is_published, updated_at = datetime('now')`
  )
    .bind(d.slug, d.title, d.content, d.seo_title, d.seo_description, d.is_published ? 1 : 0)
    .run();
  return c.json({ ok: true });
});

adminRoutes.get('/faqs', async (c) => {
  const res = await c.env.DB.prepare(`SELECT * FROM faqs ORDER BY sort_order ASC, id ASC`).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/faqs', async (c) => {
  const parsed = faqSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    `INSERT INTO faqs (category, question, answer, sort_order, is_published) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(d.category, d.question, d.answer, d.sort_order, d.is_published ? 1 : 0)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/faqs/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = faqSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE faqs SET category = ?, question = ?, answer = ?, sort_order = ?, is_published = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(d.category, d.question, d.answer, d.sort_order, d.is_published ? 1 : 0, id)
    .run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.delete('/faqs/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM faqs WHERE id = ?`).bind(Number(c.req.param('id'))).run();
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.get('/reviews', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT r.*, p.name AS product_name FROM product_reviews r INNER JOIN products p ON p.id = r.product_id ORDER BY r.created_at DESC LIMIT 200`
  ).all();
  return c.json({ items: res.results });
});

adminRoutes.patch('/reviews/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = (await c.req.json().catch(() => ({}))) as { is_approved?: boolean; is_verified_purchase?: boolean };
  const review = await c.env.DB.prepare(`SELECT product_id FROM product_reviews WHERE id = ?`).bind(id).first<{ product_id: number }>();
  if (!review) return c.json({ error: 'Review not found' }, 404);

  await c.env.DB.prepare(
    `UPDATE product_reviews SET is_approved = COALESCE(?, is_approved), is_verified_purchase = COALESCE(?, is_verified_purchase) WHERE id = ?`
  )
    .bind(
      typeof body.is_approved === 'boolean' ? (body.is_approved ? 1 : 0) : null,
      typeof body.is_verified_purchase === 'boolean' ? (body.is_verified_purchase ? 1 : 0) : null,
      id
    )
    .run();

  // Recalculate product rating stats
  await c.env.DB.prepare(
    `UPDATE products SET
      rating_count = (SELECT COUNT(*) FROM product_reviews WHERE product_id = ? AND is_approved = 1),
      rating_avg = COALESCE((SELECT ROUND(AVG(rating), 2) FROM product_reviews WHERE product_id = ? AND is_approved = 1), 0)
     WHERE id = ?`
  )
    .bind(review.product_id, review.product_id, review.product_id)
    .run();

  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

adminRoutes.delete('/reviews/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const review = await c.env.DB.prepare(`SELECT product_id FROM product_reviews WHERE id = ?`).bind(id).first<{ product_id: number }>();
  await c.env.DB.prepare(`DELETE FROM product_reviews WHERE id = ?`).bind(id).run();
  if (review) {
    await c.env.DB.prepare(
      `UPDATE products SET
        rating_count = (SELECT COUNT(*) FROM product_reviews WHERE product_id = ? AND is_approved = 1),
        rating_avg = COALESCE((SELECT ROUND(AVG(rating), 2) FROM product_reviews WHERE product_id = ? AND is_approved = 1), 0)
       WHERE id = ?`
    )
      .bind(review.product_id, review.product_id, review.product_id)
      .run();
  }
  return c.json({ ok: true });
});

adminRoutes.get('/enquiries', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT e.*, p.name AS product_name FROM enquiries e LEFT JOIN products p ON p.id = e.product_id ORDER BY e.created_at DESC LIMIT 200`
  ).all();
  return c.json({ items: res.results });
});

adminRoutes.patch('/enquiries/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = enquiryStatusUpdateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid status' }, 400);
  await c.env.DB.prepare(`UPDATE enquiries SET status = ?, updated_at = datetime('now') WHERE id = ?`)
    .bind(parsed.data.status, id)
    .run();
  return c.json({ ok: true });
});

adminRoutes.delete('/enquiries/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM enquiries WHERE id = ?`).bind(Number(c.req.param('id'))).run();
  return c.json({ ok: true });
});

adminRoutes.get('/settings', async (c) => {
  const res = await c.env.DB.prepare(`SELECT key, value FROM site_settings`).all<{ key: string; value: string }>();
  const settings: Record<string, string> = {};
  for (const r of res.results) settings[r.key] = r.value;
  return c.json({ settings });
});

adminRoutes.put('/settings', async (c) => {
  const parsed = siteSettingsUpdateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid settings payload' }, 400);
  const stmts = Object.entries(parsed.data).map(([k, v]) =>
    c.env.DB.prepare(
      `INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    ).bind(k, v)
  );
  if (stmts.length > 0) await c.env.DB.batch(stmts);
  invalidatePublic(new URL(c.req.url).origin, c.executionCtx);
  return c.json({ ok: true });
});

// Owner-only Admin User Management
adminRoutes.get('/users', requireOwner, async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT id, email, name, role, is_active, created_at FROM admin_users ORDER BY id ASC`
  ).all();
  return c.json({ items: res.results });
});

adminRoutes.post('/users', requireOwner, async (c) => {
  const parsed = adminUserCreateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;
  const { salt, hash } = await hashPassword(d.password);
  const res = await c.env.DB.prepare(
    `INSERT INTO admin_users (email, name, role, password_hash, password_salt, is_active) VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(d.email, d.name, d.role, hash, salt, d.is_active ? 1 : 0)
    .run();
  return c.json({ id: Number(res.meta.last_row_id) }, 201);
});

adminRoutes.put('/users/:id', requireOwner, async (c) => {
  const id = Number(c.req.param('id'));
  const parsed = adminUserUpdateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Validation failed', issues: parsed.error.issues }, 400);
  const d = parsed.data;

  const updates: string[] = [];
  const params: unknown[] = [];
  if (d.name !== undefined) { updates.push('name = ?'); params.push(d.name); }
  if (d.role !== undefined) { updates.push('role = ?'); params.push(d.role); }
  if (d.is_active !== undefined) { updates.push('is_active = ?'); params.push(d.is_active ? 1 : 0); }
  if (d.password) {
    const { salt, hash } = await hashPassword(d.password);
    updates.push('password_hash = ?', 'password_salt = ?');
    params.push(hash, salt);
  }
  if (updates.length === 0) return c.json({ error: 'Nothing to update' }, 400);
  updates.push(`updated_at = datetime('now')`);

  await c.env.DB.prepare(`UPDATE admin_users SET ${updates.join(', ')} WHERE id = ?`).bind(...params, id).run();
  return c.json({ ok: true });
});

adminRoutes.delete('/users/:id', requireOwner, async (c) => {
  const id = Number(c.req.param('id'));
  const current = c.get('adminUser')!;
  if (id === current.id) {
    return c.json({ error: 'You cannot delete your own account' }, 400);
  }
  await c.env.DB.prepare(`DELETE FROM admin_users WHERE id = ?`).bind(id).run();
  return c.json({ ok: true });
});
