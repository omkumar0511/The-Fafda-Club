import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { isDbConnected } from "../config/db.js";
import { Message } from "../models/Message.js";

const router = Router();

const messageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many messages sent. Please wait before trying again." },
});

router.post("/", messageLimiter, async (req, res, next) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const contact = typeof req.body?.contact === "string" ? req.body.contact.trim() : "";
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";

  const fields = {};
  if (!name) {
    fields.name = "Please enter your name.";
  } else if (name.length > 100) {
    fields.name = "Name must be 100 characters or fewer.";
  }

  if (!contact) {
    fields.contact = "Please enter a phone number or email.";
  } else if (contact.length < 3 || contact.length > 160) {
    fields.contact = "Contact must be between 3 and 160 characters.";
  }

  if (!message) {
    fields.message = "Please enter a short message.";
  } else if (message.length < 5) {
    fields.message = "Message must be at least 5 characters.";
  } else if (message.length > 2000) {
    fields.message = "Message must be 2000 characters or fewer.";
  }

  if (Object.keys(fields).length > 0) {
    return res.status(400).json({ error: "Validation failed", fields });
  }

  if (!isDbConnected()) {
    return res.status(503).json({ error: "Database unavailable. Please try again later." });
  }

  try {
    const saved = await Message.create({ name, contact, message });
    return res.status(201).json({
      id: saved._id,
      status: "received",
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
