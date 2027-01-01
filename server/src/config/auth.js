import crypto from "node:crypto";

let fallbackDevSecret = null;

export function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable must be set (min 16 chars) in production.");
  }
  if (!fallbackDevSecret) {
    fallbackDevSecret = crypto.randomBytes(32).toString("hex");
    console.warn(
      "JWT_SECRET not set in .env — using an ephemeral dev secret (sessions reset on server restart)."
    );
  }
  return fallbackDevSecret;
}

export function getAllowedOrigins() {
  const raw = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  return raw
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export function getAdminCookieName() {
  return process.env.ADMIN_COOKIE_NAME?.trim() || "fc_admin_token";
}

export function getCsrfCookieName() {
  return process.env.CSRF_COOKIE_NAME?.trim() || "fc_csrf";
}

export function getAdminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 8 * 60 * 60 * 1000, // 8 hours
  };
}

export function getCsrfCookieOptions() {
  return {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 8 * 60 * 60 * 1000, // 8 hours
  };
}

export function generateCsrfToken() {
  return crypto.randomBytes(24).toString("hex");
}
