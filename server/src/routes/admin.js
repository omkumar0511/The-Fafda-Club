import { Router } from "express";
import mongoose from "mongoose";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireCsrf, verifyRequestOrigin } from "../middleware/csrf.js";
import { Dish } from "../models/Dish.js";
import { Message } from "../models/Message.js";
import { Order } from "../models/Order.js";
import { SlotConfig } from "../models/SlotConfig.js";
import {
  getISTNow,
  isValidDateString,
  parseSlotRangeMinutes,
} from "../utils/istTime.js";
import {
  getEffectiveSlotConfig,
  getSlotsAvailability,
  releaseSlotReservation,
  reserveSlotAtomically,
} from "../utils/slots.js";

const router = Router();

// Protect every admin API on the server (auth + origin + CSRF for mutations).
router.use(requireAdmin);
router.use(verifyRequestOrigin);
router.use(requireCsrf);

const ORDER_STATUSES = ["new", "confirmed", "preparing", "ready", "collected", "cancelled"];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const WEIGHT_GRAMS = {
  "100 g": 100,
  "250 g": 250,
  "500 g": 500,
  "1 kg": 1000,
};

const SIDE_LABELS = {
  kadhi: "Kadhi Chutney",
  sambharo: "Papaya Sambharo",
  marcha: "Fried Marcha",
};

function addWeight(bucket, key, label, grams) {
  if (!bucket[key]) {
    bucket[key] = { key, label, grams: 0, count: 0 };
  }
  bucket[key].grams += grams;
}

function addCount(bucket, key, label, count) {
  if (!bucket[key]) {
    bucket[key] = { key, label, grams: 0, count: 0 };
  }
  bucket[key].count += count;
}

function computeKitchenTotals(orders) {
  const bySlotMap = new Map();
  const overall = {};

  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const slotKey = order.pickup?.slot || "Unknown";
    if (!bySlotMap.has(slotKey)) {
      bySlotMap.set(slotKey, { slot: slotKey, orderCount: 0, itemsMap: {} });
    }
    const slotEntry = bySlotMap.get(slotKey);
    slotEntry.orderCount += 1;

    for (const item of order.items || []) {
      const qty = Number(item.qty) || 0;
      if (qty <= 0) continue;

      if (item.type === "plate" && item.plate) {
        const fafdaG = (WEIGHT_GRAMS[item.plate.fafdaWeight] || 0) * qty;
        if (fafdaG > 0) {
          addWeight(slotEntry.itemsMap, "fafda_g", "Fafda", fafdaG);
          addWeight(overall, "fafda_g", "Fafda", fafdaG);
        }
        const jalebiG = (WEIGHT_GRAMS[item.plate.jalebiWeight] || 0) * qty;
        if (jalebiG > 0) {
          addWeight(slotEntry.itemsMap, "jalebi_g", "Jalebi", jalebiG);
          addWeight(overall, "jalebi_g", "Jalebi", jalebiG);
        }
        for (const side of item.plate.sides || []) {
          const label = SIDE_LABELS[side] || side;
          addCount(slotEntry.itemsMap, `side_${side}`, `${label} (side)`, qty);
          addCount(overall, `side_${side}`, `${label} (side)`, qty);
        }
      } else {
        const slug = item.slug || item.name.toLowerCase().replace(/\s+/g, "_");
        const unitLabel = item.detail ? ` (${item.detail})` : "";
        const key = `dish_${slug}`;
        addCount(slotEntry.itemsMap, key, `${item.name}${unitLabel}`, qty);
        addCount(overall, key, `${item.name}${unitLabel}`, qty);
      }
    }
  }

  const bySlot = [...bySlotMap.values()]
    .sort((a, b) => a.slot.localeCompare(b.slot))
    .map((entry) => ({
      slot: entry.slot,
      orderCount: entry.orderCount,
      items: Object.values(entry.itemsMap).sort((a, b) => a.label.localeCompare(b.label)),
    }));

  return {
    bySlot,
    overall: Object.values(overall).sort((a, b) => a.label.localeCompare(b.label)),
  };
}

