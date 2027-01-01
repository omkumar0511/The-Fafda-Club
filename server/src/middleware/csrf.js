import crypto from "node:crypto";
import { getAllowedOrigins, getCsrfCookieName } from "../config/auth.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function extractOrigin(req) {
  const originHeader = req.get("origin");
  if (originHeader) return originHeader.replace(/\/+$/, "");

  const referer = req.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      return "invalid";
    }
  }
  return null;
}

export function verifyRequestOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const requestOrigin = extractOrigin(req);
  if (!requestOrigin) return next();

  const allowed = getAllowedOrigins();
  if (requestOrigin === "invalid" || !allowed.includes(requestOrigin)) {
    return res.status(403).json({ error: "Cross-origin request blocked." });
  }
  return next();
}

export function requireCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const cookieName = getCsrfCookieName();
  const cookieToken = req.cookies?.[cookieName];
  const headerToken = req.get("x-csrf-token");

  if (
    typeof cookieToken !== "string" ||
    typeof headerToken !== "string" ||
    cookieToken.length === 0 ||
    cookieToken.length !== headerToken.length
  ) {
    return res.status(403).json({ error: "Invalid or missing CSRF token." });
  }

  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (!crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({ error: "Invalid or missing CSRF token." });
  }
  return next();
}
