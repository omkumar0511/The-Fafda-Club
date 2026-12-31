import { Router } from "express";
import { isDbConnected } from "../config/db.js";
import { Dish } from "../models/Dish.js";

const router = Router();

router.use((_req, res, next) => {
  if (!isDbConnected()) {
    return res.status(503).json({ error: "Database unavailable" });
  }
  return next();
});

router.get("/", async (_req, res, next) => {
  try {
    const dishes = await Dish.find({}, { __v: 0 }).sort({ order: 1, name: 1 }).lean();
    return res.json(dishes);
  } catch (err) {
    return next(err);
  }
});

router.get("/:slug", async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(slug)) {
      return res.status(400).json({ error: "Invalid dish slug" });
    }
    const dish = await Dish.findOne({ slug }, { __v: 0 }).lean();
    if (!dish) {
      return res.status(404).json({ error: "Dish not found" });
    }
    return res.json(dish);
  } catch (err) {
    return next(err);
  }
});

export default router;
