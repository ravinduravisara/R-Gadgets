import { getCookie } from 'hono/cookie';
import type { MiddlewareHandler } from 'hono';
import type { AdminSessionUser, AppEnv, CustomerSessionUser } from '../types';
import { hashSessionToken } from '../lib/crypto';
import { verifyCloudflareAccessJwt } from '../lib/security';

export const ADMIN_COOKIE_NAME = 'rg_admin_session';
export const CUSTOMER_COOKIE_NAME = 'rg_customer_session';

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  // Optional Cloudflare Access enforcement
  if (String(c.env.CF_ACCESS_ENABLED) === 'true') {
    const jwt = c.req.header('Cf-Access-Jwt-Assertion');
    if (!jwt) {
      return c.json({ error: 'Cloudflare Access authentication required' }, 401);
    }
    const verified = await verifyCloudflareAccessJwt(
      jwt,
      c.env.CF_ACCESS_TEAM_DOMAIN,
      c.env.CF_ACCESS_AUD
    );
    if (!verified) {
      return c.json({ error: 'Invalid Cloudflare Access token' }, 401);
    }
  }

  const rawToken = getCookie(c, ADMIN_COOKIE_NAME);
  if (!rawToken) {
    return c.json({ error: 'Authentication required' }, 401);
  }

  const tokenHash = await hashSessionToken(rawToken, c.env.SESSION_SECRET ?? '');
  const row = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.role
     FROM admin_sessions s
     INNER JOIN admin_users u ON u.id = s.user_id
     WHERE s.token_hash = ?
       AND s.expires_at > datetime('now')
       AND u.is_active = 1
     LIMIT 1`
  )
    .bind(tokenHash)
    .first<AdminSessionUser>();

  if (!row) {
    return c.json({ error: 'Session expired or invalid' }, 401);
  }

  c.set('adminUser', row);
  await next();
};

export const requireOwner: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = c.get('adminUser');
  if (!user || user.role !== 'owner') {
    return c.json({ error: 'Owner permissions required' }, 403);
  }
  await next();
};

export const optionalCustomer: MiddlewareHandler<AppEnv> = async (c, next) => {
  const rawToken = getCookie(c, CUSTOMER_COOKIE_NAME);
  if (rawToken) {
    const tokenHash = await hashSessionToken(rawToken, c.env.SESSION_SECRET ?? '');
    const row = await c.env.DB.prepare(
      `SELECT cu.id, cu.email, cu.name, cu.phone, cu.default_address, cu.default_district
       FROM customer_sessions s
       INNER JOIN customers cu ON cu.id = s.customer_id
       WHERE s.token_hash = ?
         AND s.expires_at > datetime('now')
         AND cu.is_active = 1
       LIMIT 1`
    )
      .bind(tokenHash)
      .first<CustomerSessionUser>();
    if (row) {
      c.set('customerUser', row);
    }
  }
  await next();
};

export const requireCustomer: MiddlewareHandler<AppEnv> = async (c, next) => {
  await optionalCustomer(c, async () => {});
  if (!c.get('customerUser')) {
    return c.json({ error: 'Customer login required' }, 401);
  }
  await next();
};
