import type { Context, MiddlewareHandler } from 'hono';
import type { AppEnv, WorkerEnv } from '../types';

export const securityHeaders: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  // Apply CSP to HTML responses without breaking JSON or image responses
  const contentType = c.res.headers.get('Content-Type') ?? '';
  if (contentType.includes('text/html')) {
    c.header(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        "frame-src https://challenges.cloudflare.com https://www.google.com https://maps.google.com",
        "connect-src 'self' https://challenges.cloudflare.com",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
    );
  }
};

export function getClientIp(c: Context<AppEnv>): string {
  return (
    c.req.header('CF-Connecting-IP') ??
    c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ??
    '127.0.0.1'
  );
}

export async function verifyTurnstile(
  env: WorkerEnv,
  token: string | undefined,
  ip: string
): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET_KEY;
  // If secret is not configured (e.g. local dev), allow through
  if (!secret) return true;
  if (!token) return false;

  const formData = new FormData();
  formData.append('secret', secret);
  formData.append('response', token);
  formData.append('remoteip', ip);

  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
    });
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function checkLoginRateLimit(
  db: D1Database,
  identifier: string,
  ip: string
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const row = await db
    .prepare(
      `SELECT failed_count, locked_until FROM login_attempts WHERE identifier = ? AND ip_address = ?`
    )
    .bind(identifier, ip)
    .first<{ failed_count: number; locked_until: string | null }>();

  if (!row || !row.locked_until) return { allowed: true };

  const lockedUntilMs = Date.parse(row.locked_until);
  if (Number.isFinite(lockedUntilMs) && lockedUntilMs > Date.now()) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((lockedUntilMs - Date.now()) / 1000),
    };
  }
  return { allowed: true };
}

export async function recordFailedLogin(db: D1Database, identifier: string, ip: string): Promise<void> {
  const row = await db
    .prepare(`SELECT failed_count FROM login_attempts WHERE identifier = ? AND ip_address = ?`)
    .bind(identifier, ip)
    .first<{ failed_count: number }>();

  const nextCount = (row?.failed_count ?? 0) + 1;
  const lockedUntil =
    nextCount >= MAX_LOGIN_ATTEMPTS
      ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
      : null;

  await db
    .prepare(
      `INSERT INTO login_attempts (identifier, ip_address, failed_count, locked_until, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(identifier, ip_address) DO UPDATE SET
         failed_count = excluded.failed_count,
         locked_until = excluded.locked_until,
         updated_at = datetime('now')`
    )
    .bind(identifier, ip, nextCount, lockedUntil)
    .run();
}

export async function clearLoginAttempts(db: D1Database, identifier: string, ip: string): Promise<void> {
  await db
    .prepare(`DELETE FROM login_attempts WHERE identifier = ? AND ip_address = ?`)
    .bind(identifier, ip)
    .run();
}

function base64UrlToUint8Array(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Verifies Cloudflare Access JWT assertion (Cf-Access-Jwt-Assertion) using the team's JWKS endpoint.
 * Only active when CF_ACCESS_ENABLED === 'true'.
 */
export async function verifyCloudflareAccessJwt(
  jwt: string,
  teamDomain: string,
  expectedAud: string
): Promise<{ email?: string } | null> {
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(headerB64))) as {
      kid?: string;
      alg?: string;
    };
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(payloadB64))) as {
      aud?: string[];
      exp?: number;
      email?: string;
    };

    if (!payload.exp || payload.exp * 1000 < Date.now()) return null;
    if (expectedAud && (!Array.isArray(payload.aud) || !payload.aud.includes(expectedAud))) {
      return null;
    }

    const certsUrl = `https://${teamDomain.replace(/^https?:\/\//, '')}/cdn-cgi/access/certs`;
    const certsRes = await fetch(certsUrl, { cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!certsRes.ok) return null;
    const { keys } = (await certsRes.json()) as { keys: Array<JsonWebKey & { kid?: string }> };
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const verified = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      base64UrlToUint8Array(sigB64),
      new TextEncoder().encode(`${headerB64}.${payloadB64}`)
    );

    return verified ? { email: payload.email } : null;
  } catch {
    return null;
  }
}

export async function purgePublicCache(origin: string, paths: string[]): Promise<void> {
  try {
    const cache = await caches.open('rgadgets-public');
    await Promise.all(
      paths.map((p) => cache.delete(new Request(`${origin}${p}`, { method: 'GET' })))
    );
  } catch {
    // Cache API may be a no-op in some local dev contexts
  }
}
