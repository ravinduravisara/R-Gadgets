import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppEnv } from '../types';
import {
  adminLoginSchema,
  customerLoginSchema,
  customerProfileUpdateSchema,
  customerRegisterSchema,
} from '../../shared/schemas';
import { generateRandomHex, hashPassword, hashSessionToken, verifyPassword } from '../lib/crypto';
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  getClientIp,
  recordFailedLogin,
  verifyTurnstile,
} from '../lib/security';
import {
  ADMIN_COOKIE_NAME,
  CUSTOMER_COOKIE_NAME,
  requireAdmin,
  requireCustomer,
} from '../middleware/auth';

const SESSION_DAYS = 7;

function isSecureRequest(url: string): boolean {
  return url.startsWith('https://');
}

export const authRoutes = new Hono<AppEnv>();

// ============================================================
// ADMIN AUTH (/api/admin/auth/*)
// ============================================================

authRoutes.post('/admin/auth/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid email or password format', issues: parsed.error.issues }, 400);
  }

  const { email, password } = parsed.data;
  const ip = getClientIp(c);
  const identifier = `admin:${email}`;

  const rate = await checkLoginRateLimit(c.env.DB, identifier, ip);
  if (!rate.allowed) {
    return c.json(
      { error: `Too many failed attempts. Try again in ${Math.ceil((rate.retryAfterSeconds ?? 60) / 60)} minutes.` },
      429
    );
  }

  const user = await c.env.DB.prepare(
    `SELECT id, email, name, role, password_hash, password_salt, is_active
     FROM admin_users WHERE email = ? LIMIT 1`
  )
    .bind(email)
    .first<{
      id: number;
      email: string;
      name: string;
      role: 'owner' | 'staff';
      password_hash: string;
      password_salt: string;
      is_active: number;
    }>();

  if (!user || user.is_active !== 1) {
    await recordFailedLogin(c.env.DB, identifier, ip);
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  const valid = await verifyPassword(password, user.password_salt, user.password_hash);
  if (!valid) {
    await recordFailedLogin(c.env.DB, identifier, ip);
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  await clearLoginAttempts(c.env.DB, identifier, ip);

  // Prune expired sessions to keep D1 lean
  c.executionCtx.waitUntil(
    c.env.DB.prepare(`DELETE FROM admin_sessions WHERE expires_at <= datetime('now')`).run()
  );

  const rawToken = generateRandomHex(32);
  const tokenHash = await hashSessionToken(rawToken, c.env.SESSION_SECRET ?? '');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();

  await c.env.DB.prepare(
    `INSERT INTO admin_sessions (user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?)`
  )
    .bind(user.id, tokenHash, ip, (c.req.header('User-Agent') ?? '').slice(0, 250), expiresAt)
    .run();

  setCookie(c, ADMIN_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isSecureRequest(c.req.url),
    sameSite: 'Strict',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });

  return c.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
});

authRoutes.post('/admin/auth/logout', async (c) => {
  const rawToken = getCookie(c, ADMIN_COOKIE_NAME);
  if (rawToken) {
    const tokenHash = await hashSessionToken(rawToken, c.env.SESSION_SECRET ?? '');
    await c.env.DB.prepare(`DELETE FROM admin_sessions WHERE token_hash = ?`).bind(tokenHash).run();
  }
  deleteCookie(c, ADMIN_COOKIE_NAME, { path: '/' });
  return c.json({ ok: true });
});

authRoutes.get('/admin/auth/me', requireAdmin, (c) => {
  return c.json({ user: c.get('adminUser') });
});

// ============================================================
// CUSTOMER AUTH (/api/auth/*)
// ============================================================

