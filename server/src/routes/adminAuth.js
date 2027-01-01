import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import {
  getAdminCookieName,
  getAdminCookieOptions,
  getJwtSecret,
} from "../config/auth.js";
import { isDbConnected } from "../config/db.js";
import { Admin } from "../models/Admin.js";
import { requireAdmin } from "../middleware/requireAdmin.js";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please wait before trying again." },
});

router.post("/login", loginLimiter, async (req, res, next) => {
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

    res.cookie(getAdminCookieName(), token, getAdminCookieOptions());
    return res.json({
      admin: {
        email: admin.email,
        name: admin.name,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie(getAdminCookieName(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return res.json({ status: "signed_out" });
});

router.get("/me", requireAdmin, (req, res) => {
  return res.json({
    admin: {
      email: req.admin.email,
      name: req.admin.name,
    },
  });
});

export default router;
