import jwt from "jsonwebtoken";
import { getAdminCookieName, getJwtSecret } from "../config/auth.js";
import { isDbConnected } from "../config/db.js";
import { Admin } from "../models/Admin.js";

export async function requireAdmin(req, res, next) {
  const cookieName = getAdminCookieName();
  const token = req.cookies?.[cookieName];

  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    return res.status(401).json({ error: "Invalid or expired session" });
  }

  if (!payload?.sub || payload?.role !== "admin") {
    return res.status(401).json({ error: "Authentication required" });
  }

  if (!isDbConnected()) {
    return res.status(503).json({ error: "Database unavailable" });
  }

  try {
    const admin = await Admin.findById(payload.sub, { passwordHash: 0, __v: 0 }).lean();
    if (!admin) {
      return res.status(401).json({ error: "Account not found" });
    }
    req.admin = { id: String(admin._id), email: admin.email, name: admin.name };
    return next();
  } catch (err) {
    return next(err);
  }
}