authRoutes.post('/auth/register', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = customerRegisterSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid registration data', issues: parsed.error.issues }, 400);
  }

  const ip = getClientIp(c);
  const turnstileOk = await verifyTurnstile(c.env, parsed.data.turnstile_token, ip);
  if (!turnstileOk) {
    return c.json({ error: 'Verification failed. Please complete the security check.' }, 400);
  }

  const existing = await c.env.DB.prepare(`SELECT id FROM customers WHERE email = ? LIMIT 1`)
    .bind(parsed.data.email)
    .first();
  if (existing) {
    return c.json({ error: 'An account with this email already exists' }, 409);
  }

  const { salt, hash } = await hashPassword(parsed.data.password);
  const insert = await c.env.DB.prepare(
    `INSERT INTO customers (name, email, phone, password_hash, password_salt)
     VALUES (?, ?, ?, ?, ?)`
  )
    .bind(parsed.data.name, parsed.data.email, parsed.data.phone, hash, salt)
    .run();

  const customerId = Number(insert.meta.last_row_id);
  const rawToken = generateRandomHex(32);
  const tokenHash = await hashSessionToken(rawToken, c.env.SESSION_SECRET ?? '');
  const expiresAt = new Date(Date.now() + 30 * 86400 * 1000).toISOString();

  await c.env.DB.prepare(
    `INSERT INTO customer_sessions (customer_id, token_hash, expires_at) VALUES (?, ?, ?)`
  )
    .bind(customerId, tokenHash, expiresAt)
    .run();

  setCookie(c, CUSTOMER_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isSecureRequest(c.req.url),
    sameSite: 'Lax',
    path: '/',
    maxAge: 30 * 86400,
  });

  return c.json(
    {
      customer: {
        id: customerId,
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        default_address: '',
        default_district: 'Colombo',
      },
    },
    201
  );
});

authRoutes.post('/auth/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = customerLoginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid credentials format' }, 400);
  }

  const ip = getClientIp(c);
  const identifier = `customer:${parsed.data.email}`;
  const rate = await checkLoginRateLimit(c.env.DB, identifier, ip);
  if (!rate.allowed) {
    return c.json({ error: 'Too many failed attempts. Please try again later.' }, 429);
  }

  const customer = await c.env.DB.prepare(
    `SELECT id, name, email, phone, default_address, default_district, password_hash, password_salt, is_active
     FROM customers WHERE email = ? LIMIT 1`
  )
    .bind(parsed.data.email)
    .first<{
      id: number;
      name: string;
      email: string;
      phone: string;
      default_address: string;
      default_district: string;
      password_hash: string;
      password_salt: string;
      is_active: number;
    }>();

  if (!customer || customer.is_active !== 1) {
    await recordFailedLogin(c.env.DB, identifier, ip);
    return c.json({ error: 'Invalid email or password' }, 401);
  }

  const valid = await verifyPassword(parsed.data.password, customer.password_salt, customer.password_hash);
  if (!valid) {
    await recordFailedLogin(c.env.DB, identifier, ip);
    return c.json({ error: 'Invalid email or password' }, 401);
  }

  await clearLoginAttempts(c.env.DB, identifier, ip);

  // Prune expired sessions to keep D1 lean
  c.executionCtx.waitUntil(
    c.env.DB.prepare(`DELETE FROM admin_sessions WHERE expires_at <= datetime('now')`).run()
  );

  const rawToken = generateRandomHex(32);
  const tokenHash = await hashSessionToken(rawToken, c.env.SESSION_SECRET ?? '');
  const expiresAt = new Date(Date.now() + 30 * 86400 * 1000).toISOString();

  await c.env.DB.prepare(
    `INSERT INTO customer_sessions (customer_id, token_hash, expires_at) VALUES (?, ?, ?)`
  )
    .bind(customer.id, tokenHash, expiresAt)
    .run();

  setCookie(c, CUSTOMER_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isSecureRequest(c.req.url),
    sameSite: 'Lax',
    path: '/',
    maxAge: 30 * 86400,
  });

  return c.json({
    customer: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      default_address: customer.default_address,
      default_district: customer.default_district,
    },
  });
});

authRoutes.post('/auth/logout', async (c) => {
  const rawToken = getCookie(c, CUSTOMER_COOKIE_NAME);
  if (rawToken) {
    const tokenHash = await hashSessionToken(rawToken, c.env.SESSION_SECRET ?? '');
    await c.env.DB.prepare(`DELETE FROM customer_sessions WHERE token_hash = ?`).bind(tokenHash).run();
  }
  deleteCookie(c, CUSTOMER_COOKIE_NAME, { path: '/' });
  return c.json({ ok: true });
});

authRoutes.get('/auth/me', requireCustomer, (c) => {
  return c.json({ customer: c.get('customerUser') });
});

authRoutes.put('/auth/profile', requireCustomer, async (c) => {
  const customer = c.get('customerUser')!;
  const body = await c.req.json().catch(() => null);
  const parsed = customerProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid profile data', issues: parsed.error.issues }, 400);
  }

  await c.env.DB.prepare(
    `UPDATE customers
     SET name = ?, phone = ?, default_address = ?, default_district = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      parsed.data.name,
      parsed.data.phone,
      parsed.data.default_address,
      parsed.data.default_district,
      customer.id
    )
    .run();

  return c.json({
    customer: {
      ...customer,
      ...parsed.data,
    },
  });
});