// ORDERS
router.get("/orders", async (req, res, next) => {
  try {
    const nowIST = getISTNow();
    const filter = {};

    const rawDate = req.query.date ? String(req.query.date).trim() : "";
    if (rawDate && rawDate !== "all") {
      if (!isValidDateString(rawDate)) {
        return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD or all." });
      }
      filter["pickup.date"] = rawDate;
    }

    const rawSlot = req.query.slot ? String(req.query.slot).trim() : "";
    if (rawSlot && rawSlot !== "all") {
      filter["pickup.slot"] = rawSlot;
    }

    const rawStatus = req.query.status ? String(req.query.status).trim().toLowerCase() : "";
    if (rawStatus && rawStatus !== "all") {
      if (!ORDER_STATUSES.includes(rawStatus)) {
        return res.status(400).json({ error: "Invalid status filter." });
      }
      filter.status = rawStatus;
    }

    const rawQuery = req.query.q ? String(req.query.q).trim() : "";
    if (rawQuery) {
      const cleanedToken = rawQuery.replace(/^#/, "").trim();
      const escaped = escapeRegex(rawQuery);
      const digits = rawQuery.replace(/\D/g, "");
      const orClauses = [{ orderNumber: { $regex: escaped, $options: "i" } }];
      if (digits) {
        orClauses.push({ "customer.mobile": { $regex: escapeRegex(digits) } });
      }
      if (/^\d+$/.test(cleanedToken)) {
        orClauses.push({ tokenNumber: Number(cleanedToken) });
      }
      filter.$or = orClauses;
    }

    const orders = await Order.find(filter, { __v: 0 })
      .sort({ "pickup.date": 1, "pickup.slot": 1, tokenNumber: 1, createdAt: 1 })
      .lean();

    const kitchenTotals = computeKitchenTotals(orders);

    return res.json({
      todayIST: nowIST.date,
      orders,
      kitchenTotals,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch("/orders/:orderNumber/status", async (req, res, next) => {
  try {
    const orderNumber = String(req.params.orderNumber || "").trim().toUpperCase();
    const nextStatus = String(req.body?.status || "").trim().toLowerCase();

    if (!ORDER_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        error: `Status must be one of: ${ORDER_STATUSES.join(", ")}`,
      });
    }

    const order = await Order.findOne({ orderNumber });
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }

    const prevStatus = order.status;
    if (prevStatus === nextStatus) {
      return res.json({ order });
    }

    // Re-reserve slot if un-cancelling an order
    if (prevStatus === "cancelled" && nextStatus !== "cancelled") {
      const slotConfig = await getEffectiveSlotConfig(order.pickup.date);
      const slotEntry = slotConfig.slots.find((s) => s.slot === order.pickup.slot);
      const maxCapacity = Number.isFinite(slotEntry?.capacity)
        ? slotEntry.capacity
        : slotConfig.defaultCapacity;
      const reserved = await reserveSlotAtomically(
        order.pickup.date,
        order.pickup.slot,
        maxCapacity
      );
      if (!reserved) {
        return res.status(409).json({
          error: "Cannot reopen order: pickup slot is already full.",
        });
      }
    }

    order.status = nextStatus;
    await order.save();

    // Release slot capacity when cancelling an active order
    if (prevStatus !== "cancelled" && nextStatus === "cancelled") {
      await releaseSlotReservation(order.pickup.date, order.pickup.slot);
    }

    return res.json({ order: order.toObject({ versionKey: false }) });
  } catch (err) {
    return next(err);
  }
});

router.patch("/orders/:orderNumber/payment", async (req, res, next) => {
  try {
    const orderNumber = String(req.params.orderNumber || "").trim().toUpperCase();
    const paymentStatus = String(req.body?.paymentStatus || "").trim().toLowerCase();
    const rawMethod = req.body?.paymentMethod ? String(req.body.paymentMethod).trim().toLowerCase() : "";

    if (!["paid", "unpaid"].includes(paymentStatus)) {
      return res.status(400).json({ error: "paymentStatus must be 'paid' or 'unpaid'." });
    }
    if (paymentStatus === "paid" && !["cash", "upi"].includes(rawMethod)) {
      return res.status(400).json({ error: "paymentMethod must be 'cash' or 'upi' when marking paid." });
    }

    const update =
      paymentStatus === "paid"
        ? { paymentStatus: "paid", paidMethod: rawMethod, paidAt: new Date() }
        : { paymentStatus: "unpaid", paidMethod: null, paidAt: null };

    const updated = await Order.findOneAndUpdate(
      { orderNumber },
      { $set: update },
      { new: true, projection: { __v: 0 } }
    ).lean();

    if (!updated) {
      return res.status(404).json({ error: "Order not found." });
    }
    return res.json({ order: updated });
  } catch (err) {
    return next(err);
  }
});

router.post("/orders/:orderNumber/print", async (req, res, next) => {
  try {
    const orderNumber = String(req.params.orderNumber || "").trim().toUpperCase();
    const updated = await Order.findOneAndUpdate(
      { orderNumber },
      {
        $inc: { receiptPrintCount: 1 },
        $set: { lastPrintedAt: new Date() },
      },
      { new: true, projection: { __v: 0 } }
    ).lean();

    if (!updated) {
      return res.status(404).json({ error: "Order not found." });
    }
    return res.json({
      order: updated,
      receiptPrintCount: updated.receiptPrintCount,
      isReprint: updated.receiptPrintCount > 1,
    });
  } catch (err) {
    return next(err);
  }
});

// DISHES
router.get("/dishes", async (_req, res, next) => {
  try {
    const dishes = await Dish.find({}, { __v: 0 }).sort({ order: 1, name: 1 }).lean();
    return res.json(dishes);
  } catch (err) {
    return next(err);
  }
});

router.patch("/dishes/:slug", async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const dish = await Dish.findOne({ slug });
    if (!dish) {
      return res.status(404).json({ error: "Dish not found." });
    }

    if ("pricePaise" in req.body) {
      const val = req.body.pricePaise;
      if (val === null || val === "") {
        dish.pricePaise = null;
      } else {
        const num = Number(val);
        if (!Number.isInteger(num) || num < 0 || num > 10_000_000) {
          return res.status(400).json({ error: "Price must be empty or a non-negative integer (paise)." });
        }
        dish.pricePaise = num;
      }
    }

    if ("unit" in req.body) {
      if (typeof req.body.unit !== "string" || req.body.unit.trim().length > 60) {
        return res.status(400).json({ error: "Unit must be 60 characters or fewer." });
      }
      dish.unit = req.body.unit.trim();
    }

    if ("available" in req.body) {
      if (typeof req.body.available !== "boolean") {
        return res.status(400).json({ error: "Available must be true or false." });
      }
      dish.available = req.body.available;
    }

    await dish.save();
    return res.json(dish.toObject({ versionKey: false }));
  } catch (err) {
    return next(err);
  }
});

// SLOTS
router.get("/slots", async (req, res, next) => {
  try {
    const nowIST = getISTNow();
    const rawDate = req.query.date ? String(req.query.date).trim() : nowIST.date;

    if (rawDate === "default") {
      const config = await getEffectiveSlotConfig("default");
      return res.json({
        date: "default",
        todayIST: nowIST.date,
        label: config.label,
        isOverride: false,
        slots: config.slots.map((s) => ({
          slot: s.slot,
          capacity: s.capacity,
          enabled: s.enabled !== false,
          bookedCount: 0,
        })),
      });
    }

    if (!isValidDateString(rawDate)) {
      return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD or default." });
    }

    const data = await getSlotsAvailability(rawDate);
    return res.json({ ...data, todayIST: nowIST.date });
  } catch (err) {
    return next(err);
  }
});

router.put("/slots/:dateKey", async (req, res, next) => {
  try {
    const dateKey = String(req.params.dateKey || "").trim();
    if (dateKey !== "default" && !isValidDateString(dateKey)) {
      return res.status(400).json({ error: "Invalid date key. Use 'default' or YYYY-MM-DD." });
    }

    const label = typeof req.body?.label === "string" ? req.body.label.trim().slice(0, 120) : "";
    const rawSlots = Array.isArray(req.body?.slots) ? req.body.slots : null;

    if (!rawSlots || rawSlots.length === 0) {
      return res.status(400).json({ error: "Provide at least one slot." });
    }

    const seen = new Set();
    const sanitized = [];
    for (const entry of rawSlots) {
      const slot = String(entry?.slot || "").trim();
      const capacity = Number(entry?.capacity);
      const enabled = entry?.enabled !== false;

      if (!parseSlotRangeMinutes(slot)) {
        return res.status(400).json({ error: `Invalid slot format: ${slot}. Use HH:MM-HH:MM.` });
      }
      if (seen.has(slot)) {
        return res.status(400).json({ error: `Duplicate slot: ${slot}.` });
      }
      if (!Number.isInteger(capacity) || capacity < 0 || capacity > 10000) {
        return res.status(400).json({ error: `Invalid capacity for ${slot}. Use a whole number >= 0.` });
      }
      seen.add(slot);
      sanitized.push({ slot, capacity, enabled });
    }

    sanitized.sort((a, b) => a.slot.localeCompare(b.slot));

    const updated = await SlotConfig.findOneAndUpdate(
      { date: dateKey },
      {
        $set: {
          date: dateKey,
          label:
            label ||
            (dateKey === "default"
              ? "Default morning slots (configurable)"
              : `Custom schedule (${dateKey})`),
          defaultCapacity: sanitized[0]?.capacity ?? 10,
          slots: sanitized,
        },
      },
      { upsert: true, new: true }
    ).lean();

    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

router.delete("/slots/:dateKey", async (req, res, next) => {
  try {
    const dateKey = String(req.params.dateKey || "").trim();
    if (dateKey === "default") {
      return res.status(400).json({ error: "Cannot delete the default slot schedule." });
    }
    if (!isValidDateString(dateKey)) {
      return res.status(400).json({ error: "Invalid date format." });
    }
    await SlotConfig.deleteOne({ date: dateKey });
    return res.json({ deleted: dateKey });
  } catch (err) {
    return next(err);
  }
});

// MESSAGES
router.get("/messages", async (_req, res, next) => {
  try {
    const messages = await Message.find({}, { __v: 0 })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return res.json(messages);
  } catch (err) {
    return next(err);
  }
});

router.delete("/messages/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid message id." });
    }
    const deleted = await Message.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ error: "Message not found." });
    }
    return res.json({ deleted: id });
  } catch (err) {
    return next(err);
  }
});

export default router;
