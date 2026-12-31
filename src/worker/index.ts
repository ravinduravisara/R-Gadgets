import { Hono } from 'hono';
import type { AppEnv } from './types';
import { securityHeaders } from './lib/security';
import { authRoutes } from './routes/auth';
import { publicRoutes } from './routes/public';
import { adminRoutes } from './routes/admin';
import { imageRoutes } from './routes/images';
import { injectSeoHtml, seoRoutes } from './routes/seo';

const app = new Hono<AppEnv>();

// Global security headers
app.use('*', securityHeaders);

// Structured JSON error handler
app.onError((err, c) => {
  console.error(JSON.stringify({ level: 'error', path: c.req.path, message: err.message }));
  return c.json({ error: 'Internal server error' }, 500);
});

// Health check
app.get('/api/health', (c) => c.json({ ok: true, service: 'rgadgets-store' }));

// R2 image serving
app.route('/', imageRoutes);

// Dynamic robots.txt & sitemap.xml
app.route('/', seoRoutes);

// API routes
app.route('/api', authRoutes);
app.route('/api', publicRoutes);
app.route('/api/admin', adminRoutes);

// 404 for unknown API paths
app.all('/api/*', (c) => c.json({ error: 'API endpoint not found' }, 404));

// SPA Static Assets + HTMLRewriter SEO injection
app.get('*', async (c) => {
  const assetRes = await c.env.ASSETS.fetch(c.req.raw);
  const contentType = assetRes.headers.get('Content-Type') ?? '';
  if (contentType.includes('text/html')) {
    return injectSeoHtml(c.env, c.req.raw, assetRes);
  }
  return assetRes;
});

export default app;
