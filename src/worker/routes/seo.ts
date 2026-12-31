import { Hono } from 'hono';
import type { AppEnv, WorkerEnv } from '../types';

export const seoRoutes = new Hono<AppEnv>();

seoRoutes.get('/robots.txt', (c) => {
  const siteUrl = (c.env.SITE_URL || new URL(c.req.url).origin).replace(/\/$/, '');
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/*',
    'Disallow: /api/',
    'Disallow: /checkout',
    'Disallow: /cart',
    'Disallow: /account',
    'Disallow: /login',
    'Disallow: /register',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
  ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
});

function escapeXml(str: string): string {
  return str.replace(/[<>&'"]/g, (ch) => {
    switch (ch) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case "'": return '&apos;';
      case '"': return '&quot;';
      default: return ch;
    }
  });
}

seoRoutes.get('/sitemap.xml', async (c) => {
  const siteUrl = (c.env.SITE_URL || new URL(c.req.url).origin).replace(/\/$/, '');

  const [products, categories, brands, models, posts, pages] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT slug, updated_at FROM products WHERE is_published = 1`),
    c.env.DB.prepare(`SELECT slug, updated_at FROM categories WHERE is_active = 1`),
    c.env.DB.prepare(`SELECT slug, updated_at FROM brands WHERE is_active = 1 AND brand_type IN ('phone','both')`),
    c.env.DB.prepare(`SELECT slug, updated_at FROM phone_models WHERE is_active = 1`),
    c.env.DB.prepare(`SELECT slug, updated_at FROM blog_posts WHERE is_published = 1`),
    c.env.DB.prepare(`SELECT slug, updated_at FROM cms_pages WHERE is_published = 1`),
  ]);

  const urls: Array<{ loc: string; lastmod?: string; priority: string }> = [
    { loc: `${siteUrl}/`, priority: '1.0' },
    { loc: `${siteUrl}/shop`, priority: '0.9' },
    { loc: `${siteUrl}/categories`, priority: '0.8' },
    { loc: `${siteUrl}/brands`, priority: '0.8' },
    { loc: `${siteUrl}/phone-models`, priority: '0.8' },
    { loc: `${siteUrl}/new-arrivals`, priority: '0.8' },
    { loc: `${siteUrl}/best-sellers`, priority: '0.8' },
    { loc: `${siteUrl}/special-offers`, priority: '0.8' },
    { loc: `${siteUrl}/blog`, priority: '0.7' },
    { loc: `${siteUrl}/faq`, priority: '0.6' },
    { loc: `${siteUrl}/contact`, priority: '0.6' },
    { loc: `${siteUrl}/track-order`, priority: '0.5' },
  ];

  for (const r of categories.results as Array<{ slug: string; updated_at?: string }>) {
    urls.push({ loc: `${siteUrl}/category/${r.slug}`, lastmod: r.updated_at?.slice(0, 10), priority: '0.8' });
  }
  for (const r of brands.results as Array<{ slug: string; updated_at?: string }>) {
    urls.push({ loc: `${siteUrl}/brand/${r.slug}`, lastmod: r.updated_at?.slice(0, 10), priority: '0.7' });
  }
  for (const r of models.results as Array<{ slug: string; updated_at?: string }>) {
    urls.push({ loc: `${siteUrl}/phone/${r.slug}`, lastmod: r.updated_at?.slice(0, 10), priority: '0.7' });
  }
  for (const r of products.results as Array<{ slug: string; updated_at?: string }>) {
    urls.push({ loc: `${siteUrl}/products/${r.slug}`, lastmod: r.updated_at?.slice(0, 10), priority: '0.9' });
  }
  for (const r of posts.results as Array<{ slug: string; updated_at?: string }>) {
    urls.push({ loc: `${siteUrl}/blog/${r.slug}`, lastmod: r.updated_at?.slice(0, 10), priority: '0.7' });
  }
  for (const r of pages.results as Array<{ slug: string; updated_at?: string }>) {
    urls.push({ loc: `${siteUrl}/${r.slug}`, lastmod: r.updated_at?.slice(0, 10), priority: '0.5' });
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`
    ),
    '</urlset>',
  ].join('\n');

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  });
});

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const NOINDEX_PREFIXES = ['/admin', '/checkout', '/cart', '/account', '/login', '/register'];

export async function injectSeoHtml(
  env: WorkerEnv,
  request: Request,
  htmlResponse: Response
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const siteUrl = (env.SITE_URL || url.origin).replace(/\/$/, '');
  const canonical = `${siteUrl}${path}`;

  if (NOINDEX_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    return new HTMLRewriter()
      .on('head', {
        element(el) {
          el.append('<meta name="robots" content="noindex, nofollow" />', { html: true });
        },
      })
      .transform(htmlResponse);
  }

  const settingsRes = await env.DB.prepare(`SELECT key, value FROM site_settings`).all<{ key: string; value: string }>();
  const s: Record<string, string> = {};
  for (const r of settingsRes.results) s[r.key] = r.value;

  const businessName = s.business_name || 'RGadgets – Powered by RSolutions';
  let title = s.seo_default_title || `${businessName} | Mobile Phone Accessories Sri Lanka`;
  let description =
    s.seo_default_description ||
    'Upgrade Your Mobile Experience. Authentic phone cases, tempered glass, fast chargers, power banks & earbuds with islandwide delivery across Sri Lanka.';
  let ogImage = `${siteUrl}/favicon.svg`;
  let ogType = 'website';

  const sameAs = [s.facebook_url, s.instagram_url, s.tiktok_url].filter(Boolean);
  const jsonLdBlocks: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'MobilePhoneStore',
      name: businessName,
      url: siteUrl,
      description,
      telephone: s.telephone || undefined,
      email: s.email || undefined,
      openingHours: s.business_hours || undefined,
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'LK',
        streetAddress: s.address || 'Colombo, Sri Lanka',
      },
      areaServed: 'Sri Lanka',
      priceRange: 'LKR',
      ...(sameAs.length > 0 ? { sameAs } : {}),
    },
  ];

  if (path.startsWith('/products/')) {
    const slug = path.replace(/^\/products\//, '').split('/')[0];
    const prod = await env.DB.prepare(
      `SELECT p.name, p.slug, p.short_description, p.regular_price_lkr, p.discount_price_lkr,
              p.availability_status, p.sku, p.seo_title, p.seo_description, p.rating_avg, p.rating_count,
              c.name AS category_name, c.slug AS category_slug, b.name AS brand_name,
              (SELECT image_key FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, sort_order ASC LIMIT 1) AS image_key
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN brands b ON b.id = p.brand_id
       WHERE p.slug = ? AND p.is_published = 1 LIMIT 1`
    )
      .bind(slug)
      .first<{
        name: string;
        slug: string;
        short_description: string;
        regular_price_lkr: number;
        discount_price_lkr: number | null;
        availability_status: string;
        sku: string;
        seo_title: string;
        seo_description: string;
        rating_avg: number;
        rating_count: number;
        category_name: string;
        category_slug: string;
        brand_name: string | null;
        image_key: string | null;
      }>();

    if (prod) {
      ogType = 'product';
      title = prod.seo_title || `${prod.name} | RGadgets Sri Lanka`;
      description = prod.seo_description || prod.short_description || description;
      if (prod.image_key) ogImage = `${siteUrl}/img/${prod.image_key}`;

      jsonLdBlocks.push({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: prod.name,
        sku: prod.sku,
        image: ogImage,
        description,
        brand: prod.brand_name ? { '@type': 'Brand', name: prod.brand_name } : undefined,
        offers: {
          '@type': 'Offer',
          url: canonical,
          priceCurrency: 'LKR',
          price: prod.discount_price_lkr ?? prod.regular_price_lkr,
          availability:
            prod.availability_status === 'out_of_stock'
              ? 'https://schema.org/OutOfStock'
              : 'https://schema.org/InStock',
        },
        ...(prod.rating_count > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: prod.rating_avg,
                reviewCount: prod.rating_count,
              },
            }
          : {}),
      });

      jsonLdBlocks.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
          { '@type': 'ListItem', position: 2, name: prod.category_name, item: `${siteUrl}/category/${prod.category_slug}` },
          { '@type': 'ListItem', position: 3, name: prod.name, item: canonical },
        ],
      });
    }
  } else if (path.startsWith('/category/')) {
    const slug = path.replace(/^\/category\//, '').split('/')[0];
    const cat = await env.DB.prepare(
      `SELECT name, description, seo_title, seo_description FROM categories WHERE slug = ? AND is_active = 1 LIMIT 1`
    )
      .bind(slug)
      .first<{ name: string; description: string; seo_title: string; seo_description: string }>();
    if (cat) {
      title = cat.seo_title || `${cat.name} in Sri Lanka | RGadgets`;
      description = cat.seo_description || cat.description || description;
      jsonLdBlocks.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
          { '@type': 'ListItem', position: 2, name: cat.name, item: canonical },
        ],
      });
    }
  } else if (path.startsWith('/brand/')) {
    const slug = path.replace(/^\/brand\//, '').split('/')[0];
    const brand = await env.DB.prepare(`SELECT name FROM brands WHERE slug = ? LIMIT 1`).bind(slug).first<{ name: string }>();
    if (brand) {
      title = `${brand.name} Mobile Accessories in Sri Lanka | RGadgets`;
      description = `Shop authentic cases, tempered glass, fast chargers, and accessories for ${brand.name} smartphones with islandwide delivery across Sri Lanka.`;
    }
  } else if (path.startsWith('/phone/')) {
    const slug = path.replace(/^\/phone\//, '').split('/')[0];
    const model = await env.DB.prepare(`SELECT name FROM phone_models WHERE slug = ? LIMIT 1`).bind(slug).first<{ name: string }>();
    if (model) {
      title = `${model.name} Accessories in Sri Lanka | RGadgets`;
      description = `Browse protective cases, screen protectors, and chargers compatible with ${model.name}. Fast delivery across Sri Lanka.`;
    }
  } else if (path.startsWith('/blog/')) {
    const slug = path.replace(/^\/blog\//, '').split('/')[0];
    const post = await env.DB.prepare(
      `SELECT title, excerpt, author_name, published_at, cover_image_key, seo_title, seo_description FROM blog_posts WHERE slug = ? AND is_published = 1 LIMIT 1`
    )
      .bind(slug)
      .first<{ title: string; excerpt: string; author_name: string; published_at: string; cover_image_key: string; seo_title: string; seo_description: string }>();
    if (post) {
      ogType = 'article';
      title = post.seo_title || `${post.title} | RGadgets Blog`;
      description = post.seo_description || post.excerpt || description;
      if (post.cover_image_key) ogImage = `${siteUrl}/img/${post.cover_image_key}`;
      jsonLdBlocks.push({
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: post.title,
        description,
        image: ogImage,
        datePublished: post.published_at,
        author: { '@type': 'Person', name: post.author_name },
        publisher: { '@type': 'Organization', name: businessName },
      });
    }
  } else if (path === '/faq' || path === '/') {
    if (path === '/faq') {
      title = `Frequently Asked Questions | ${businessName}`;
    }
    const faqs = await env.DB.prepare(`SELECT question, answer FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC LIMIT 12`).all<{ question: string; answer: string }>();
    if (faqs.results.length > 0) {
      jsonLdBlocks.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.results.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      });
    }
  } else {
    const cmsSlug = path.replace(/^\//, '');
    if (cmsSlug && !cmsSlug.includes('/')) {
      const page = await env.DB.prepare(
        `SELECT title, seo_title, seo_description FROM cms_pages WHERE slug = ? AND is_published = 1 LIMIT 1`
      )
        .bind(cmsSlug)
        .first<{ title: string; seo_title: string; seo_description: string }>();
      if (page) {
        title = page.seo_title || `${page.title} | RGadgets`;
        if (page.seo_description) description = page.seo_description;
      }
    }
  }

  const headInjection = [
    `<link rel="canonical" href="${escapeAttr(canonical)}" />`,
    `<meta property="og:type" content="${ogType}" />`,
    `<meta property="og:site_name" content="${escapeAttr(businessName)}" />`,
    `<meta property="og:title" content="${escapeAttr(title)}" />`,
    `<meta property="og:description" content="${escapeAttr(description)}" />`,
    `<meta property="og:url" content="${escapeAttr(canonical)}" />`,
    `<meta property="og:image" content="${escapeAttr(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(description)}" />`,
    ...jsonLdBlocks.map(
      (block) => `<script type="application/ld+json">${JSON.stringify(block).replace(/</g, '\\u003c')}</script>`
    ),
  ].join('\n    ');

  return new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(title);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', description);
      },
    })
    .on('head', {
      element(el) {
        el.append(headInjection, { html: true });
      },
    })
    .transform(htmlResponse);
}
