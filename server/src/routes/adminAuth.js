import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import {
  generateCsrfToken,
  getAdminCookieName,
  getAdminCookieOptions,
  getCsrfCookieName,
  getCsrfCookieOptions,
  getJwtSecret,
} from "../config/auth.js";
import { isDbConnected } from "../config/db.js";
import { Admin } from "../models/Admin.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireCsrf, verifyRequestOrigin } from "../middleware/csrf.js";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please wait before trying again." },
});

router.post("/login", verifyRequestOrigin, loginLimiter, async (req, res, next) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!email || !password) {
    return res.status(400).json({ error: "Please enter both email and password." });
  }

  if (!isDbConnected()) {
    return res.status(503).json({ error: "Database unavailable. Please try again later." });
  }

  try {
    const admin = await Admin.findOne({ email }).lean();
    if (!admin) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = jwt.sign(
      { sub: String(admin._id), role: "admin" },
      getJwtSecret(),
      { expiresIn: "8h" }
    );

    const csrfToken = generateCsrfToken();
    res.cookie(getAdminCookieName(), token, getAdminCookieOptions());
    res.cookie(getCsrfCookieName(), csrfToken, getCsrfCookieOptions());

    return res.json({
      admin: {
        email: admin.email,
        name: admin.name,
      },
      csrfToken,
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/logout", verifyRequestOrigin, requireAdmin, requireCsrf, (_req, res) => {
  const clearOpts = {
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
  res.clearCookie(getAdminCookieName(), { ...clearOpts, httpOnly: true });
  res.clearCookie(getCsrfCookieName(), { ...clearOpts, httpOnly: false });
  return res.json({ status: "signed_out" });
});

router.get("/csrf", requireAdmin, (req, res) => {
  const cookieName = getCsrfCookieName();
  const existing = req.cookies?.[cookieName];
  if (typeof existing === "string" && existing.length >= 16) {
    return res.json({ csrfToken: existing });
  }
  const csrfToken = generateCsrfToken();
  res.cookie(cookieName, csrfToken, getCsrfCookieOptions());
  return res.json({ csrfToken });
});

router.get("/me", requireAdmin, (req, res) => {
  const cookieName = getCsrfCookieName();
  let csrfToken = req.cookies?.[cookieName];
  if (typeof csrfToken !== "string" || csrfToken.length < 16) {
    csrfToken = generateCsrfToken();
    res.cookie(cookieName, csrfToken, getCsrfCookieOptions());
  }
  return res.json({
    admin: {
      email: req.admin.email,
      name: req.admin.name,
    },
    csrfToken,
  });
});

export default router;
