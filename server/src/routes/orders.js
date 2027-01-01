import crypto from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { isDbConnected } from "../config/db.js";
import { Dish } from "../models/Dish.js";
import { Order } from "../models/Order.js";
import { getISTNow, isSlotPastIST, isValidDateString } from "../utils/istTime.js";
import {
  getEffectiveSlotConfig,
  releaseSlotReservation,
  reserveSlotAtomically,
} from "../utils/slots.js";
import { getNextTokenNumber } from "../utils/tokenCounter.js";

const router = Router();

const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many order requests. Please wait before trying again." },
});

const WEIGHT_GRAMS = {
  "100 g": 100,
  "250 g": 250,
  "500 g": 500,
  "1 kg": 1000,
};

const ALLOWED_SIDES = ["kadhi", "sambharo", "marcha"];

function parseUnitGrams(unit) {
  const s = String(unit || "").trim().toLowerCase();
  const kgMatch = /^(\d+(?:\.\d+)?)\s*kg$/.exec(s);
  if (kgMatch) return Number(kgMatch[1]) * 1000;
  const gMatch = /^(\d+(?:\.\d+)?)\s*g(?:m|ms|rams?)?$/.exec(s);
  if (gMatch) return Number(gMatch[1]);
  return 100;
}

function normalizeMobile(raw) {
  const cleaned = String(raw || "").replace(/[\s\-()]/g, "");
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(3);
  if (/^0[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(1);
  if (/^[6-9]\d{9}$/.test(cleaned)) return cleaned;
  return null;
}

function generateOrderNumber(dateStr) {
  const compact = dateStr.replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `FC-${compact}-${suffix}`;
}

function getPriceableDish(dishMap, slug, label, issues) {
  const dish = dishMap.get(slug);
  if (!dish) {
    issues.push(`${label} is not available in the menu database yet.`);
    return null;
  }
  if (dish.available !== true) {
    issues.push(`${dish.name} is currently unavailable.`);
    return null;
  }
  if (
    dish.pricePaise === null ||
    dish.pricePaise === undefined ||
    !Number.isFinite(dish.pricePaise) ||
    dish.pricePaise <= 0
  ) {
    issues.push(`${dish.name} does not have a price set yet.`);
    return null;
  }
  return dish;
}

router.use((_req, res, next) => {
  if (!isDbConnected()) {
    return res.status(503).json({ error: "Database unavailable. Please try again later." });
  }
  return next();
});

router.post("/", orderLimiter, async (req, res, next) => {
  try {
    const body = req.body || {};
    const fields = {};
    const itemIssues = [];

    const name = typeof body?.customer?.name === "string" ? body.customer.name.trim() : "";
    const rawMobile =
      typeof body?.customer?.mobile === "string" ? body.customer.mobile.trim() : "";
    const mobile = normalizeMobile(rawMobile);
    const pickupDate = typeof body?.pickup?.date === "string" ? body.pickup.date.trim() : "";
    const pickupSlot = typeof body?.pickup?.slot === "string" ? body.pickup.slot.trim() : "";
    const notes = typeof body?.notes === "string" ? body.notes.trim() : "";
    const paymentMethod = String(body?.paymentMethod || "").trim().toLowerCase();
    const rawItems = Array.isArray(body?.items) ? body.items : [];

    if (!name) fields.name = "Please enter your name.";
    else if (name.length > 100) fields.name = "Name must be 100 characters or fewer.";

    if (!rawMobile) fields.mobile = "Please enter your mobile number.";
    else if (!mobile) fields.mobile = "Enter a valid 10-digit Indian mobile number.";

    const nowIST = getISTNow();
    if (!isValidDateString(pickupDate)) {
      fields.pickupDate = "Please choose a valid pickup date.";
    } else if (pickupDate < nowIST.date) {
      fields.pickupDate = "Pickup date cannot be in the past (IST).";
    }

    if (!pickupSlot) {
      fields.pickupSlot = "Please choose a pickup time slot.";
    }

    if (!["cash", "upi"].includes(paymentMethod)) {
      fields.paymentMethod = "Choose Cash or UPI at the counter.";
    }

    if (notes.length > 500) {
      fields.notes = "Notes must be 500 characters or fewer.";
    }

    if (rawItems.length === 0) {
      itemIssues.push("Your cart is empty.");
    } else if (rawItems.length > 30) {
      itemIssues.push("Too many line items in a single order.");
    }

    if (Object.keys(fields).length > 0 || itemIssues.length > 0) {
      return res.status(400).json({
        error: "Please check your order details.",
        fields,
        itemIssues,
      });
    }

    // Validate pickup slot against owner-configurable schedule in Asia/Kolkata
    const slotConfig = await getEffectiveSlotConfig(pickupDate);
    const slotEntry = slotConfig.slots.find((s) => s.slot === pickupSlot);

    if (!slotEntry || slotEntry.enabled === false) {
      return res.status(400).json({
        error: "Selected pickup slot is not available.",
        fields: { pickupSlot: "Please choose an available pickup time slot." },
      });
    }

    if (isSlotPastIST(pickupDate, pickupSlot)) {
      return res.status(400).json({
        error: "Selected pickup slot has already passed (IST).",
        fields: { pickupSlot: "This slot has passed. Please pick a later slot." },
      });
    }

    // Load all dishes from DB for strict server-side pricing
    const dbDishes = await Dish.find({}).lean();
    const dishMap = new Map(dbDishes.map((d) => [d.slug, d]));

    const resolvedItems = [];
    for (const raw of rawItems) {
      const qty = Number(raw?.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
        itemIssues.push("Each item quantity must be a whole number between 1 and 50.");
        continue;
      }

      if (raw?.type === "dish") {
        const slug = String(raw.slug || "").trim().toLowerCase();
        const dish = getPriceableDish(dishMap, slug, raw.name || slug || "Item", itemIssues);
        if (!dish) continue;

        const unitPricePaise = dish.pricePaise;
        resolvedItems.push({
          type: "dish",
          slug: dish.slug,
          name: dish.name,
          detail: dish.unit || "Standard portion",
          unitPricePaise,
          qty,
          lineTotalPaise: unitPricePaise * qty,
        });
      } else if (raw?.type === "plate") {
        const fafdaWeight = String(raw?.plate?.fafdaWeight || "").trim();
        const jalebiWeight = String(raw?.plate?.jalebiWeight || "None").trim();
        const requestedSides = Array.isArray(raw?.plate?.sides)
          ? [...new Set(raw.plate.sides.map((s) => String(s).trim().toLowerCase()))]
          : [];

        if (!WEIGHT_GRAMS[fafdaWeight]) {
          itemIssues.push("Invalid fafda weight selected in custom plate.");
          continue;
        }
        if (jalebiWeight !== "None" && !WEIGHT_GRAMS[jalebiWeight]) {
          itemIssues.push("Invalid jalebi weight selected in custom plate.");
          continue;
        }
        if (requestedSides.some((s) => !ALLOWED_SIDES.includes(s))) {
          itemIssues.push("Invalid accompaniment selected in custom plate.");
          continue;
        }

        let plateUnitPricePaise = 0;
        const summaryParts = [];
        let plateValid = true;

        const fafdaDish = getPriceableDish(dishMap, "fafda", "Fafda", itemIssues);
        if (!fafdaDish) {
          plateValid = false;
        } else {
          const factor = WEIGHT_GRAMS[fafdaWeight] / parseUnitGrams(fafdaDish.unit);
          plateUnitPricePaise += Math.round(fafdaDish.pricePaise * factor);
          summaryParts.push(`Fafda (${fafdaWeight})`);
        }

        if (jalebiWeight !== "None") {
          const jalebiDish = getPriceableDish(dishMap, "jalebi", "Jalebi", itemIssues);
          if (!jalebiDish) {
            plateValid = false;
          } else {
            const factor = WEIGHT_GRAMS[jalebiWeight] / parseUnitGrams(jalebiDish.unit);
            plateUnitPricePaise += Math.round(jalebiDish.pricePaise * factor);
            summaryParts.push(`Jalebi (${jalebiWeight})`);
          }
        }

        const sideNames = [];
        for (const sideSlug of requestedSides) {
          const sideDish = getPriceableDish(dishMap, sideSlug, sideSlug, itemIssues);
          if (!sideDish) {
            plateValid = false;
          } else {
            plateUnitPricePaise += sideDish.pricePaise;
            sideNames.push(sideDish.name);
          }
        }

        if (!plateValid) continue;

        summaryParts.push(sideNames.length ? `with ${sideNames.join(", ")}` : "no accompaniments");
        resolvedItems.push({
          type: "plate",
          slug: null,
          name: "Custom Fafda Plate",
          detail: summaryParts.join(" · "),
          unitPricePaise: plateUnitPricePaise,
          qty,
          lineTotalPaise: plateUnitPricePaise * qty,
          plate: {
            fafdaWeight,
            jalebiWeight,
            sides: requestedSides,
          },
        });
      } else {
        itemIssues.push("Unknown item type in cart.");
      }
    }

    if (itemIssues.length > 0 || resolvedItems.length === 0) {
      return res.status(400).json({
        error: itemIssues[0] || "Some items cannot be ordered right now.",
        itemIssues: [...new Set(itemIssues)],
      });
    }

    const totalPaise = resolvedItems.reduce((sum, item) => sum + item.lineTotalPaise, 0);
    const maxCapacity = Number.isFinite(slotEntry.capacity)
      ? slotEntry.capacity
      : slotConfig.defaultCapacity;

    // Atomically reserve a pickup slot BEFORE creating the order
    const reserved = await reserveSlotAtomically(pickupDate, pickupSlot, maxCapacity);
    if (!reserved) {
      return res.status(409).json({
        error: "This pickup slot is full. Please choose another time slot.",
        code: "SLOT_FULL",
      });
    }

    let createdOrder = null;
    try {
      const tokenNumber = await getNextTokenNumber(pickupDate);
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          createdOrder = await Order.create({
            orderNumber: generateOrderNumber(pickupDate),
            tokenNumber,
            customer: { name, mobile },
            pickup: {
              date: pickupDate,
              slot: pickupSlot,
              timezone: "Asia/Kolkata",
            },
            notes,
            paymentMethod,
            paymentStatus: "unpaid",
            paidMethod: null,
            paidAt: null,
            status: "new",
            receiptPrintCount: 0,
            items: resolvedItems,
            totalPaise,
          });
          break;
        } catch (err) {
          if (err?.code === 11000 && err?.keyPattern?.orderNumber && attempt < 2) continue;
          throw err;
        }
      }
    } catch (err) {
      await releaseSlotReservation(pickupDate, pickupSlot);
      throw err;
    }

    return res.status(201).json({
      orderNumber: createdOrder.orderNumber,
      tokenNumber: createdOrder.tokenNumber,
      status: createdOrder.status,
      paymentMethod: createdOrder.paymentMethod,
      paymentStatus: createdOrder.paymentStatus,
      paidMethod: createdOrder.paidMethod,
      paidAt: createdOrder.paidAt,
      receiptPrintCount: createdOrder.receiptPrintCount,
      customer: createdOrder.customer,
      pickup: createdOrder.pickup,
      notes: createdOrder.notes,
      items: createdOrder.items,
      totalPaise: createdOrder.totalPaise,
      createdAt: createdOrder.createdAt,
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/:orderNumber", async (req, res, next) => {
  try {
    const orderNumber = String(req.params.orderNumber || "").trim().toUpperCase();
    if (!/^FC-\d{8}-[A-F0-9]{6}$/.test(orderNumber)) {
      return res.status(400).json({ error: "Invalid order number." });
    }
    const order = await Order.findOne(
      { orderNumber },
      { __v: 0, _id: 0 }
    ).lean();

    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }
    return res.json(order);
  } catch (err) {
    return next(err);
  }
});

export default router;
