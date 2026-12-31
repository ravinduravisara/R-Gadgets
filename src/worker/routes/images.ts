import { Hono } from 'hono';
import type { AppEnv } from '../types';

export const imageRoutes = new Hono<AppEnv>();

// Serve R2 images with long immutable cache headers and zero server-side processing
imageRoutes.get('/img/*', async (c) => {
  const key = c.req.path.replace(/^\/img\//, '');
  if (!key || key.includes('..')) {
    return c.notFound();
  }

  const object = await c.env.IMAGES.get(key);
  if (!object) {
    return c.notFound();
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'image/webp');
  }

  return new Response(object.body, { headers });
});
