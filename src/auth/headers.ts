import type { RequestHandler } from 'express';

/**
 * Browser hardening for the interactive pages. `form-action 'self'` holds for
 * the whole flow because a submission never leaves the hub: it ends on the
 * hand-off page (handoff-page.ts), and the way back to the client is a new
 * navigation, which `form-action` does not govern.
 */
const CONTENT_SECURITY_POLICY = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";

/**
 * The headers every page and token response of the auth surface carries.
 *
 * Shared rather than repeated: the mounted authorization server is a Koa app
 * the Express router never enters, so these have to be put in front of it
 * explicitly -- and two copies of the list would drift the moment one of them
 * gained a header.
 *
 * RFC 6749 §5.1 requires `no-store` on token responses; the login form has no
 * business being cached either. The CSP and the legacy frame header keep an
 * attacker from clickjacking approval or password entry. This application has
 * no legitimate framing use case.
 */
export const authSecurityHeaders: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  res.set('X-Frame-Options', 'DENY');
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'no-referrer');
  next();
};
